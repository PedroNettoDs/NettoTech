/* ==========================================================
   NETTOTECH — postagens do blog (Blogspot)
   Script CLÁSSICO (sem JSX). Não depende do React nem do XLSX.

   POR QUE JSONP: o feed do Blogspot não envia
   Access-Control-Allow-Origin, então fetch() do navegador é
   bloqueado por CORS. <script> não passa por CORS — é a saída
   que o próprio Blogger oferece (alt=json-in-script).

   POR QUE NÃO BLOQUEIA O RENDER: a planilha é local e rápida;
   o blog é um terceiro. Se o Blogspot estiver lento, a página
   inteira não pode esperar. Este módulo dispara cedo e a seção
   se preenche quando o feed chega.

   A promessa NUNCA rejeita: resolve sempre com
   { posts: [...], erro: null|string }.
   ========================================================== */
(function (global) {
  "use strict";

  var PADRAO = {
    blog: "https://nettotecnologias.blogspot.com/",
    // Feed "default" (com `content`), não "summary". Custa mais —
    // 6 posts ≈ 19 KB gzip contra 5 KB — mas o `summary` do Blogger
    // vem com as palavras coladas na fronteira dos blocos
    // ("...um ChecksumÉ um código..."), porque ele tira as tags sem pôr
    // espaço. Com `content` as tags chegam intactas e o recorte sai
    // limpo. Volume ajustável em config.posts_total.
    total: 6,
    timeout: 8000
  };

  global.POSTS = [];
  global.PostsBlog = { pronto: false, erro: null };

  // ---------------------------------------------------------
  // HTML do resumo -> texto puro.
  // O site nunca usa dangerouslySetInnerHTML (o conteúdo vem de
  // fora), então a única saída é extrair texto. Trocar as tags
  // por ESPAÇO, não por vazio: o feed entrega
  // "<h3>Sobre</h3><p>O que raios…" e sem o espaço isso vira
  // "SobreO que raios…".
  // ---------------------------------------------------------
  var ENTIDADES = {
    "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"',
    "&#39;": "'", "&apos;": "'", "&nbsp;": " "
  };

  function paraTexto(html, limite) {
    var s = String(html || "")
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&#(\d+);/g, function (_, n) {
        var c = parseInt(n, 10);
        return isFinite(c) ? String.fromCharCode(c) : " ";
      })
      .replace(/&[a-z]+;|&#39;/gi, function (e) { return ENTIDADES[e.toLowerCase()] || " "; })
      .replace(/\s+/g, " ")
      .trim();
    if (!limite || s.length <= limite) return s;
    // corta na fronteira de palavra, não no meio dela
    var corte = s.slice(0, limite);
    var espaco = corte.lastIndexOf(" ");
    if (espaco > limite * 0.6) corte = corte.slice(0, espaco);
    return corte.replace(/[\s.,;:—-]+$/, "") + "…";
  }

  // ---------------------------------------------------------
  // Uma entrada do feed -> o que o card precisa.
  // ---------------------------------------------------------
  function normalizar(e) {
    if (!e || !e.title) return null;
    var titulo = paraTexto(e.title.$t || "");
    if (!titulo) return null;

    var url = "";
    var links = e.link || [];
    for (var i = 0; i < links.length; i++) {
      if (links[i].rel === "alternate" && links[i].href) { url = links[i].href; break; }
    }

    // published vem como "2026-08-29T14:35:25.644-07:00" — o sufixo é o
    // fuso do BLOG. Construir um Date e formatar no fuso do visitante
    // atrasa/adianta um dia (medido: 29/08 no Brasil vira 30/08 em Tóquio).
    // A data certa é a que o blog registrou, então fatiamos o prefixo ISO.
    var iso = String((e.published && e.published.$t) || "").slice(0, 10);

    return {
      id: (e.id && e.id.$t) || url || titulo,
      titulo: titulo,
      data: /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : "",
      resumo: paraTexto((e.content && e.content.$t) || (e.summary && e.summary.$t) || "", 200),
      url: url,
      rotulos: (e.category || []).map(function (c) { return c.term; }).filter(Boolean),
      miniatura: (e.media$thumbnail && e.media$thumbnail.url) || ""
    };
  }

  // ---------------------------------------------------------
  // JSONP
  // ---------------------------------------------------------
  var seq = 0;

  function buscar(opcoes) {
    opcoes = opcoes || {};
    var blog = String(opcoes.blog || PADRAO.blog).replace(/\/+$/, "");
    var total = Number(opcoes.total) || PADRAO.total;
    var espera = Number(opcoes.timeout) || PADRAO.timeout;

    return new Promise(function (resolve) {
      var nome = "__posts_cb_" + (++seq) + "_" + Date.now();
      var script = document.createElement("script");
      var timer = null;
      var terminou = false;

      function encerrar(resultado) {
        if (terminou) return;
        terminou = true;
        if (timer) clearTimeout(timer);
        try { delete global[nome]; } catch (e) { global[nome] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
        global.POSTS = resultado.posts;
        global.PostsBlog = { pronto: true, erro: resultado.erro, blog: blog + "/" };
        resolve(resultado);
      }

      global[nome] = function (dados) {
        var entradas = (dados && dados.feed && dados.feed.entry) || [];
        var posts = [];
        for (var i = 0; i < entradas.length; i++) {
          var p = normalizar(entradas[i]);
          if (p) posts.push(p);
        }
        // O feed já vem do mais recente ao mais antigo, mas ordenar aqui
        // custa uma linha e protege de uma mudança de comportamento dele.
        posts.sort(function (a, b) { return (b.data || "").localeCompare(a.data || ""); });
        encerrar({ posts: posts, erro: null });
      };

      // Um <script> que nunca carrega nem sempre dispara onerror — sem
      // este tempo limite a seção ficaria "carregando" para sempre.
      timer = setTimeout(function () {
        encerrar({ posts: [], erro: "o blog não respondeu a tempo" });
      }, espera);

      script.onerror = function () {
        encerrar({ posts: [], erro: "não foi possível alcançar o blog" });
      };
      // Se o script carregar mas não chamar o callback (resposta vazia,
      // página de erro), o timeout acima resolve.
      script.src = blog + "/feeds/posts/default?alt=json-in-script" +
        "&callback=" + nome + "&max-results=" + total;
      script.async = true;
      (document.head || document.documentElement).appendChild(script);
    });
  }

  global.PostsBlog.buscar = buscar;
  global.PostsBlog.paraTexto = paraTexto;   // exposto para teste
  global.PostsBlog.normalizar = normalizar;

  // Encadeado na planilha, não disparado já: assim `blog_url` e
  // `posts_total` da aba `config` VALEM de verdade. Custa pouco — a
  // planilha (~33 KB, mesma origem) resolve muito antes de o Babel
  // terminar de baixar e compilar seus 639 KB, então a busca começa
  // bem antes da primeira pintura de qualquer jeito.
  global.__postsPromise = Promise.resolve(global.__conteudoPromise)
    .catch(function () { /* falha da planilha não impede buscar o blog */ })
    .then(function () {
      var c = global.CONFIG || {};
      return buscar({ blog: c.blog_url, total: c.posts_total });
    });
})(window);
