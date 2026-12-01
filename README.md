# NettoTech — portfólio

Site pessoal de **Pedro Henrique Netto dos Santos**, Analista de Infraestrutura.
No ar em **[nettotech.com.br](https://nettotech.com.br)**.

Interface em estética de terminal CRT steampunk: fósforo verde sobre fundo quase preto,
dentro de um gabinete de metal oxidado (rebites, lâmpada âmbar, chave de alavanca para o
tema, manômetro no contador), com retícula halftone, engrenagens girando nos cantos e
títulos de pôster em letra condensada. O tema claro ("pôster") é papel verde-claro
reticulado com tinta preta. Brilho, scanlines e vinheta de tubo por cima nos dois.
O cartão de entrada abre com uma **ficha de operador** trancada por um login de
brincadeira — usuário e senha estão no post-it colado na tela (`p.netto` / `senha`) — e
a seção de competências é um grafo de conhecimento navegável.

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
| `secao` (linha `posts`) | título e nota da seção de posts — o **conteúdo** vem do blog, não daqui |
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
| `==destaque==` | cor de acento (verde de fósforo) |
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
- **Coluna `pai`** (aba `competencia`) — opcional. Prende a competência a outra em vez
  do hub da categoria no grafo: `ubuntu` e `kubuntu` com `pai` = `linux` orbitam o Linux.
- **Quebra de linha na `descricao`** da competência aparece como quebra de linha no painel.
- **Coluna `ordem`** — opcional, só onde a ordem importa. Se preenchida, ordena por
  ela; se vazia, usa a ordem das linhas. Existe como proteção caso você clique em
  "Classificar" sem querer.

### A seção `posts` é a exceção

As postagens vêm do **blog**, não da planilha — aparecem sozinhas quando você publica,
sem deploy. O feed do Blogspot não envia cabeçalho CORS, então o navegador não pode
buscá-lo com `fetch()`; a saída é JSONP (`alt=json-in-script`), que funciona porque
`<script>` não passa por CORS.

A planilha controla **como** a seção aparece, não o que ela mostra:

A seção é um **carrossel**: os 6 posts mais recentes, do mais novo ao mais antigo,
com link para o blog no fim. A faixa usa rolagem nativa com encaixe (`scroll-snap`) —
arrastar no celular, trackpad, teclado e leitor de tela funcionam sem código nosso, e
os 6 cards ficam no DOM mesmo fora da vista.

| chave em `config` | |
|---|---|
| `blog_url` | endereço do blog — a seção, o botão e a badge do cartão de entrada |
| `posts_total` | quantos posts o carrossel mostra (6 ≈ 19 KB no feed) |

Usa o feed `default` (com `content`), não o `summary`: o `summary` do Blogger vem com
palavras coladas na fronteira dos blocos (`…um ChecksumÉ um código…`) porque ele tira
as tags sem pôr espaço. Custa mais — 6 posts ≈ 19 KB gzip contra 5 KB — em troca de
trecho legível. Se o peso incomodar, baixe `posts_total`.

Se o blog não responder, **só essa seção** mostra um aviso com link direto; o resto da
página segue normal.

### O fundo animado

Colunas de `█` e `░` escorrendo atrás de todo o conteúdo, e a cada ~14 s o wordmark
NETTO atravessa a tela de cima a baixo. É decoração: um `<canvas>` fixo em `z-index:0`,
com o conteúdo em `z-index:1`, sem captura de clique e fora da árvore de acessibilidade.

Desliga em dois casos, sem você fazer nada:

- **`prefers-reduced-motion: reduce`** — não anima devagar, simplesmente não entra no
  DOM;
- **aba em segundo plano** — não gasta bateria desenhando o que ninguém vê.

Roda a ~20 fps de propósito (chuva de matriz é chunky; 60 fps triplicaria o custo sem
mudar nada) e lê as cores do CSS a cada quadro, então o tema claro acompanha sozinho.

Para desligar de vez, ponha `nao` na chave **`fundo_animado`** da aba `config`.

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

- A planilha fora do ar não deixa a página em branco: as 9 seções renderizam, cada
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
| `posts-blog.js` | busca as postagens do Blogspot por JSONP e ordena por data |
| `matrix-bg.js` | chuva de caracteres no fundo, com o wordmark NETTO descendo |
| `term-core.jsx` | barra de topo, tema (chave de alavanca), manômetro, engrenagens, títulos de pôster, ficha de operador com login, cartão de entrada, hobbies, infraestrutura de erro |
| `term-sections.jsx` | projetos e certificados |
| `term-graph.jsx` | grafo de competências (simulação de forças + canvas) |
| `term-extra.jsx` | experiências, educação, contato, modal de imagem |
| `term-app.jsx` | monta a árvore e decide site × relatório |
| `terminal.css` | estilos, incluindo os dois temas, o gabinete, a retícula e o post-it |
| `assets/operador-steampunk.jpg` | retrato da ficha de operador (recriação steampunk em retícula verde e preta) |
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

**O que não migrou para a planilha, de propósito:** os glifos (`├──`, `↗`, `[wa]`), o
login da ficha de operador (`p.netto` / `senha`, em `term-core.jsx` — é cenário, não
protege nada), a placa NETTOTECH do rodapé e o link de pular navegação. Estrutura é
código; conteúdo é planilha.

**Campos opcionais da ficha de operador** (aba `config`): `ficha_funcao`, `ficha_base` e
`ficha_status`. Sem eles, a ficha usa o 1º item de `cargo_chips`, `metabar_local` e
"online".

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
- **A data do post também derrapa de fuso.** O `published` do feed traz o fuso do
  blog (`…-07:00`); formatar com `new Date()` mostra o dia seguinte para quem está a
  leste de UTC. O código fatia o prefixo `AAAA-MM-DD` — a data certa é a do blog.
- **O número de cada seção é derivado**, não escrito no código: vem da posição da
  linha na aba `secao`. Reordenar seções é reordenar linhas. Mas a ordem em `<main>`
  (`term-app.jsx`) continua sendo código, e o scrollspy assume que as duas batem — se
  divergirem, o realce da nav gruda na seção errada sem erro nenhum.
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
