# NettoTech — portfólio

Site pessoal de **Pedro Henrique Netto dos Santos**, Analista de Infraestrutura.
No ar em **[nettotech.com.br](https://nettotech.com.br)**.

Interface em estética de terminal: fundo escuro, fonte monoespaçada, bordas de 1px,
zero blur e zero gradiente de cor. Tema claro/escuro, e a seção de competências é um
grafo de conhecimento navegável.

**O conteúdo do site inteiro mora numa planilha.** Não é preciso abrir código para
editar um projeto, uma experiência ou um texto.

---

## 1. Editar o conteúdo

Abra **`conteudo.xlsx`** no LibreOffice Calc ou no Excel, edite, salve e publique
(`npm run deploy`). Cada aba alimenta uma parte do site, e **a ordem das linhas é a
ordem em que aparecem na página**.

| aba | o que alimenta |
|---|---|
| `perfil` | os dois textos do cartão de entrada (`sobre` e `resumo`) |
| `hobbie` | a árvore `~/hobbies` |
| `projeto` | os cards de projeto |
| `competencia` | os nós do grafo de competências |
| `categoria` · `nivel` | as 8 categorias e os 3 níveis de domínio do grafo |
| `certificado` | a lista de certificações |
| `experiencia` | a linha do tempo profissional |
| `educacao` | os painéis de formação |
| `contato` | os canais de contato |
| `secao` | título e subtítulo de cada seção |
| `config` | textos avulsos (rodapé, barra de status, URLs, prompt) |
| `_leia-me` | documentação do formato — ignorada pelo site |

Abas cujo nome começa com `_` são ignoradas.

### Marcação de texto

Vale em qualquer coluna de descrição ou texto:

| você escreve | resultado |
|---|---|
| `**forte**` | destaque, com tinta mais clara |
| `==destaque==` | cor de acento (laranja) |
| `_apagado_` | tom apagado |
| `[texto](https://…)` | link, abre em nova aba |
| `\*` `\_` `\=` `\[` | o símbolo literal |

Underscore no meio de palavra **não** vira marcação, então `active_directory` e
`snake_case` ficam intactos. Se você abrir `**` e esquecer de fechar, o texto aparece
literal e um aviso surge na seção — nada some.

### Convenções de célula

- **Listas simples** (`tags`, `conecta_com`) — separe por vírgula.
- **Bullets** (`descricao` da experiência, `itens` da educação) — uma por linha, com
  quebra de linha *dentro* da célula (`Ctrl+Enter` no LibreOffice, `Alt+Enter` no Excel).
- **Datas** (`inicio`, `fim`, `data`) — use célula de data de verdade. `fim` vazio
  significa "atual".
- **Sim/não** (`extra`, `mostrar_rotulo`) — `sim`, `x`, `1` ou vazio.
- **Coluna `ordem`** — opcional, só onde a ordem importa. Se preenchida, ordena por
  ela; se vazia, usa a ordem das linhas. Existe como proteção caso você clique em
  "Classificar" sem querer.

### Conferir se ficou tudo certo

Abra **`/?validar=1`** no site. Ele lista o que cada aba entregou e todos os
problemas encontrados, com o número da linha:

```
competencia · linha 27 — categoria "devopz" não existe (válidas: so, rede, cloud, devops, …)
```

Linha com erro é **descartada**, e a seção correspondente mostra um aviso — o resto
da página continua funcionando normalmente.

---

## 2. Como o site funciona

**Não há etapa de build.** Nada de bundler, transpilador em CI ou `node_modules` em
produção. O navegador recebe os arquivos como estão e monta tudo em tempo de execução:

```
index.html
  ├─ <head>  dispara o fetch de conteudo.xlsx cedo, para o arquivo chegar
  │          enquanto o Babel ainda está baixando
  │
  ├─ React 18 + ReactDOM (UMD, unpkg)
  ├─ Babel Standalone ......... compila o JSX no navegador
  ├─ vendor/xlsx.mini.min.js .. lê o .xlsx (fixado no repo, não vem de CDN)
  ├─ conteudo-md.js ........... marcação -> nós React
  ├─ conteudo-loader.js ....... busca, valida e publica o conteúdo em globais
  │
  └─ term-*.jsx ............... os componentes, compilados pelo Babel
```

O loader termina **antes** do primeiro render. É por isso que os componentes
continuam síncronos: quando o React monta, os dados já estão lá. Enquanto o
workbook não chega, aparece uma tela de boot — que na prática dura ~0 frames,
porque a planilha (~33 KB, mesma origem) chega bem antes dos 639 KB do Babel.

### Se o conteúdo falhar

O loader **sempre** define todos os globais, mesmo em falha total — array vazio,
nunca ausente. Os erros viajam num canal separado (`window.Conteudo.erros`), jamais
no lugar do dado. Consequências:

- A planilha fora do ar não deixa a página em branco: as 8 seções renderizam, cada
  uma com seu aviso.
- Um erro numa aba afeta só a seção daquela aba.
- Cada seção ainda é envolvida por um *error boundary*, porque o React 18 desmonta a
  árvore inteira num erro não capturado.

---

## 3. Arquivos

### Vivos

| arquivo | |
|---|---|
| `index.html` | ponto de entrada: SEO, tema, ordem de carga |
| `conteudo.xlsx` | **o conteúdo do site** |
| `conteudo-loader.js` | busca, valida e publica o conteúdo (esquema declarativo, uma entrada por aba) |
| `conteudo-md.js` | interpretador da marcação |
| `term-core.jsx` | barra de topo, tema, cartão de entrada, hobbies, infraestrutura de erro |
| `term-sections.jsx` | projetos e certificados |
| `term-graph.jsx` | grafo de competências (simulação de forças + canvas) |
| `term-extra.jsx` | experiências, educação, contato, modal de imagem |
| `term-app.jsx` | monta a árvore e decide site × relatório |
| `terminal.css` | estilos, incluindo os dois temas |
| `vendor/xlsx.mini.min.js` | SheetJS 0.20.3, build mini |

### Não carregados

`app.jsx`, `hero.jsx`, `sections-core.jsx`, `sections-extra.jsx`, `matchnetto.jsx` e
`styles.css` são o **design anterior** (mármore/grego). Continuam no repositório como
histórico, mas nenhum é referenciado pelo `index.html`. Também há ~8,3 MB em
`img/storys*.png` que pertenciam a uma seção removida.

---

## 4. Rodar e publicar

```bash
npm install          # só o wrangler, para o deploy
npm run dev          # servidor local (wrangler dev)
npm run deploy       # publica na Cloudflare
```

Qualquer servidor estático serve para desenvolvimento — mas **abrir o `index.html`
direto pelo `file://` não funciona**: o navegador bloqueia as buscas que o Babel faz
pelos `.jsx` e a que o loader faz pela planilha. A página fica em branco, sem erro
óbvio. Sempre sirva por HTTP.

```bash
python3 -m http.server 8000   # depois abra http://localhost:8000
```

Hospedagem: **Cloudflare Workers Assets** (`wrangler.jsonc`), servindo a raiz do
repositório. Consequências que valem saber:

- Todo arquivo novo na raiz é **publicado** a menos que entre no `.assetsignore`.
  O `conteudo.xlsx` fica, portanto, baixável publicamente — nada de aba com
  informação que não deva ser pública.
- Os arquivos de lock que o LibreOffice cria (`.~lock.conteudo.xlsx#`) já estão
  ignorados no git e no deploy.

---

## 5. Decisões de projeto

**Simulação de forças escrita à mão, sem d3.** O grafo tem 53 nós, então a repulsão
O(n²) custa ~1,4 mil pares por quadro — irrelevante. Trazer d3 seria mais um script
de CDN e menos controle sobre o traço de 1px. O desenho é em canvas, mas a informação
real vive numa lista acessível a leitores de tela; o canvas é `aria-hidden`.

**Cores das categorias no CSS, não na planilha.** Cada categoria tem duas variantes
(tema claro e escuro), e o CSS já resolve a troca sozinho. As variáveis são
`--cat-<id>` no `terminal.css`. As colunas `cor_escura`/`cor_clara` existem para
sobrescrever ou para criar uma categoria nova sem tocar em código.

**SheetJS fixado no repositório em vez de CDN.** Remove um terceiro domínio (DNS +
TLS a mais) e elimina o cenário em que o unpkg passa num proxy corporativo e o CDN da
SheetJS não — caso em que React e Babel carregariam e só o conteúdo morreria. O build
`mini` custa 84 KB gzip; o `full` custaria 334 KB sem acrescentar nada que se use.

**O que não migrou para a planilha, de propósito:** os glifos (`├──`, `↗`, `[wa]`), a
arte ASCII do rodapé (o alinhamento depende da contagem de caracteres) e o link de
pular navegação. Estrutura é código; conteúdo é planilha.

---

## 6. Armadilhas conhecidas

Coisas que já morderam e estão documentadas no código, para não morderem de novo:

- **Datas e fuso horário.** Com `cellDates`, o SheetJS monta o `Date` com semântica
  de hora *local*: a célula de 01/11/2025 vira `2025-10-31T21:00Z` em UTC−3. Ler por
  `toISOString()` **atrasa um dia** para quem está a leste de UTC — invisível no
  Brasil, visível para um recrutador em Tóquio. Use sempre os getters locais.
- **`toLocaleDateString("pt-BR", {month:"short"})` devolve `"nov."`**, com ponto, e
  varia entre navegadores. Por isso o array de meses é fixo.
- **Nada de lookbehind em regex** (`(?<=…)`). Safari < 16.4 não suporta, e um literal
  de regex inválido é erro de *parse*: o arquivo inteiro deixa de carregar.
- **Se você reintroduzir um `const` para um dado de conteúdo**, ele sombreia o global
  que o loader preencheu — a planilha é lida, ninguém usa, e o conteúdo velho renderiza
  sem nenhum erro. Os identificadores de conteúdo (`PROJECTS`, `SKILL_NODES`, …) são
  livres de propósito.
- **Tag nova exige conferir o CSS.** Vários seletores são específicos
  (`.tree-row p b`, `.bul li .m`); emitir uma tag diferente pode não pegar estilo
  nenhum, sem erro visível.

---

## 7. Licença

Código e conteúdo pessoais. Sinta-se à vontade para se inspirar na arquitetura;
o conteúdo (textos, imagens, currículo) é meu.
