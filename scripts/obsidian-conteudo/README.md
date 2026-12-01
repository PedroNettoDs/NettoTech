# Obsidian → conteudo.xlsx

Reescreve os textos que **já estão** na planilha do site com as palavras das notas do cofre
(`VAULT_PEDRO`). Não cria item novo e não mexe em rótulo, URL, data ou microtexto de interface.

Roda tudo local, com o que o Alfred já tem no ar:

| etapa | quem faz |
|---|---|
| achar notas candidatas | nota com o mesmo nome/alias + RAG do Alfred (FTS5 + vetores bge-m3) |
| decidir qual nota serve | nome exato vence; senão o **Laya** (`choice`); Laya em dúvida → Ollama |
| escrever | Ollama (`MODEL_CHAT`, ou `MODELO_ESCRITA`) resume a nota no tamanho do site |
| avaliar | 2º passe do Ollama (`MODELO_JUIZ`): o que foi inventado, fidelidade e voz (0–10) |

## Uso

```bash
./scripts/obsidian-conteudo/rodar.sh propor              # todos os itens
./scripts/obsidian-conteudo/rodar.sh propor --aba competencia --id windows
```

Gera `saida/revisao.xlsx` (e um resumo em `saida/revisao.md`). **Nada muda no conteudo.xlsx.**
Abra a revisão, escreva `sim` na coluna `aplicar` do que quiser aceitar — pode editar o
`texto_proposto` antes — salve e rode:

```bash
./scripts/obsidian-conteudo/rodar.sh aplicar
```

Só as linhas com `sim` vão para a planilha, e só se o texto atual dela ainda for o mesmo da
revisão. Um backup do conteudo.xlsx fica em `saida/`. Depois, confira em `/?validar=1`.

Status na revisão: `aprovado` (sem nada inventado, fidelidade ≥ 8 e no formato do site),
`revisar` (olhe os `problemas`), `nota errada` (o juiz achou que a nota escolhida trata de
outro assunto) e `sem nota` (o cofre não tem nota sobre aquilo; o texto atual fica).

Resultados ficam em cache (`saida/cache.json`): rodar de novo só refaz o que mudou na planilha
ou nas notas. `--refazer` ignora o cache. `saida/` não vai para o git nem para o deploy.
