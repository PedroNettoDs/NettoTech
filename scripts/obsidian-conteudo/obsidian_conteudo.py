#!/usr/bin/env python3
"""
Obsidian -> conteudo.xlsx: reescreve os textos do site com as palavras do Pedro.

Só mexe nos itens que JÁ estão na planilha (não cria item novo). Para cada um:

  1. busca     RAG do Alfred no cofre "pedro" (FTS5 + vetores) + nota com o mesmo nome/alias
  2. decide    nome exato vence; senão o Laya escolhe a nota; Laya em dúvida -> Ollama escolhe
  3. escreve   Ollama resume a(s) nota(s) no tamanho do site, com o vocabulário das notas
  4. avalia    2º passe do Ollama: o que foi inventado? nota de fidelidade e de "voz"
  5. revisão   saida/revisao.xlsx (atual x proposto x nota) — NADA muda no conteudo.xlsx

Depois de marcar "sim" na coluna `aplicar` da revisão:

  aplicar      grava só as linhas aceitas no conteudo.xlsx (com backup em saida/)

Uso:  ./rodar.sh propor [--aba competencia] [--id windows] [--limite 5] [--refazer]
      ./rodar.sh aplicar [--revisao saida/revisao.xlsx]
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import time
import unicodedata
from datetime import datetime
from pathlib import Path

AQUI = Path(__file__).resolve().parent
REPO = AQUI.parent.parent
SAIDA = AQUI / "saida"
PLANILHA = REPO / "conteudo.xlsx"
ALFRED = Path(os.getenv("ALFRED_DIR", Path.home() / "dev" / "Alfred-Pennyworth"))

sys.path.insert(0, str(AQUI))
sys.path.insert(0, str(ALFRED / "services"))

import xlsx_simples as xs  # noqa: E402

try:
    from _shared.lib_alfred import load_env, ollama_generate_json  # noqa: E402
    load_env(ALFRED / ".env", override=False)
    from _shared import lib_laya, lib_rag  # noqa: E402
except Exception as e:  # pragma: no cover
    sys.exit(f"Não consegui carregar as bibliotecas do Alfred em {ALFRED}: {e}")

COFRE = "pedro"
VAULT = Path(os.getenv("VAULT_PEDRO", ""))
MODELO = os.getenv("MODELO_ESCRITA") or os.getenv("MODEL_CHAT", "gemma4:12b")
MODELO_JUIZ = os.getenv("MODELO_JUIZ") or MODELO
MAX_NOTA = 3500           # caracteres de cada nota que vão ao prompt
MAX_NOTAS = 2             # notas usadas por item
FIDELIDADE_MIN = 8        # 0-10: abaixo disso o item fica como "revisar"
VERSAO = 5                # mude ao trocar prompt/regra: invalida o cache

# --------------------------------------------------------------------------------------
# O que é reescrito. Só textos descritivos — rótulos, URLs, datas e microtextos de
# interface (secao, config, contato, nivel) ficam de fora: não existem como nota.
# --------------------------------------------------------------------------------------
ALVOS = [
    {"aba": "competencia", "campo": "descricao", "chave": "id", "nome": "habilidade",
     "contexto": lambda l, p: f"competência de {_rotulo_categoria(l.get('categoria'), p)}", "formato": "paragrafo"},
    {"aba": "hobbie", "campo": "descricao", "chave": "titulo", "nome": "titulo",
     "contexto": lambda l, p: "hobby / interesse pessoal", "formato": "paragrafo"},
    {"aba": "projeto", "campo": "descricao", "chave": "id", "nome": "titulo",
     "contexto": lambda l, p: f"projeto pessoal ({l.get('tags') or ''})", "formato": "paragrafo"},
    {"aba": "experiencia", "campo": "descricao", "chave": "id", "nome": "titulo",
     "contexto": lambda l, p: f"experiência profissional na {l.get('empresa') or ''}", "formato": "linhas"},
    {"aba": "educacao", "campo": "texto", "chave": "titulo", "nome": "titulo",
     "contexto": lambda l, p: f"formação: {l.get('subtitulo') or ''}", "formato": "paragrafo"},
    {"aba": "perfil", "campo": "texto", "chave": "_linha", "nome": None,
     "contexto": lambda l, p: f"apresentação pessoal ({l.get('aba')})", "formato": "paragrafo"},
]


def _rotulo_categoria(cat, planilha):
    for l in planilha.get("categoria", {}).get("linhas", []):
        if l.get("id") == cat:
            return l.get("rotulo") or cat
    return cat or ""


def log(msg):
    print(msg, flush=True)


# ------------------------------------------------------------------------------ cofre
def sem_acento(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "")
    return "".join(c for c in s if not unicodedata.combining(c)).lower().strip()


RE_LINK = re.compile(r"!?\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]")


def limpar_obsidian(texto: str) -> str:
    """[[Alvo|Apelido]] -> Apelido, [[Alvo]] -> Alvo, ![[anexo]] -> nada; tira o frontmatter."""
    texto = re.sub(r"\A---\n.*?\n---\n", "", texto, flags=re.S)
    texto = re.sub(r"!\[\[[^\]]*\]\]", "", texto)
    texto = RE_LINK.sub(lambda m: (m.group(2) or m.group(1)).strip(), texto)
    return re.sub(r"\n{3,}", "\n\n", texto).strip()


_indice_nomes = None


def indice_nomes() -> dict:
    """nome normalizado (arquivo ou alias do frontmatter) -> [caminhos relativos]."""
    global _indice_nomes
    if _indice_nomes is not None:
        return _indice_nomes
    _indice_nomes = {}
    for p in VAULT.rglob("*.md"):
        if any(parte.startswith(".") for parte in p.relative_to(VAULT).parts):
            continue
        rel = str(p.relative_to(VAULT))
        nomes = {p.stem}
        try:
            cab = p.read_text(encoding="utf-8", errors="ignore")[:1500]
        except OSError:
            continue
        fm = re.match(r"\A---\n(.*?)\n---\n", cab, re.S)
        if fm:
            em_alias = False
            for linha in fm.group(1).splitlines():
                if re.match(r"^aliases\s*:", linha):
                    em_alias = True
                    resto = linha.split(":", 1)[1].strip().strip("[]")
                    nomes.update(a.strip().strip("'\"") for a in resto.split(",") if a.strip())
                elif em_alias and re.match(r"^\s*-\s+", linha):
                    nomes.add(re.sub(r"^\s*-\s+", "", linha).strip().strip("'\""))
                elif em_alias and not linha.startswith(" "):
                    em_alias = False
        for n in nomes:
            _indice_nomes.setdefault(sem_acento(n), []).append(rel)
    return _indice_nomes


def ler_nota(rel: str) -> str:
    try:
        return limpar_obsidian((VAULT / rel).read_text(encoding="utf-8", errors="ignore"))[:MAX_NOTA]
    except OSError:
        return ""


def candidatas(nome: str, consulta: str) -> list:
    """[{caminho, titulo, trecho, exato}] sem repetir nota."""
    vistas, saida = set(), []
    for rel in indice_nomes().get(sem_acento(nome or ""), []):
        if rel in vistas:
            continue
        vistas.add(rel)
        saida.append({"caminho": rel, "titulo": Path(rel).stem, "trecho": ler_nota(rel)[:400], "exato": True})
    for r in lib_rag.buscar(consulta, cofre=COFRE, limite=8) or []:
        if r["caminho"] in vistas:
            continue
        vistas.add(r["caminho"])
        saida.append({"caminho": r["caminho"], "titulo": r.get("titulo") or Path(r["caminho"]).stem,
                      "trecho": (r.get("trecho") or "")[:400], "exato": False})
    return saida[:6]


# ------------------------------------------------------------------------------ decisão
# Palavras que aparecem em quase toda nota técnica e por isso não provam que a nota é SOBRE o item.
GENERICAS = {"de", "da", "do", "das", "dos", "com", "para", "por", "e", "o", "a", "os", "as", "em", "no",
             "na", "um", "uma", "que", "llm", "ia", "ti", "sistema", "sistemas", "projeto", "projetos",
             "analista", "gestor", "fundador", "tempo", "integral", "manager", "base", "self", "pro", "pra",
             "solucoes", "empresariais"}


def termos_chave(item: dict) -> set:
    """Termos que uma nota precisa citar para valer: nome do item (empresa, na experiência)
    e, fora das competências, os termos destacados no texto atual (**x**, ==x==, [x](url))."""
    fontes = [item["empresa"]] if item["aba"] == "experiencia" else ([] if item["aba"] == "perfil" else [item["nome"]])
    if item["aba"] != "competencia":
        for g in re.findall(r"\*\*(.+?)\*\*|==(.+?)==|\[([^\]]+)\]\(", item["atual"]):
            fontes += [x for x in g if x]
    termos = set()
    for f in fontes:
        f = sem_acento(f or "")
        if len(f) >= 3 and f not in GENERICAS:
            termos.add(f)
        termos.update(t for t in re.split(r"[^a-z0-9+#]+", f) if len(t) >= 3 and t not in GENERICAS)
    return termos


def menciona(texto: str, termos: set) -> bool:
    t = sem_acento(texto)
    return any(re.search(rf"(?<![a-z0-9]){re.escape(x)}(?![a-z0-9])", t) for x in termos)


def escolher_notas(item: dict, cands: list) -> tuple:
    """Devolve (notas escolhidas, quem decidiu)."""
    exatas = [c for c in cands if c["exato"]]
    if exatas:
        return exatas[:MAX_NOTAS], "nome exato"
    # Só concorre nota que cita o item: o RAG acha nota "parecida" (DevOps para ARIA, AWS para
    # uma vaga de TI) e o LLM tende a aceitar qualquer uma que tenha relação.
    termos = termos_chave(item)
    if termos:
        cands = [c for c in cands if menciona(f"{c['titulo']}\n{ler_nota(c['caminho'])}", termos)]
    if not cands:
        return [], "nenhuma nota cita o item"

    opcoes = {f"n{i}": f"{c['titulo']}: {c['trecho'][:300]}" for i, c in enumerate(cands)}
    opcoes["nenhuma"] = "none of these notes is about this item"
    estado = {"item": item["nome"], "context": item["contexto"], "current_text": item["atual"][:500]}
    r = lib_laya.escolher(estado, "Which note is mainly about this portfolio item?", opcoes)
    if r == "nenhuma":
        return [], "Laya: nenhuma"
    if r in opcoes:
        return [cands[int(r[1:])]], "Laya"

    lista = "\n".join(f"[{i}] {c['titulo']} — {c['trecho'][:300]}" for i, c in enumerate(cands))
    resp = ollama_generate_json(
        f"Item do portfólio: {item['nome']} ({item['contexto']}).\nTexto atual: {item['atual'][:400]}\n\n"
        f"Notas candidatas do Obsidian:\n{lista}\n\n"
        "Quais notas são realmente SOBRE este item (não só citam de passagem)? "
        'Responda em JSON: {"notas": [índices, no máximo 2], "motivo": "curto"}. Lista vazia se nenhuma.',
        model=MODELO_JUIZ, options={"temperature": 0},
        schema={"type": "object", "properties": {"notas": {"type": "array", "items": {"type": "integer"}},
                                                 "motivo": {"type": "string"}}, "required": ["notas"]})
    idx = [i for i in (resp or {}).get("notas", []) if isinstance(i, int) and 0 <= i < len(cands)]
    return [cands[i] for i in idx[:MAX_NOTAS]], "Ollama (Laya em dúvida)"


# ------------------------------------------------------------------------------ escrita e avaliação
# Linhas no começo do texto atual no formato "RÓTULO: valor" (ex.: "NOME: Ruindows") são escolha
# editorial do Pedro, não conteúdo de nota: ficam como estão e o resto é reescrito embaixo delas.
RE_FIXA = re.compile(r"^[A-ZÀ-Ý][A-ZÀ-Ý0-9 _-]{1,20}:\s+\S.*$")


def separar_fixas(texto: str) -> tuple:
    linhas = texto.split("\n")
    fixas = []
    while linhas and RE_FIXA.match(linhas[0].strip()):
        fixas.append(linhas.pop(0).strip())
    return fixas, "\n".join(linhas).strip()


def limites(atual: str, formato: str) -> tuple:
    n = len(atual)
    return max(60, int(n * 0.5)), max(180, int(n * 1.5))


def checar(texto: str, formato: str, minimo: int, maximo: int) -> list:
    prob = []
    if not texto.strip():
        return ["texto vazio"]
    if not minimo <= len(texto) <= maximo:
        prob.append(f"tamanho {len(texto)} fora de {minimo}–{maximo}")
    if texto.count("**") % 2:
        prob.append("** sem fechar")
    if texto.count("==") % 2:
        prob.append("== sem fechar")
    if "[[" in texto:
        prob.append("sobrou [[link]] do Obsidian")
    if formato == "paragrafo" and "\n" in texto.strip():
        prob.append("quebrou linha num texto de um parágrafo")
    if re.search(r"(?m)^\s*(#|[-*•]\s)", texto):
        prob.append("título ou marcador de lista em Markdown")
    return prob


def escrever(item: dict, notas: list, minimo: int, maximo: int, retorno: str = "") -> str:
    blocos = "\n\n".join(f"[{i + 1}] {n['caminho']}\n{ler_nota(n['caminho'])}" for i, n in enumerate(notas))
    formato = ("um único parágrafo" if item["formato"] == "paragrafo"
               else "uma atividade por linha (quebra de linha entre elas), sem marcador no começo")
    prompt = f"""Reescreva um texto do portfólio do Pedro usando AS PALAVRAS DELE, tiradas das notas do Obsidian abaixo.

Item: {item['nome']} — {item['contexto']}
Texto atual no site (só para saber o ASSUNTO e o TAMANHO — não copie nada dele): «{item['atual']}»

Notas do Pedro:
{blocos}

Regras:
- Todo o conteúdo vem das notas: use o vocabulário, as expressões e o tom delas; condense as frases
  delas, não escreva no seu estilo. Nada do texto atual entra se não estiver também nas notas.
- Não acrescente fatos, números, nomes ou opiniões que não estejam nas notas.
- Corrija erros de digitação e acentuação. Nada de sintaxe do Obsidian ([[ ]]).
- Tamanho: entre {minimo} e {maximo} caracteres.
- Formato: {formato}. Pode usar **negrito** em termos técnicos; nada de títulos ou listas Markdown.
{retorno}
Responda em JSON: {{"texto": "..."}}"""
    resp = ollama_generate_json(prompt, model=MODELO, timeout=240, options={"temperature": 0.3},
                                schema={"type": "object", "properties": {"texto": {"type": "string"}},
                                        "required": ["texto"]})
    return ((resp or {}).get("texto") or "").strip()


def avaliar(texto: str, notas: list, item: dict) -> dict:
    blocos = "\n\n".join(f"[{i + 1}] {n['caminho']}\n{ler_nota(n['caminho'])}" for i, n in enumerate(notas))
    resp = ollama_generate_json(
        f"ITEM DO PORTFÓLIO: {item['nome']} — {item['contexto']}\n\n"
        f"NOTAS (fonte):\n{blocos}\n\nTEXTO NOVO:\n«{texto}»\n\n"
        "Avalie o TEXTO NOVO em relação às NOTAS.\n"
        "NÃO conta como inventado: corrigir erro de digitação ou acento (ex.: 'detubardo' -> 'deturpado'), "
        "tirar a sintaxe [[ ]] do Obsidian, pôr **negrito**, resumir ou juntar frases. Conta como inventado "
        "só um FATO, número, nome ou opinião que as notas não dizem.\n"
        "- inventado: lista de afirmações do texto novo que NÃO aparecem nas notas (vazia se nenhuma).\n"
        "- fidelidade: 0 a 10 (10 = tudo o que o texto diz está nas notas).\n"
        "- voz: 0 a 10 (10 = usa as mesmas palavras e o mesmo tom das notas).\n"
        "- sobre_o_item: true só se as NOTAS tratam do ITEM DO PORTFÓLIO em si (não de outro assunto "
        "que só tem relação com ele).\n"
        'Responda em JSON: {"inventado": [...], "fidelidade": n, "voz": n, "sobre_o_item": true/false}',
        model=MODELO_JUIZ, timeout=240, options={"temperature": 0},
        schema={"type": "object", "properties": {
            "inventado": {"type": "array", "items": {"type": "string"}},
            "fidelidade": {"type": "integer"}, "voz": {"type": "integer"}, "sobre_o_item": {"type": "boolean"}},
            "required": ["inventado", "fidelidade", "voz", "sobre_o_item"]})
    return resp or {"inventado": ["avaliação falhou"], "fidelidade": 0, "voz": 0, "sobre_o_item": False}


# ------------------------------------------------------------------------------ propor
def itens_da_planilha(planilha: dict, aba=None, ident=None) -> list:
    itens = []
    for alvo in ALVOS:
        if aba and alvo["aba"] != aba:
            continue
        for l in planilha.get(alvo["aba"], {}).get("linhas", []):
            atual = (l.get(alvo["campo"]) or "").strip()
            if not atual:
                continue                       # só reescreve o que já tem texto
            chave = l["_linha"] if alvo["chave"] == "_linha" else l.get(alvo["chave"])
            if ident and str(chave) != ident:
                continue
            nome = l.get(alvo["nome"]) if alvo["nome"] else atual[:120]
            itens.append({"aba": alvo["aba"], "campo": alvo["campo"], "chave_col": alvo["chave"],
                          "empresa": l.get("empresa"),
                          "chave": chave, "nome": str(nome).strip("/ "), "atual": atual,
                          "contexto": alvo["contexto"](l, planilha), "formato": alvo["formato"]})
    return itens


def assinatura(item: dict, notas: list) -> str:
    h = hashlib.sha1()
    h.update(json.dumps([item["atual"], MODELO, MODELO_JUIZ, VERSAO], ensure_ascii=False).encode())
    for n in notas:
        try:
            h.update(f"{n['caminho']}:{(VAULT / n['caminho']).stat().st_mtime}".encode())
        except OSError:
            pass
    return h.hexdigest()[:16]


def propor(args):
    if not VAULT.is_dir():
        sys.exit(f"VAULT_PEDRO não aponta para um cofre: {VAULT}")
    SAIDA.mkdir(exist_ok=True)
    cache_p = SAIDA / "cache.json"
    cache = {} if args.refazer or not cache_p.exists() else json.loads(cache_p.read_text())

    planilha = xs.ler(PLANILHA)
    itens = itens_da_planilha(planilha, args.aba, args.id)
    if args.limite:
        itens = itens[:args.limite]
    log(f"{len(itens)} itens · escrita: {MODELO} · avaliação: {MODELO_JUIZ} · Laya: "
        f"{'ok' if lib_laya.disponivel() else 'fora do ar (decide o Ollama)'}")

    resultados = []
    for i, item in enumerate(itens, 1):
        rotulo = f"[{i}/{len(itens)}] {item['aba']}/{item['chave']}"
        t0 = time.time()
        # competência tem nome forte ("Docker"); hobby/projeto/experiência têm nome genérico
        # ("self-hosting/", "Analista de Infraestrutura"): aí o texto atual ajuda a achar o assunto
        if item["aba"] == "competencia":
            consulta = f"{item['nome']} — {item['contexto']}"
        elif item["aba"] == "perfil":
            consulta = item["atual"]
        else:
            consulta = f"{item['nome']} — {item['contexto']}. {item['atual'][:300]}"
        cands = candidatas(item["nome"] if item["aba"] != "perfil" else "", consulta)
        notas, quem = escolher_notas(item, cands)
        base = {**item, "notas": [n["caminho"] for n in notas], "decidido_por": quem}

        if not notas:
            res = {**base, "status": "sem nota", "proposto": "", "fidelidade": None, "voz": None,
                   "problemas": "nenhuma nota do cofre é sobre este item"}
        else:
            ass = assinatura(item, notas)
            chave_cache = f"{item['aba']}|{item['chave']}|{item['campo']}"
            if cache.get(chave_cache, {}).get("assinatura") == ass:
                resultados.append(cache[chave_cache])
                log(f"{rotulo} (cache) {cache[chave_cache]['status']}")
                continue
            fixas, corpo = separar_fixas(item["atual"])
            alvo = {**item, "atual": corpo}
            minimo, maximo = limites(corpo, item["formato"])
            texto = escrever(alvo, notas, minimo, maximo)
            prob = checar(texto, item["formato"], minimo, maximo)
            if prob:                                   # 1 nova tentativa, dizendo o que errou
                texto2 = escrever(alvo, notas, minimo, maximo,
                                  "Atenção — a tentativa anterior teve: " + "; ".join(prob) + ".")
                prob2 = checar(texto2, item["formato"], minimo, maximo)
                if len(prob2) <= len(prob):
                    texto, prob = texto2, prob2
            av = (avaliar(texto, notas, item) if texto
                  else {"inventado": [], "fidelidade": 0, "voz": 0, "sobre_o_item": True})
            inventado = [x for x in av.get("inventado") or [] if str(x).strip()]
            # nome exato: a nota É sobre o item, por definição — o juiz só confirma os demais
            sobre = quem == "nome exato" or av.get("sobre_o_item") is not False
            ok = (sobre and not prob and not inventado and (av.get("fidelidade") or 0) >= FIDELIDADE_MIN)
            if fixas and texto:
                texto = "\n".join(fixas + [texto])
            res = {**base, "status": "aprovado" if ok else ("revisar" if sobre else "nota errada"),
                   "proposto": texto, "fidelidade": av.get("fidelidade"), "voz": av.get("voz"),
                   "problemas": "; ".join((["a nota não é sobre este item"] if not sobre else [])
                                          + prob + [f"inventado: {x}" for x in inventado]),
                   "assinatura": ass}
            cache[chave_cache] = res
            cache_p.write_text(json.dumps(cache, ensure_ascii=False, indent=1))
        resultados.append(res)
        log(f"{rotulo} {res['status']} · {quem} · {', '.join(Path(n).stem for n in res['notas']) or '—'}"
            f" · fid {res['fidelidade']} · {time.time() - t0:.0f}s")

    gravar_revisao(resultados)


def gravar_revisao(res: list):
    cab = ["aplicar", "status", "aba", "chave", "campo", "texto_atual", "texto_proposto",
           "notas", "decidido_por", "fidelidade", "voz", "problemas"]
    ordem = {"aprovado": 0, "revisar": 1, "nota errada": 2, "sem nota": 3}
    linhas = [["", r["status"], r["aba"], r["chave"], r["campo"], r["atual"], r["proposto"],
               "\n".join(r["notas"]), r["decidido_por"], r["fidelidade"], r["voz"], r["problemas"]]
              for r in sorted(res, key=lambda r: (ordem.get(r["status"], 3), r["aba"]))]
    xs.escrever_novo(SAIDA / "revisao.xlsx", [{
        "nome": "revisao", "cabecalho": cab, "linhas": linhas,
        "larguras": [9, 10, 12, 16, 10, 55, 55, 34, 18, 10, 6, 40]}])

    md = ["# Revisão Obsidian -> conteudo.xlsx", "",
          f"{sum(r['status'] == 'aprovado' for r in res)} aprovados · "
          f"{sum(r['status'] == 'revisar' for r in res)} a revisar · "
          f"{sum(r['status'] == 'nota errada' for r in res)} com nota errada · "
          f"{sum(r['status'] == 'sem nota' for r in res)} sem nota", ""]
    for r in res:
        md += [f"## {r['aba']}/{r['chave']} — {r['status']} (fid {r['fidelidade']}, voz {r['voz']})",
               f"notas: {', '.join(r['notas']) or '—'} · {r['decidido_por']}",
               f"- atual: {r['atual']}", f"- proposto: {r['proposto'] or '—'}"]
        if r["problemas"]:
            md.append(f"- problemas: {r['problemas']}")
        md.append("")
    (SAIDA / "revisao.md").write_text("\n".join(md), encoding="utf-8")
    log(f"\nrevisão: {SAIDA / 'revisao.xlsx'} (resumo em revisao.md)")


# ------------------------------------------------------------------------------ aplicar
def sim(v) -> bool:
    return sem_acento(str(v or "")) in ("sim", "s", "x", "1", "ok", "yes")


def norm(s) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()


def aplicar(args):
    rev = Path(args.revisao)
    if not rev.exists():
        sys.exit(f"Não achei a revisão: {rev}. Rode `propor` antes.")
    if list(REPO.glob(".~lock.conteudo.xlsx*")):
        sys.exit("O conteudo.xlsx está aberto no LibreOffice/Excel. Feche e rode de novo.")

    linhas = next(iter(xs.ler(rev).values()))["linhas"]
    aceitas = [l for l in linhas if sim(l.get("aplicar")) and norm(l.get("texto_proposto"))]
    if not aceitas:
        sys.exit('Nenhuma linha com "sim" na coluna aplicar.')

    planilha = xs.ler(PLANILHA)
    mudancas, pulos = [], []
    for l in aceitas:
        aba, campo, chave = l["aba"], l["campo"], str(l["chave"])
        dados = planilha.get(aba)
        alvo = next((a for a in ALVOS if a["aba"] == aba and a["campo"] == campo), None)
        if not dados or not alvo or campo not in dados["cabecalho"]:
            pulos.append(f"{aba}/{chave}: aba ou coluna não existe mais")
            continue
        if alvo["chave"] == "_linha":
            linha = next((x for x in dados["linhas"] if str(x["_linha"]) == chave.split(".")[0]), None)
        else:
            linha = next((x for x in dados["linhas"] if str(x.get(alvo["chave"])) == chave), None)
        if not linha:
            pulos.append(f"{aba}/{chave}: linha não encontrada")
            continue
        if norm(linha.get(campo)) != norm(l.get("texto_atual")):
            pulos.append(f"{aba}/{chave}: o texto mudou na planilha depois da revisão")
            continue
        col = xs.col_letra(dados["cabecalho"].index(campo))
        mudancas.append((aba, f"{col}{linha['_linha']}", str(l["texto_proposto"]).strip()))

    if not mudancas:
        sys.exit("Nada para aplicar.\n" + "\n".join(pulos))
    SAIDA.mkdir(exist_ok=True)
    backup = SAIDA / f"conteudo.antes-{datetime.now():%Y%m%d-%H%M%S}.xlsx"
    shutil.copy2(PLANILHA, backup)
    tmp = PLANILHA.with_suffix(".tmp.xlsx")
    falhas = xs.remendar(PLANILHA, tmp, mudancas)
    os.replace(tmp, PLANILHA)
    log(f"{len(mudancas) - len(falhas)} textos gravados no conteudo.xlsx (backup: {backup.name})")
    for f in falhas:
        log(f"  não gravou {f[0]}!{f[1]}: célula não existe")
    for p in pulos:
        log(f"  pulado — {p}")
    log("Confira em /?validar=1 e no git diff.")


# ------------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("propor", help="gera saida/revisao.xlsx")
    p.add_argument("--aba", choices=[a["aba"] for a in ALVOS])
    p.add_argument("--id", help="só um item (valor da coluna-chave da aba)")
    p.add_argument("--limite", type=int)
    p.add_argument("--refazer", action="store_true", help="ignora o cache")
    a = sub.add_parser("aplicar", help="grava no conteudo.xlsx as linhas com aplicar = sim")
    a.add_argument("--revisao", default=str(SAIDA / "revisao.xlsx"))
    args = ap.parse_args()
    propor(args) if args.cmd == "propor" else aplicar(args)


if __name__ == "__main__":
    main()
