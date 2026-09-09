/* ==========================================================
   NETTOTECH — marcação de texto para as células da planilha
   Script CLÁSSICO (não passa pelo Babel): nada de JSX aqui,
   tudo é React.createElement. Precisa do React já carregado.

   Sintaxe (proposital, pequena):
     **forte**        -> <strong>
     ==destaque==     -> <span class="k">      (acento; = highlight do Obsidian)
     _apagado_        -> <span class="mono-dim">
     [texto](url)     -> <a target=_blank rel=noopener noreferrer>
     \* \_ \= \[ \\   -> literal

   Regras deliberadas:
   - SEM lookbehind em regex. Safari < 16.4 não suporta, e um literal
     de regex inválido é SyntaxError de PARSE: o arquivo inteiro deixaria
     de carregar e window.MD ficaria indefinido. O scanner é manual.
   - `_` não abre nem fecha no meio de palavra, então active_directory
     e snake_case ficam intactos.
   - Delimitador não fechado vira texto literal + aviso, nunca engole
     o resto do parágrafo.
   - Nunca usa dangerouslySetInnerHTML: a planilha é editada numa GUI
     que adora colar HTML.
   ========================================================== */
(function (global) {
  "use strict";

  var React = global.React;
  var PROF_MAX = 3;                       // aninhamento máximo
  var ESCAPAVEIS = "*_=[]()\\";

  var PARES = [
    { marca: "**", tag: "strong", props: null },
    { marca: "==", tag: "span", props: { className: "k" } },
    { marca: "_", tag: "span", props: { className: "mono-dim" }, intra: false }
  ];

  // letra/dígito/underscore, incluindo acentuadas (sem \p{L}, que é ES2018+)
  function ehPalavra(ch) {
    return !!ch && /[0-9A-Za-z_À-ɏ]/.test(ch);
  }

  function criar(tag, props, filhos) {
    return React.createElement.apply(null, [tag, props].concat(filhos));
  }

  // Procura o fechamento de `marca` a partir de `de`, respeitando escapes.
  // `fimIntra`: se false, o caractere seguinte ao fechamento não pode ser
  // de palavra (regra do `_`).
  function acharFim(txt, de, marca, fimIntra) {
    var i = de;
    while (i < txt.length) {
      if (txt.charAt(i) === "\\") { i += 2; continue; }
      if (txt.substr(i, marca.length) === marca) {
        if (fimIntra === false && ehPalavra(txt.charAt(i + marca.length))) { i += 1; continue; }
        return i;
      }
      i += 1;
    }
    return -1;
  }

  function analisar(txt, ctx, prof) {
    var nos = [];
    var buf = "";
    var i = 0;
    var anterior = "";                    // caractere lógico anterior (pós-escape)

    function despejar() {
      if (buf) { nos.push(buf); buf = ""; }
    }
    function avisar(msg) {
      if (ctx && ctx.avisos) ctx.avisos.push(msg + (ctx.onde ? " (" + ctx.onde + ")" : ""));
    }

    while (i < txt.length) {
      var c = txt.charAt(i);

      // --- escape ---
      if (c === "\\" && ESCAPAVEIS.indexOf(txt.charAt(i + 1)) !== -1) {
        buf += txt.charAt(i + 1);
        anterior = txt.charAt(i + 1);
        i += 2;
        continue;
      }

      // --- link [texto](url) ---
      if (c === "[") {
        var fimRot = acharFim(txt, i + 1, "]", true);
        if (fimRot !== -1 && txt.charAt(fimRot + 1) === "(") {
          var fimUrl = acharFim(txt, fimRot + 2, ")", true);
          if (fimUrl !== -1) {
            var rotulo = txt.slice(i + 1, fimRot);
            var url = txt.slice(fimRot + 2, fimUrl).trim();
            despejar();
            nos.push(criar("a", {
              key: "a" + i,
              href: url,
              target: "_blank",
              rel: "noopener noreferrer"
            }, prof < PROF_MAX ? analisar(rotulo, ctx, prof + 1) : [rotulo]));
            anterior = ")";
            i = fimUrl + 1;
            continue;
          }
        }
        avisar('link sem fechamento em "' + txt.slice(i, i + 28) + '…"');
        buf += c; anterior = c; i += 1;
        continue;
      }

      // --- pares de ênfase ---
      var tratou = false;
      for (var p = 0; p < PARES.length; p++) {
        var par = PARES[p];
        if (txt.substr(i, par.marca.length) !== par.marca) continue;
        // `_` não abre no meio de palavra
        if (par.intra === false && ehPalavra(anterior)) continue;
        var fim = acharFim(txt, i + par.marca.length, par.marca, par.intra);
        if (fim === -1) {
          avisar('"' + par.marca + '" sem fechamento em "' + txt.slice(i, i + 28) + '…"');
          continue;                        // cai no literal abaixo
        }
        var dentro = txt.slice(i + par.marca.length, fim);
        despejar();
        var props = { key: "m" + i };
        if (par.props) for (var k in par.props) if (par.props.hasOwnProperty(k)) props[k] = par.props[k];
        nos.push(criar(par.tag, props, prof < PROF_MAX ? analisar(dentro, ctx, prof + 1) : [dentro]));
        anterior = par.marca.charAt(0);
        i = fim + par.marca.length;
        tratou = true;
        break;
      }
      if (tratou) continue;

      buf += c;
      anterior = c;
      i += 1;
    }
    despejar();
    return nos;
  }

  // Texto rico -> nó React pronto para render.
  // `onde` entra nas mensagens de aviso (ex.: "hobbie linha 4").
  function rico(txt, onde, avisos) {
    if (txt === null || txt === undefined) return null;
    var s = String(txt);
    if (!s) return null;
    var ctx = { onde: onde || "", avisos: avisos || [] };
    var nos = analisar(s, ctx, 0);
    if (nos.length === 1 && typeof nos[0] === "string") return nos[0];
    return criar(React.Fragment, null, nos);
  }

  // Mesma sintaxe, saída em texto puro (alt, aria-label, title).
  function plano(txt) {
    if (txt === null || txt === undefined) return "";
    return String(txt)
      .replace(/\\([*_=\[\]()\\])/g, "$1")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\*\*([\s\S]*?)\*\*/g, "$1")
      .replace(/==([\s\S]*?)==/g, "$1")
      .replace(/_([\s\S]*?)_/g, "$1");
  }

  global.MD = { rico: rico, plano: plano };
})(window);
