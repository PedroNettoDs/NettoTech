"""
Leitura, escrita e remendo de .xlsx só com a biblioteca padrão.

Por que sem openpyxl: o conteudo.xlsx é editado no LibreOffice e lido pelo SheetJS no site.
Reabrir e salvar com outra biblioteca reescreveria o arquivo inteiro (estilos, larguras,
metadados). Aqui o remendo troca SÓ as células alteradas e copia o resto byte a byte.

    ler(caminho)                         -> {aba: {"cabecalho": [...], "linhas": [{col: valor, "_linha": n}]}}
    escrever_novo(caminho, abas)         -> cria um .xlsx simples (planilha de revisão)
    remendar(origem, destino, mudancas)  -> troca o texto de células existentes
"""

import re
import zipfile
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "rel": "http://schemas.openxmlformats.org/package/2006/relationships"}


# ---------------------------------------------------------------- utilidades
def col_letra(n: int) -> str:
    """0 -> A, 25 -> Z, 26 -> AA."""
    s = ""
    n += 1
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def col_indice(ref: str) -> int:
    letras = re.match(r"[A-Z]+", ref).group(0)
    n = 0
    for ch in letras:
        n = n * 26 + (ord(ch) - 64)
    return n - 1


def _texto_si(si) -> str:
    """Texto de um <si> ou <is> (simples ou com runs de formatação)."""
    partes = []
    for t in si.iter(f"{{{NS['m']}}}t"):
        partes.append(t.text or "")
    return "".join(partes)


def _mapa_abas(z: zipfile.ZipFile) -> dict:
    """Nome da aba -> caminho do XML dentro do zip."""
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    alvo = {r.get("Id"): r.get("Target") for r in rels.findall("rel:Relationship", NS)}
    abas = {}
    for s in wb.find("m:sheets", NS):
        rid = s.get(f"{{{NS['r']}}}id")
        t = alvo[rid].lstrip("/")
        abas[s.get("name")] = t if t.startswith("xl/") else "xl/" + t
    return abas


# ---------------------------------------------------------------- leitura
def ler(caminho) -> dict:
    with zipfile.ZipFile(caminho) as z:
        compartilhadas = []
        if "xl/sharedStrings.xml" in z.namelist():
            sst = ET.fromstring(z.read("xl/sharedStrings.xml"))
            compartilhadas = [_texto_si(si) for si in sst.findall("m:si", NS)]
        saida = {}
        for nome, xml in _mapa_abas(z).items():
            raiz = ET.fromstring(z.read(xml))
            grade = {}
            for row in raiz.iter(f"{{{NS['m']}}}row"):
                r = int(row.get("r"))
                for c in row.findall("m:c", NS):
                    ref, t = c.get("r"), c.get("t")
                    if t == "s":
                        v = c.find("m:v", NS)
                        val = compartilhadas[int(v.text)] if v is not None else ""
                    elif t == "inlineStr":
                        val = _texto_si(c.find("m:is", NS))
                    else:
                        v = c.find("m:v", NS)
                        val = v.text if v is not None else None
                    if val not in (None, ""):
                        grade[(r, col_indice(ref))] = val
            if not grade:
                saida[nome] = {"cabecalho": [], "linhas": []}
                continue
            ncol = max(c for _, c in grade) + 1
            cab = [str(grade.get((1, c), "")).strip() for c in range(ncol)]
            linhas = []
            for r in sorted({r for r, _ in grade if r > 1}):
                d = {"_linha": r}
                for c, h in enumerate(cab):
                    if h:
                        d[h] = grade.get((r, c))
                linhas.append(d)
            saida[nome] = {"cabecalho": cab, "linhas": linhas}
        return saida


# ---------------------------------------------------------------- escrita (arquivo novo)
_CT = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>{abas}</Types>"""
_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>"""
_ESTILOS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>"""


def _celula(ref: str, valor, estilo: int) -> str:
    if valor is None or valor == "":
        return ""
    if isinstance(valor, (int, float)) and not isinstance(valor, bool):
        return f'<c r="{ref}" s="{estilo}"><v>{valor}</v></c>'
    return (f'<c r="{ref}" s="{estilo}" t="inlineStr"><is><t xml:space="preserve">'
            f'{escape(str(valor))}</t></is></c>')


def escrever_novo(caminho, abas: list) -> None:
    """abas = [{"nome", "cabecalho": [...], "linhas": [[...]], "larguras": [...]}]."""
    with zipfile.ZipFile(caminho, "w", zipfile.ZIP_DEFLATED) as z:
        overrides, sheets, rels = "", "", ""
        for i, aba in enumerate(abas, 1):
            overrides += (f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/'
                          'vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>')
            sheets += f'<sheet name="{escape(aba["nome"])}" sheetId="{i}" r:id="rId{i}"/>'
            rels += (f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/'
                     f'2006/relationships/worksheet" Target="worksheets/sheet{i}.xml"/>')
            cols = "".join(f'<col min="{j + 1}" max="{j + 1}" width="{w}" customWidth="1"/>'
                           for j, w in enumerate(aba.get("larguras", [])))
            linhas = [aba["cabecalho"]] + aba["linhas"]
            corpo = ""
            for r, valores in enumerate(linhas, 1):
                est = 1 if r == 1 else 2
                corpo += f'<row r="{r}">' + "".join(
                    _celula(f"{col_letra(c)}{r}", v, est) for c, v in enumerate(valores)) + "</row>"
            z.writestr(f"xl/worksheets/sheet{i}.xml",
                       '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                       f'<worksheet xmlns="{NS["m"]}"><sheetViews><sheetView workbookViewId="0">'
                       '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'
                       f'</sheetView></sheetViews>{"<cols>" + cols + "</cols>" if cols else ""}'
                       f'<sheetData>{corpo}</sheetData></worksheet>')
        z.writestr("[Content_Types].xml", _CT.format(abas=overrides))
        z.writestr("_rels/.rels", _RELS)
        z.writestr("xl/workbook.xml",
                   '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                   f'<workbook xmlns="{NS["m"]}" xmlns:r="{NS["r"]}"><sheets>{sheets}</sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels",
                   '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                   f'<Relationships xmlns="{NS["rel"]}">{rels}'
                   f'<Relationship Id="rId{len(abas) + 1}" Type="http://schemas.openxmlformats.org/officeDocument/'
                   '2006/relationships/styles" Target="styles.xml"/></Relationships>')
        z.writestr("xl/styles.xml", _ESTILOS)


# ---------------------------------------------------------------- remendo (arquivo existente)
def remendar(origem, destino, mudancas: list) -> list:
    """
    mudancas = [(aba, ref, novo_texto)]. Troca só essas células (como texto inline,
    mantendo o estilo `s` da célula). Todo o resto do arquivo é copiado byte a byte.
    Devolve a lista de mudanças que NÃO foram aplicadas (célula inexistente).
    """
    falhas = []
    with zipfile.ZipFile(origem) as zin:
        mapa = _mapa_abas(zin)
        por_xml = {}
        for aba, ref, texto in mudancas:
            por_xml.setdefault(mapa[aba], []).append((aba, ref, texto))
        novos = {}
        for xml, lista in por_xml.items():
            s = zin.read(xml).decode("utf-8")
            for aba, ref, texto in lista:
                padrao = re.compile(rf'<c r="{ref}"(?=[\s/>])([^>]*?)(/>|>.*?</c>)', re.S)
                m = padrao.search(s)
                if not m:
                    falhas.append((aba, ref, texto))
                    continue
                estilo = re.search(r'\bs="(\d+)"', m.group(1))
                attr_s = f' s="{estilo.group(1)}"' if estilo else ""
                nova = (f'<c r="{ref}"{attr_s} t="inlineStr"><is><t xml:space="preserve">'
                        f'{escape(texto)}</t></is></c>')
                s = s[:m.start()] + nova + s[m.end():]
            novos[xml] = s.encode("utf-8")
        with zipfile.ZipFile(destino, "w") as zout:
            for info in zin.infolist():
                dado = novos.get(info.filename, zin.read(info.filename))
                novo = zipfile.ZipInfo(info.filename, date_time=info.date_time)
                novo.compress_type = info.compress_type      # o original é "stored": continua assim
                novo.external_attr = info.external_attr
                zout.writestr(novo, dado)
    return falhas
