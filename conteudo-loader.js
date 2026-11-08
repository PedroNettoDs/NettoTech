/* ==========================================================
   NETTOTECH — carrega o conteúdo do site a partir de conteudo.xlsx
   Script CLÁSSICO (sem JSX). Precisa de XLSX (vendor) e MD.

   INVARIANTE CENTRAL: este arquivo SEMPRE define todos os globais
   de conteúdo, mesmo em falha total — array vazio, nunca ausente.
   Um identificador livre nunca atribuído lança ReferenceError e
   derruba a página; um array vazio apenas não renderiza nada.
   Os erros viajam num canal irmão (window.Conteudo.erros), jamais
   no lugar do dado. É isso que dispensa manter uma cópia de
   fallback do conteúdo em código.
   ========================================================== */
(function (global) {
  "use strict";

  // --- valores padrão: a forma que o resto do site espera encontrar ---
  var PADROES = {
    HOBBIES: [], PROJECTS: [], CERTS: [], CONTACTS: [],
    SOBRE: [], RESUMO: [], SECTIONS: [],
    SECOES: {}, CONFIG: {},
    BUILD_DATE: "", CV_URL: "",
    CATS: [], LEVELS: {}, SKILL_NODES: [], SKILL_EDGES: [],
    EXPERIENCES: [], EDUCACAO: []
  };

  var Conteudo = {
    pronto: false,
    fatal: null,
    erros: {},          // { aba: [mensagens] }
    avisos: [],
    contagens: {}
  };
  global.Conteudo = Conteudo;

  // Aplica os padrões já, para que nada fique indefinido se algo
  // explodir no meio do caminho.
  function aplicarPadroes() {
    for (var k in PADROES) if (PADROES.hasOwnProperty(k)) global[k] = PADROES[k].slice ? PADROES[k].slice() : PADROES[k];
  }
  aplicarPadroes();

  // ---------------------------------------------------------
  // Utilidades de célula
  // ---------------------------------------------------------
  function semAcento(s) {
    // ̀-ͯ = diacríticos combinantes (escapes explícitos de propósito:
    // o intervalo escrito com os caracteres literais é ilegível e fácil de corromper)
    return String(s).normalize ? String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s);
  }
  function chaveCol(s) {
    return semAcento(String(s || "")).trim().toLowerCase().replace(/\s+/g, "_");
  }
  function txt(v) {
    if (v === null || v === undefined) return "";
    return String(v).replace(/\u00a0/g, " ").trim();
  }
  function lista(v) {
    return txt(v).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function linhas(v) {
    return txt(v).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function bool(v) {
    if (v === true) return true;
    if (v === false || v === null || v === undefined) return false;
    return /^(sim|s|x|1|true|verdadeiro)$/i.test(txt(v));
  }


  // ---------------------------------------------------------
  // Datas
  // ---------------------------------------------------------
  // Meses fixos de propósito: toLocaleDateString("pt-BR",{month:"short"})
  // devolve "nov." COM PONTO (e "nov. de 2025" com ano), varia entre
  // engines, e não é o "nov 2025" que a página mostra hoje.
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

  // Sempre getters LOCAIS. Com cellDates o SheetJS monta o Date com
  // semântica de hora local (01/11 vira 2025-10-31T21:00Z em -03), então
  // ler por toISOString() ATRASA UM DIA para quem está a leste de UTC —
  // bug invisível no Brasil e visível para um recrutador em Tóquio.
  function partesData(v, d1904) {
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return null;
      return { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() };
    }
    if (typeof v === "number" && isFinite(v)) {
      try {
        var p = XLSX.SSF.parse_date_code(v, { date1904: !!d1904 });
        return p ? { y: p.y, m: p.m, d: p.d } : null;
      } catch (e) { return null; }
    }
    var s = txt(v), m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return { y: +m[1], m: +m[2], d: +m[3] };
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) return { y: +m[3], m: +m[2], d: +m[1] };
    if ((m = /^(\d{4})-(\d{1,2})$/.exec(s))) return { y: +m[1], m: +m[2], d: 1 };
    return null;
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function paraISO(p) { return p ? p.y + "-" + pad2(p.m) + "-" + pad2(p.d) : ""; }

  // Rótulo do link de projeto, derivado da URL — reproduz exatamente
  // os rótulos que hoje estão escritos à mão nos 8 projetos.
  function rotuloLink(u) {
    if (/github\.com/i.test(u)) return "github";
    if (/youtu\.be|youtube\.com/i.test(u)) return "demo (youtube)";
    try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; }
  }
  function ehUrl(u) { return /^https?:\/\//i.test(u); }

  // ---------------------------------------------------------
  // Leitura de uma aba -> array de objetos com chaves normalizadas
  // e `_linha` = número da linha na planilha (cabeçalho é a 1).
  // ---------------------------------------------------------
  function lerAba(wb, nome) {
    var real = null;
    for (var i = 0; i < wb.SheetNames.length; i++) {
      if (chaveCol(wb.SheetNames[i]) === chaveCol(nome)) { real = wb.SheetNames[i]; break; }
    }
    if (real === null) return null;
    var bruto = XLSX.utils.sheet_to_json(wb.Sheets[real], { header: 1, raw: true, blankrows: false, defval: null });
    if (!bruto.length) return [];
    var cab = (bruto[0] || []).map(chaveCol);
    var saida = [];
    for (var r = 1; r < bruto.length; r++) {
      var linha = bruto[r] || [];
      var vazia = true;
      var obj = { _linha: r + 1 };
      for (var c = 0; c < cab.length; c++) {
        if (!cab[c]) continue;
        var v = linha[c];
        obj[cab[c]] = v === undefined ? null : v;
        if (v !== null && v !== undefined && String(v).trim() !== "") vazia = false;
      }
      if (!vazia) saida.push(obj);
    }
    return saida;
  }

  // ---------------------------------------------------------
  // Esquema declarativo. Uma entrada por aba.
  //   aba        nome da aba na planilha
  //   global     identificador global que o site lê
  //   ordenavel  respeita a coluna opcional `ordem`
  //   chave      campo do resultado que precisa ser único (React key)
  //   mapear     (linha, ctx) -> objeto | null (null descarta a linha)
  // ---------------------------------------------------------
  var ESQUEMA = [
    {
      aba: "hobbie",
      global: "HOBBIES",
      ordenavel: true,
      chave: "dir",
      mapear: function (l, ctx) {
        var titulo = txt(l.titulo);
        if (!titulo) return ctx.erro("titulo vazio");
        return {
          dir: titulo,
          txt: MD.rico(txt(l.descricao), ctx.onde, Conteudo.avisos)
        };
      }
    },
    {
      aba: "projeto",
      global: "PROJECTS",
      ordenavel: true,
      chave: "id",
      mapear: function (l, ctx) {
        var id = txt(l.id), nome = txt(l.titulo);
        if (!id) return ctx.erro("id vazio (é a chave da lista)");
        if (!nome) return ctx.erro("titulo vazio");
        var links = [];
        var link = txt(l.link), video = txt(l.video);
        if (link && !ehUrl(link)) ctx.erro('link "' + link + '" deveria começar com http');
        else if (link) links.push({ l: rotuloLink(link), u: link });
        if (video && !ehUrl(video)) ctx.erro('video "' + video + '" deveria começar com http');
        else if (video) links.push({ l: rotuloLink(video), u: video });
        return {
          id: id, name: nome, tag: txt(l.categoria), desc: txt(l.descricao),
          stack: lista(l.tags), links: links
        };
      }
    },
    {
      aba: "certificado",
      global: "CERTS",
      chave: "url",
      mapear: function (l, ctx) {
        var url = txt(l.url);
        if (!ehUrl(url)) return ctx.erro('url inválida: "' + url + '"');
        var p = partesData(l.data, ctx.d1904);
        if (!p) return ctx.erro('data inválida: "' + txt(l.data) + '" (use uma célula de data, ou AAAA-MM-DD)');
        return {
          kind: txt(l.tipo), title: txt(l.titulo), issuer: txt(l.emissor),
          date: paraISO(p),                   // fmtDate no componente segue intacto
          img: txt(l.imagem), url: url
        };
      }
    },
    {
      aba: "contato",
      global: "CONTACTS",
      ordenavel: true,
      chave: "u",
      mapear: function (l, ctx) {
        var u = txt(l.url);
        if (!ehUrl(u)) return ctx.erro('url inválida: "' + u + '"');
        return { g: txt(l.glifo), label: txt(l.rotulo), d: txt(l.descricao), u: u };
      }
    },
    {
      aba: "perfil",
      global: "PERFIL",
      ordenavel: true,
      mapear: function (l, ctx) {
        var aba = chaveCol(l.aba);
        if (aba !== "sobre" && aba !== "resumo") return ctx.erro('aba deve ser "sobre" ou "resumo", veio "' + txt(l.aba) + '"');
        var texto = txt(l.texto);
        if (!texto) return ctx.erro("texto vazio");
        return { aba: aba, no: MD.rico(texto, ctx.onde, Conteudo.avisos), estilo: chaveCol(l.estilo) };
      },
      posProcessar: function (itens, erros) {
        var sobre = [], resumo = [];
        for (var i = 0; i < itens.length; i++) {
          (itens[i].aba === "sobre" ? sobre : resumo).push(itens[i]);
        }
        if (!sobre.length) erros.push('a aba "perfil" não tem nenhuma linha com aba=sobre');
        if (!resumo.length) erros.push('a aba "perfil" não tem nenhuma linha com aba=resumo');
        global.SOBRE = sobre;
        global.RESUMO = resumo;
      }
    },
    {
      aba: "secao",
      global: "SECOES_LISTA",
      ordenavel: true,
      chave: "id",
      mapear: function (l, ctx) {
        var id = txt(l.id);
        if (!id) return ctx.erro("id vazio");
        return { id: id, label: txt(l.rotulo) || id, titulo: txt(l.titulo) || id, nota: txt(l.nota) };
      },
      posProcessar: function (itens) {
        // SECTIONS alimenta a nav e o scrollspy; SECOES é consulta por id
        global.SECTIONS = itens.map(function (s) { return { id: s.id, label: s.label }; });
        var mapa = {};
        for (var i = 0; i < itens.length; i++) mapa[itens[i].id] = itens[i];
        global.SECOES = mapa;
      }
    },
    {
      aba: "config",
      global: "CONFIG_LISTA",
      chave: "chave",
      mapear: function (l, ctx) {
        var k = chaveCol(l.chave);
        if (!k) return ctx.erro("chave vazia");
        return { chave: k, valor: l.valor };
      },
      posProcessar: function (itens, erros) {
        var c = {};
        for (var i = 0; i < itens.length; i++) c[itens[i].chave] = itens[i].valor;
        global.CONFIG = c;
        global.BUILD_DATE = txt(c.build_date);
        global.CV_URL = txt(c.cv_url);
        var obrigatorias = ["build_date", "cv_url"];
        for (var j = 0; j < obrigatorias.length; j++) {
          if (!txt(c[obrigatorias[j]])) erros.push('falta a chave obrigatória "' + obrigatorias[j] + '"');
        }
      }
    },
    {
      // Antes de "competencia": a validação de categoria depende disto.
      aba: "categoria",
      global: "CATS",
      ordenavel: true,
      chave: "id",
      mapear: function (l, ctx) {
        var id = txt(l.id);
        if (!id) return ctx.erro("id vazio");
        // um id com espaço ou acento geraria --cat-foo bar, que falha calado
        if (!/^[a-z0-9-]+$/.test(id)) return ctx.erro('id "' + id + '" só pode ter minúsculas, números e hífen (vira o nome de uma variável CSS)');
        return { id: id, label: txt(l.rotulo) || id, corEscura: txt(l.cor_escura), corClara: txt(l.cor_clara) };
      },
      posProcessar: function (itens, erros) {
        // Cor preenchida sobrescreve o CSS; vazia usa o que já existe lá.
        var regrasEscuro = [], regrasClaro = [];
        for (var i = 0; i < itens.length; i++) {
          var c = itens[i];
          if (c.corEscura) regrasEscuro.push("--cat-" + c.id + ":" + c.corEscura);
          if (c.corClara) regrasClaro.push("--cat-" + c.id + ":" + c.corClara);
        }
        if (regrasEscuro.length || regrasClaro.length) {
          var st = document.createElement("style");
          st.textContent =
            (regrasEscuro.length ? ":root{" + regrasEscuro.join(";") + "}" : "") +
            (regrasClaro.length ? ':root[data-theme="light"]{' + regrasClaro.join(";") + "}" : "");
          document.head.appendChild(st);
        }
        // Sem cor na planilha E sem variável no CSS = nó invisível.
        var raiz = getComputedStyle(document.documentElement);
        for (var j = 0; j < itens.length; j++) {
          if (itens[j].corEscura) continue;
          if (!txt(raiz.getPropertyValue("--cat-" + itens[j].id))) {
            erros.push('a categoria "' + itens[j].id + '" não tem cor: preencha cor_escura/cor_clara, ou crie --cat-' + itens[j].id + ' no terminal.css');
          }
        }
      }
    },
    {
      aba: "nivel",
      global: "NIVEIS_LISTA",
      ordenavel: true,
      chave: "id",
      mapear: function (l, ctx) {
        var id = chaveCol(l.id);
        if (!id) return ctx.erro("id vazio");
        var r = Number(l.raio);
        if (!isFinite(r) || r <= 0) return ctx.erro('raio inválido: "' + txt(l.raio) + '" (precisa ser um número maior que zero)');
        return { id: id, label: txt(l.rotulo) || id, r: r, desc: txt(l.descricao), rotuloVisivel: bool(l.mostrar_rotulo) };
      },
      posProcessar: function (itens) {
        var m = {};
        for (var i = 0; i < itens.length; i++) m[itens[i].id] = itens[i];
        global.LEVELS = m;
      }
    },
    {
      aba: "competencia",
      global: "SKILL_NODES",
      chave: "id",
      mapear: function (l, ctx) {
        var id = txt(l.id);
        if (!id) return ctx.erro("id vazio");
        var cat = chaveCol(l.categoria), nivel = chaveCol(l.tag);
        var cats = (global.CATS || []).map(function (c) { return c.id; });
        var niveis = Object.keys(global.LEVELS || {});
        if (cats.indexOf(cat) === -1) return ctx.erro('categoria "' + txt(l.categoria) + '" não existe (válidas: ' + cats.join(", ") + ")");
        // LEVELS[n.level] é acessado sem guarda em 5 pontos do grafo:
        // um nível desconhecido LANÇA durante o render.
        if (niveis.indexOf(nivel) === -1) return ctx.erro('tag/nível "' + txt(l.tag) + '" não existe (válidos: ' + niveis.join(", ") + ")");
        return {
          id: id, label: txt(l.habilidade) || id, cat: cat, level: nivel,
          ctx: txt(l.descricao), conecta: lista(l.conecta_com),
          // `pai` (opcional): a competência fica presa a outra em vez de ao
          // hub da categoria — ex.: Ubuntu e Kubuntu presos ao Linux (kernel).
          pai: txt(l.pai) || null
        };
      },
      posProcessar: function (itens, erros) {
        var existe = {};
        for (var i = 0; i < itens.length; i++) existe[itens[i].id] = true;
        var arestas = [], vistas = {};
        for (var j = 0; j < itens.length; j++) {
          var n = itens[j];
          for (var k = 0; k < n.conecta.length; k++) {
            var alvo = n.conecta[k];
            if (alvo === n.id) { erros.push("competencia · linha " + n._linha + ' — "' + n.id + '" conecta com ela mesma'); continue; }
            // Uma competência descartada derruba suas arestas: sem isto
            // l.s.cat vira undefined e o desenho do grafo quebra.
            if (!existe[alvo]) { erros.push("competencia · linha " + n._linha + ' — conecta_com aponta para "' + alvo + '", que não existe'); continue; }
            var chave = [n.id, alvo].sort().join("|");
            if (vistas[chave]) continue;          // A<->B declarado dos dois lados
            vistas[chave] = true;
            arestas.push([n.id, alvo]);
          }
          delete n.conecta;
        }
        // pai: tem que existir, não pode ser ela mesma nem formar ciclo
        // (A pai de B pai de A deixaria o grupo solto, sem hub nenhum).
        var porId = {};
        for (var a = 0; a < itens.length; a++) porId[itens[a].id] = itens[a];
        for (var b = 0; b < itens.length; b++) {
          var m = itens[b];
          if (!m.pai) continue;
          if (m.pai === m.id) { erros.push("competencia · linha " + m._linha + ' — "' + m.id + '" é pai dela mesma'); m.pai = null; continue; }
          if (!existe[m.pai]) { erros.push("competencia · linha " + m._linha + ' — pai "' + m.pai + '" não existe'); m.pai = null; continue; }
          var passo = porId[m.pai], voltas = 0;
          while (passo && passo.pai && voltas++ < itens.length) {
            if (passo.pai === m.id) break;
            passo = porId[passo.pai];
          }
          if (passo && passo.pai === m.id) { erros.push("competencia · linha " + m._linha + ' — pai "' + m.pai + '" forma um ciclo'); m.pai = null; }
        }
        global.SKILL_EDGES = arestas;
        Conteudo.contagens.arestas = arestas.length;
      }
    },
    {
      aba: "experiencia",
      global: "EXPERIENCES",
      chave: "id",
      mapear: function (l, ctx) {
        var id = txt(l.id);
        if (!id) return ctx.erro("id vazio (é a chave da lista)");
        var ini = partesData(l.inicio, ctx.d1904);
        if (!ini) return ctx.erro('inicio inválido: "' + txt(l.inicio) + '" (use uma célula de data)');
        var fim = partesData(l.fim, ctx.d1904);
        if (txt(l.fim) && !fim) return ctx.erro('fim inválido: "' + txt(l.fim) + '" (deixe vazio para "atual")');
        if (fim && (fim.y < ini.y || (fim.y === ini.y && fim.m < ini.m))) {
          return ctx.erro("fim é anterior ao inicio");
        }
        var bullets = linhas(l.descricao);
        if (!bullets.length) return ctx.erro("descricao vazia (uma atividade por linha, Ctrl+Enter na célula)");
        return {
          id: id, role: txt(l.titulo), co: txt(l.empresa), type: txt(l.tipo),
          when: MESES[ini.m - 1] + " " + ini.y + " — " + (fim ? MESES[fim.m - 1] + " " + fim.y : "atual"),
          loc: txt(l.local),
          past: !!fim,                       // derivado: sem coluna para dessincronizar
          extra: bool(l.extra),
          bullets: bullets,
          tag: txt(l.sigla), logo: txt(l.logo), shot: txt(l.foto)
        };
      }
    },
    {
      aba: "educacao",
      global: "EDUCACAO_LINHAS",
      ordenavel: true,
      mapear: function (l, ctx) {
        var painel = chaveCol(l.painel);
        if (!painel) return ctx.erro("painel vazio (agrupa as entradas em blocos)");
        return {
          painel: painel,
          painelTitulo: txt(l.painel_titulo),
          painelStatus: txt(l.painel_status),
          tag: txt(l.sigla), titulo: txt(l.titulo), subtitulo: txt(l.subtitulo),
          quando: txt(l.quando),
          texto: txt(l.texto) ? MD.rico(txt(l.texto), ctx.onde, Conteudo.avisos) : null,
          itens: linhas(l.itens).map(function (t) { return MD.rico(t, ctx.onde, Conteudo.avisos); })
        };
      },
      posProcessar: function (itens) {
        // agrupa as linhas em painéis, preservando a ordem de aparição
        var ordem = [], mapa = {};
        for (var i = 0; i < itens.length; i++) {
          var l = itens[i];
          if (!mapa[l.painel]) {
            mapa[l.painel] = { id: l.painel, titulo: l.painelTitulo || l.painel, status: l.painelStatus, entradas: [] };
            ordem.push(mapa[l.painel]);
          }
          if (l.painelTitulo) mapa[l.painel].titulo = l.painelTitulo;
          if (l.painelStatus) mapa[l.painel].status = l.painelStatus;
          mapa[l.painel].entradas.push(l);
        }
        global.EDUCACAO = ordem;
      }
    }
  ];

  // ---------------------------------------------------------
  function processar(wb) {
    // epoch 1904 existe em workbooks feitos em Mac antigo
    for (var e = 0; e < ESQUEMA.length; e++) {
      var def = ESQUEMA[e];
      var erros = Conteudo.erros[def.aba] = [];
      var linhasAba = lerAba(wb, def.aba);

      if (linhasAba === null) {
        erros.push('a aba "' + def.aba + '" não existe na planilha');
        continue;
      }
      if (!linhasAba.length) {
        erros.push('a aba "' + def.aba + '" está vazia');
        continue;
      }

      var itens = [];
      var vistos = {};
      for (var i = 0; i < linhasAba.length; i++) {
        var l = linhasAba[i];
        var onde = def.aba + " · linha " + l._linha;
        var falhou = false;
        var ctx = {
          onde: onde,
          d1904: !!(wb.Workbook && wb.Workbook.WBProps && wb.Workbook.WBProps.date1904),
          erro: function (msg) { erros.push(onde + " — " + msg); falhou = true; return null; }
        };
        var item;
        try {
          item = def.mapear(l, ctx);
        } catch (ex) {
          erros.push(onde + " — erro inesperado: " + (ex && ex.message ? ex.message : ex));
          continue;
        }
        if (!item || falhou) continue;

        if (def.chave) {
          var k = String(item[def.chave]);
          if (vistos[k]) { erros.push(onde + ' — "' + k + '" repetido (já usado na linha ' + vistos[k] + ")"); continue; }
          vistos[k] = l._linha;
        }
        item._linha = l._linha;
        if (def.ordenavel) item._ordem = (l.ordem === null || l.ordem === undefined || l.ordem === "") ? null : Number(l.ordem);
        itens.push(item);
      }

      // sort é estável desde ES2019: linhas sem `ordem` mantêm a ordem da planilha
      if (def.ordenavel && itens.some(function (x) { return x._ordem !== null && !isNaN(x._ordem); })) {
        itens.sort(function (a, b) {
          var x = (a._ordem === null || isNaN(a._ordem)) ? Infinity : a._ordem;
          var y = (b._ordem === null || isNaN(b._ordem)) ? Infinity : b._ordem;
          return x - y;
        });
      }

      global[def.global] = itens;
      Conteudo.contagens[def.aba] = itens.length;
      if (def.posProcessar) def.posProcessar(itens, erros);
    }
  }

  function falharTudo(msg) {
    Conteudo.fatal = msg;
    for (var e = 0; e < ESQUEMA.length; e++) {
      Conteudo.erros[ESQUEMA[e].aba] = [msg];
    }
  }

  // ---------------------------------------------------------
  global.__conteudoPromise = Promise.resolve(global.__conteudoBruto)
    .then(function (buf) {
      if (!buf || buf.__erro) throw new Error("não foi possível baixar conteudo.xlsx: " + ((buf && buf.__erro) || "sem resposta"));
      if (typeof XLSX === "undefined") throw new Error("a biblioteca de planilha (vendor/xlsx.mini.min.js) não carregou");
      if (typeof MD === "undefined") throw new Error("conteudo-md.js não carregou");
      // Um .xlsx é um ZIP e SEMPRE começa com "PK\x03\x04". Sem esta
      // checagem, bytes inválidos não dão erro nenhum: o SheetJS os
      // interpreta como CSV e devolve uma aba "Sheet1" com o lixo
      // dentro — e o autor receberia "a aba hobbie não existe",
      // procurando o problema no lugar errado.
      var bytes = new Uint8Array(buf);
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
        throw new Error("conteudo.xlsx não parece uma planilha .xlsx (o arquivo está corrompido ou foi salvo noutro formato)");
      }
      var wb;
      try {
        wb = XLSX.read(bytes, { type: "array", cellDates: true });
      } catch (ex) {
        throw new Error("conteudo.xlsx não pôde ser lido (arquivo corrompido?): " + (ex && ex.message ? ex.message : ex));
      }
      if (!wb || !wb.SheetNames || !wb.SheetNames.length) {
        throw new Error("conteudo.xlsx não tem nenhuma aba");
      }
      processar(wb);
      Conteudo.pronto = true;
    })
    .catch(function (ex) {
      falharTudo(ex && ex.message ? ex.message : String(ex));
      Conteudo.pronto = true;   // "pronto" = terminou de tentar; o site renderiza mesmo assim
    });
})(window);
