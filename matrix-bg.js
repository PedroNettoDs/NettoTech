/* ==========================================================
   NETTOTECH — chuva de caracteres nas margens
   Script CLÁSSICO (sem JSX). Não depende do React.

   Só nas MARGENS, nunca atrás do texto: a faixa central com a
   largura do conteúdo (`--maxw`) fica limpa. Foi o que a
   primeira versão errava — a chuva passava por trás dos
   parágrafos e atrapalhava a leitura.

   Nas margens caem colunas de `█` e `░`, e de tempos em tempos
   o nome NETTO desce por um dos lados, alternando.

   DECISÕES QUE IMPORTAM
   - É FUNDO de um portfólio que recrutador vai ler: opacidade
     baixa e zona central intocada.
   - `prefers-reduced-motion` desliga por completo — não é
     "anima devagar", é não anima. O canvas nem entra no DOM.
   - Pausa quando a aba não está visível.
   - ~20 fps de propósito. Chuva de matriz é chunky; 60 fps não
     acrescenta nada e triplica o custo.
   - Cores lidas do CSS a cada quadro: o tema claro acompanha.
   - Margem estreita demais (notebook, tablet) => sem o nome, ou
     sem nada. Degradar é melhor que espremer até ficar ilegível.
   ========================================================== */
(function (global) {
  "use strict";

  // A arte, como veio. Espaço = célula vazia.
  var ARTE = [
    "█   █ █████ █████ █████  ███    ",
    "██  █░█░░░░░ ░█░░░ ░█░░░█ ░░█   ",
    "█░█ █░████░░░ █░░░░ █░░░█░ ░█░  ",
    "█░░██░█░░░░   █░░   █░░ █░░ █░░ ",
    "█░░ █░█████░  █░░   █░░  ███ ░░ ",
    " ░░  ░░░░░░░   ░░    ░░   ░░░ ░ ",
    "  ░   ░ ░░░░░   ░     ░    ░░░  "
  ];

  var GLIFOS = "█░";               // o alfabeto da chuva é o da própria arte
  var FONTE = 13;
  var LARG = 10;                   // avanço horizontal de uma célula
  var ALT = 15;                    // avanço vertical
  var FPS = 20;
  var INTERVALO_ARTE = 13000;      // de quanto em quanto o nome desce
  var QUEDA_ARTE = 9000;           // quanto leva para atravessar a tela
  var LARG_ARTE = 9;               // célula do nome, mais estreita que a da chuva
  var ALT_ARTE = 13;
  var FONTE_ARTE = 11;

  // Opacidades baixas de propósito: é fundo, não conteúdo.
  var OP_VEU = 0.17;               // véu de rastro (controla o tamanho da cauda)
  var OP_CHUVA = 0.16;
  var OP_CABECA = 0.24;
  var OP_ARTE = 0.15;

  var reduzido = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var cv, ctx, colunas = [], faixas = [], alturaCel, dpr = 1;
  var rodando = false, ultimo = 0, raf = 0, quadros = 0;
  var arteEm = 0, proximaArte = 0, ladoArte = 0, cabeNome = false;

  function cor(nome, alfa) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
    if (!v) return "rgba(120,120,120," + alfa + ")";
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
    if (!m) return v;
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return "rgba(" + parseInt(h.slice(0, 2), 16) + "," + parseInt(h.slice(2, 4), 16) +
      "," + parseInt(h.slice(4, 6), 16) + "," + alfa + ")";
  }

  function dimensionar() {
    dpr = global.devicePixelRatio || 1;
    var w = global.innerWidth, h = global.innerHeight;
    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
    cv.style.width = w + "px";
    cv.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textBaseline = "top";
    alturaCel = Math.max(1, Math.ceil(h / ALT));

    // A zona proibida é exatamente a largura do conteúdo (--maxw no CSS),
    // então a chuva nunca passa por trás de um parágrafo.
    var maxw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--maxw")) || 1140;
    var margem = Math.max(0, (w - Math.min(maxw, w)) / 2);

    faixas = [];
    colunas = [];
    if (margem >= LARG * 2) {                     // menos que isso não vale desenhar
      faixas = [{ x0: 0, x1: margem }, { x0: w - margem, x1: w }];
      for (var f = 0; f < faixas.length; f++) {
        for (var x = faixas[f].x0; x <= faixas[f].x1 - LARG; x += LARG) {
          colunas.push({
            px: x,
            y: Math.floor(Math.random() * alturaCel) - alturaCel,
            vel: 0.30 + Math.random() * 0.45,
            g: Math.floor(Math.random() * GLIFOS.length)
          });
        }
      }
    }

    // O nome só desce se couber na margem sem ser espremido.
    cabeNome = margem >= ARTE[0].length * LARG_ARTE + 12;
  }

  function desenhar(agora) {
    if (!faixas.length) return;

    // Véu de rastro só sobre as margens — não há por que repintar a
    // faixa central, que fica sempre limpa.
    ctx.fillStyle = cor("--bg", OP_VEU);
    for (var f = 0; f < faixas.length; f++) {
      ctx.fillRect(faixas[f].x0, 0, faixas[f].x1 - faixas[f].x0, cv.clientHeight);
    }

    ctx.font = FONTE + 'px "IBM Plex Mono", ui-monospace, monospace';
    var corChuva = cor("--ink-faint", OP_CHUVA);
    var corCabeca = cor("--acc-2", OP_CABECA);

    for (var i = 0; i < colunas.length; i++) {
      var c = colunas[i];
      c.y += c.vel;
      if (c.y - 16 > alturaCel) {
        c.y = -Math.floor(Math.random() * 24);
        c.vel = 0.30 + Math.random() * 0.45;
      }
      var cabeca = Math.floor(c.y);
      if (cabeca < 0) continue;
      ctx.fillStyle = corCabeca;
      ctx.fillText(GLIFOS[(c.g + cabeca) % GLIFOS.length], c.px, cabeca * ALT);
      if (cabeca > 0) {
        ctx.fillStyle = corChuva;
        ctx.fillText(GLIFOS[(c.g + cabeca + 1) % GLIFOS.length], c.px, (cabeca - 1) * ALT);
      }
    }

    // --- o nome descendo por UM dos lados, alternando ---
    if (agora >= proximaArte && !arteEm && cabeNome) {
      arteEm = agora;
      ladoArte = 1 - ladoArte;
    }
    if (arteEm) {
      var t = agora - arteEm;
      if (t > QUEDA_ARTE) {
        arteEm = 0;
        proximaArte = agora + INTERVALO_ARTE;
      } else {
        var altBloco = ARTE.length * ALT_ARTE;
        var altura = cv.clientHeight;
        var topo = -altBloco + (t / QUEDA_ARTE) * (altura + altBloco * 2);
        var faixa = faixas[ladoArte];
        var esq = faixa.x0 + Math.max(0, (faixa.x1 - faixa.x0 - ARTE[0].length * LARG_ARTE) / 2);

        // esmaece nas duas pontas, em degraus (nada de rampa contínua)
        var fr = t / QUEDA_ARTE, borda = 0.18;
        var fase = fr < borda ? fr / borda : (fr > 1 - borda ? (1 - fr) / borda : 1);
        var passo = Math.max(0, Math.min(1, Math.round(fase * 4) / 4));
        if (passo > 0) {
          ctx.font = FONTE_ARTE + 'px "IBM Plex Mono", ui-monospace, monospace';
          ctx.fillStyle = cor("--acc-2", OP_ARTE * passo);
          for (var l = 0; l < ARTE.length; l++) {
            var linha = ARTE[l], y = topo + l * ALT_ARTE;
            if (y < -ALT_ARTE || y > altura) continue;
            for (var k = 0; k < linha.length; k++) {
              if (linha[k] === " ") continue;
              ctx.fillText(linha[k], esq + k * LARG_ARTE, y);
            }
          }
        }
      }
    }
  }

  function laco(agora) {
    raf = global.requestAnimationFrame(laco);
    if (!rodando) return;
    if (document.hidden) return;                 // aba em segundo plano: não gasta
    if (agora - ultimo < 1000 / FPS) return;
    ultimo = agora;
    quadros++;
    desenhar(agora);
  }

  function iniciar() {
    if (reduzido || cv) return;
    cv = document.createElement("canvas");
    cv.id = "chuva";
    cv.setAttribute("aria-hidden", "true");
    ctx = cv.getContext("2d");
    if (!ctx) { cv = null; return; }             // ambiente sem canvas 2D
    document.body.insertBefore(cv, document.body.firstChild);
    dimensionar();
    proximaArte = performance.now() + 1500;
    rodando = true;
    raf = global.requestAnimationFrame(laco);

    var t = null;
    global.addEventListener("resize", function () {
      clearTimeout(t);
      t = setTimeout(function () { dimensionar(); arteEm = 0; }, 200);
    });
  }

  function parar() {
    rodando = false;
    if (raf) global.cancelAnimationFrame(raf);
    if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
    cv = null; ctx = null;
  }

  global.MatrixBg = {
    iniciar: iniciar, parar: parar, arte: ARTE,
    // superfície mínima de inspeção: deixa o teste afirmar comportamento
    // em vez de tentar adivinhar por amostragem de pixel
    quadros: function () { return quadros; },
    arteVisivel: function () { return arteEm > 0; },
    colunas: function () { return colunas.length; },
    faixas: function () { return faixas.map(function (f) { return { x0: Math.round(f.x0), x1: Math.round(f.x1) }; }); },
    cabeNome: function () { return cabeNome; }
  };

  // Encadeado na planilha, para `config.fundo_animado` poder desligar
  // sem mexer em código. Se a planilha falhar, o padrão é LIGADO.
  Promise.resolve(global.__conteudoPromise)
    .catch(function () {})
    .then(function () {
      var c = global.CONFIG || {};
      var v = String(c.fundo_animado === undefined ? "sim" : c.fundo_animado).trim().toLowerCase();
      if (/^(nao|não|n|0|false|off)$/.test(v)) return;
      iniciar();
    });
})(window);
