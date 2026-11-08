/* global React, SecHead, useTheme, AvisoConteudo, CONFIG, CATS, LEVELS, SKILL_NODES, SKILL_EDGES */
const { useState, useEffect, useRef, useMemo, useCallback } = React;

// =========================================================
// COMPETÊNCIAS — grafo de conhecimento
//
// Por que simulação escrita à mão em vez de d3-force:
// são ~53 nós, então a repulsão O(n²) custa ~1.4k pares por
// tick — irrelevante. Trazer d3 só por isso seria mais um
// script de CDN e menos controle sobre o traço de 1px.
//
// Canvas em vez de SVG: com hover redesenhando a cada frame,
// 53 nós + 115 arestas em canvas é uma chamada de draw; em SVG
// seriam ~170 nós de DOM sendo re-estilizados. A camada
// acessível não depende do canvas (ver GraphA11yList).
// =========================================================

// LEVELS vem de conteudo.xlsx. A validação já barra nível inválido,
// mas estes 5 acessos eram crus e LANÇAVAM durante o render — uma cinta
// de 2 linhas impede que um refactor futuro do loader apague a seção.
const NIVEL_PADRAO = { label: "—", r: 5, desc: "", rotuloVisivel: false };
const nivelDe = (n) => (typeof LEVELS !== "undefined" && LEVELS[n && n.level]) || NIVEL_PADRAO;

const REDUCED = () =>
  typeof window !== "undefined" && window.matchMedia
  && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------
// Constantes da simulação. Ajustadas para o grafo ficar
// espalhado o suficiente para ler rótulo, e agrupado o
// suficiente para a categoria virar cluster visível.
// ---------------------------------------------------------
const SIM = {
  repulsion: 3000,      // afastamento geral (queda quadrática)
  linkRelation: 62,     // aresta dentro da mesma categoria: curta
  linkCross: 150,       // aresta-ponte entre categorias: longa e fraca,
  linkHub: 38,          // é ela que separa um cluster do outro
  linkPai: 44,          // filho preso ao pai (distro -> kernel): curta e firme
  strengthRelation: 0.05,
  strengthCross: 0.018,
  strengthHub: 0.14,    // hub segura firme => categoria vira bloco
  gravity: 0.0022,      // só impede deriva; NÃO pode competir com a repulsão
  velocityDecay: 0.55,
  alphaDecay: 0.0228,   // ~300 ticks até esfriar (mesma curva do d3)
  alphaMin: 0.001,
  settleTicks: 320      // pré-estabilização (reduced-motion / 1ª pintura)
};

// Monta nós/arestas de trabalho a partir dos dados, acrescentando
// um hub por categoria. O hub não é dado de currículo — é andaime
// de layout — por isso é criado aqui e não em term-skills-data.js.
const buildGraph = () => {
  const nodes = SKILL_NODES.map(n => ({
    ...n, hub: false, r: nivelDe(n).r,
    x: 0, y: 0, vx: 0, vy: 0, fx: null, fy: null, vis: 1
  }));
  const byCat = {};
  CATS.forEach(c => {
    const hub = {
      id: `hub:${c.id}`, label: c.label, cat: c.id, hub: true,
      level: null, r: 11, ctx: null,
      x: 0, y: 0, vx: 0, vy: 0, fx: null, fy: null, vis: 1
    };
    byCat[c.id] = hub;
    nodes.push(hub);
  });

  // Quem tem `pai` se prende a ele em vez do hub: Ubuntu e Kubuntu
  // orbitam o Linux, e o Linux orbita "Sistemas Operacionais".
  const paiDe = {};
  SKILL_NODES.forEach(n => { if (n.pai) paiDe[n.id] = n.pai; });
  const ehPai = (a, b) => paiDe[a] === b || paiDe[b] === a;
  const links = SKILL_EDGES.filter(([a, b]) => !ehPai(a, b))
    .map(([a, b]) => ({ source: a, target: b, hub: false }));
  SKILL_NODES.forEach(n => links.push(n.pai
    ? { source: n.id, target: n.pai, hub: false, pai: true }
    : { source: n.id, target: `hub:${n.cat}`, hub: true }));

  // Semente determinística: mesmo layout inicial a cada carga, em
  // vez de Math.random(). Nós da mesma categoria começam no mesmo
  // setor do círculo, o que acelera muito a formação do cluster.
  const catIndex = Object.fromEntries(CATS.map((c, i) => [c.id, i]));
  nodes.forEach((n, i) => {
    const sector = (catIndex[n.cat] / CATS.length) * Math.PI * 2;
    const jitter = ((i * 2654435761) % 1000) / 1000;      // hash inteiro -> [0,1)
    const ang = sector + (jitter - 0.5) * 0.7;
    const rad = n.hub ? 40 : 110 + jitter * 70;
    n.x = Math.cos(ang) * rad;
    n.y = Math.sin(ang) * rad;
  });

  const index = Object.fromEntries(nodes.map(n => [n.id, n]));
  links.forEach(l => {
    l.s = index[l.source];
    l.t = index[l.target];
    l.cross = !l.hub && !l.pai && l.s.cat !== l.t.cat;   // ponte entre clusters
  });

  // Vizinhança usada pelo realce de hover (inclui o hub, para que
  // passar o mouse num hub acenda a categoria inteira).
  const neighbors = {};
  nodes.forEach(n => (neighbors[n.id] = new Set([n.id])));
  links.forEach(l => { neighbors[l.source].add(l.target); neighbors[l.target].add(l.source); });
  // o hub continua acendendo a categoria inteira, inclusive quem tem pai
  SKILL_NODES.forEach(n => {
    if (!n.pai) return;
    neighbors[`hub:${n.cat}`].add(n.id);
    neighbors[n.id].add(`hub:${n.cat}`);
  });

  return { nodes, links, index, neighbors };
};

const tick = (g, alpha, isActive) => {
  // alpha 0 = congelado. O loop de rAF já não chama tick abaixo de
  // alphaMin, mas deixar a invariante explícita é o que sustenta o
  // caminho de prefers-reduced-motion (pré-estabiliza e para).
  if (alpha <= 0) return;
  const { nodes, links } = g;
  const live = nodes.filter(isActive);

  // repulsão par a par
  for (let i = 0; i < live.length; i++) {
    const a = live[i];
    for (let j = i + 1; j < live.length; j++) {
      const b = live[j];
      let dx = b.x - a.x, dy = b.y - a.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1e-4) { dx = (i - j) * 0.5 || 0.5; dy = 0.5; d2 = dx * dx + dy * dy; }
      const d = Math.sqrt(d2);
      const f = (SIM.repulsion / d2) * alpha;
      const fx = (dx / d) * f, fy = (dy / d) * f;
      a.vx -= fx; a.vy -= fy; b.vx += fx; b.vy += fy;
    }
  }

  // molas das arestas
  for (const l of links) {
    if (!isActive(l.s) || !isActive(l.t)) continue;
    const rest = l.hub ? SIM.linkHub : l.pai ? SIM.linkPai : (l.cross ? SIM.linkCross : SIM.linkRelation);
    const k = (l.hub || l.pai ? SIM.strengthHub
                     : (l.cross ? SIM.strengthCross : SIM.strengthRelation)) * alpha;
    let dx = l.t.x - l.s.x, dy = l.t.y - l.s.y;
    let d = Math.hypot(dx, dy) || 0.01;
    const f = (d - rest) * k;
    const fx = (dx / d) * f, fy = (dy / d) * f;
    l.s.vx += fx; l.s.vy += fy; l.t.vx -= fx; l.t.vy -= fy;
  }

  // gravidade ao centro + integração
  for (const n of live) {
    if (n.fx !== null) { n.x = n.fx; n.y = n.fy; n.vx = 0; n.vy = 0; continue; }
    n.vx -= n.x * SIM.gravity * alpha;
    n.vy -= n.y * SIM.gravity * alpha;
    n.vx *= SIM.velocityDecay;
    n.vy *= SIM.velocityDecay;
    n.x += n.vx;
    n.y += n.vy;
  }

  // resolve sobreposição: rótulo ilegível é o principal jeito de
  // um force graph "bonito" ficar inútil
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const min = a.r + b.r + 7;
      let dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d < min) {
        const push = (min - d) / d * 0.5;
        const px = dx * push, py = dy * push;
        if (a.fx === null) { a.x -= px; a.y -= py; }
        if (b.fx === null) { b.x += px; b.y += py; }
      }
    }
  }
};

// =========================================================
// Lista acessível — a fonte real da informação.
// O canvas é aria-hidden; leitor de tela lê isto.
// =========================================================
const GraphA11yList = ({ nodes }) => (
  <ul className="sr-only">
    {nodes.map(n => (
      <li key={n.id}>
        {n.label} — {(CATS.find(c => c.id === n.cat) || {}).label}
        {n.pai ? `, ligado a ${(SKILL_NODES.find(m => m.id === n.pai) || {}).label || n.pai}` : ""}, nível {nivelDe(n).label}. {n.ctx}
      </li>
    ))}
  </ul>
);

// =========================================================
// Lista paginada (fallback e alternativa ao grafo)
// =========================================================
const PER_PAGE = 10;

const SkillList = ({ rows, page, setPage }) => {
  const total = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const safe = Math.min(page, total);
  const slice = rows.slice((safe - 1) * PER_PAGE, safe * PER_PAGE);
  const labelOf = id => (CATS.find(c => c.id === id) || {}).label || id;

  // Cabeçalho de grupo só quando a categoria muda dentro da página:
  // mantém o "agrupado por categoria" sem quebrar o teto de 10 itens.
  let lastCat = null;

  return (
    <div className="sk-list">
      <ul className="sk-rows">
        {slice.map(n => {
          const head = n.cat !== lastCat ? (lastCat = n.cat) : null;
          return (
            <React.Fragment key={n.id}>
              {head && <li className="sk-group" aria-hidden="true">{labelOf(n.cat)}</li>}
              <li className="sk-row">
                <span className="sk-dot" style={{ background: `var(--cat-${n.cat})` }} aria-hidden="true"></span>
                <span className="sk-name">{n.label}</span>
                <span className="sk-lvl">{nivelDe(n).label}</span>
                <p className="sk-ctx">{n.ctx}</p>
              </li>
            </React.Fragment>
          );
        })}
      </ul>

      <div className="pager">
        <button className="pg" onClick={() => setPage(safe - 1)} disabled={safe <= 1}>
          <span aria-hidden="true">←</span> anterior
        </button>
        <span className="pg-at" aria-live="polite">página {safe}/{total}</span>
        <button className="pg" onClick={() => setPage(safe + 1)} disabled={safe >= total}>
          próxima <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
};

// =========================================================
// Grafo em canvas
// =========================================================
const SkillGraph = ({ cat, selected, onSelect }) => {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const gRef = useRef(null);
  const viewRef = useRef({ k: 1, tx: 0, ty: 0 });
  const dragRef = useRef(null);
  const alphaRef = useRef(1);
  const rafRef = useRef(0);
  const hoverRef = useRef(null);
  const [hover, setHover] = useState(null);
  const [tip, setTip] = useState(null);
  const [kbIndex, setKbIndex] = useState(-1);
  const theme = useTheme();   // canvas não repinta sozinho ao trocar o tema

  if (!gRef.current) gRef.current = buildGraph();
  const g = gRef.current;

  const isActive = useCallback(n => (cat ? n.cat === cat : true), [cat]);

  const visibleNodes = useMemo(
    () => g.nodes.filter(n => !n.hub && isActive(n)).sort((a, b) => a.label.localeCompare(b.label, "pt-BR")),
    [g, isActive]
  );

  // ---- pré-estabilização: primeira pintura já sai organizada,
  // e em prefers-reduced-motion é a única coisa que roda ----
  useEffect(() => {
    let a = 1;
    for (let i = 0; i < SIM.settleTicks; i++) {
      tick(g, a, isActive);
      a += (0 - a) * SIM.alphaDecay;
    }
    alphaRef.current = REDUCED() ? 0 : 0.35;   // sopro curto ao trocar filtro
    fitView();
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat]);

  const project = (n) => {
    const { k, tx, ty } = viewRef.current;
    return [n.x * k + tx, n.y * k + ty];
  };

  const fitView = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv || !cv.clientWidth) return;
    const live = g.nodes.filter(isActive);
    if (!live.length) return;
    const xs = live.map(n => n.x), ys = live.map(n => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const pad = 54;                                  // espaço p/ o rótulo não sair cortado
    const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
    const k = Math.min(2.2, Math.max(0.35,
      Math.min((cv.clientWidth - pad * 2) / bw, (cv.clientHeight - pad * 2) / bh)));
    viewRef.current = {
      k,
      tx: cv.clientWidth / 2 - ((minX + maxX) / 2) * k,
      ty: cv.clientHeight / 2 - ((minY + maxY) / 2) * k
    };
  }, [g, isActive]);

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;                 // ambiente sem canvas 2D
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w * dpr || cv.height !== h * dpr) {
      cv.width = w * dpr; cv.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const css = getComputedStyle(document.documentElement);
    const COL = {
      line: css.getPropertyValue("--line").trim() || "#332d27",
      line2: css.getPropertyValue("--line-2").trim() || "#463e36",
      ink: css.getPropertyValue("--ink").trim() || "#ddd5c9",
      dim: css.getPropertyValue("--ink-dim").trim() || "#9c9287",
      bg: css.getPropertyValue("--bg").trim() || "#100e0c",
      acc: css.getPropertyValue("--acc").trim() || "#d97757"
    };
    // cor por categoria vem do CSS, então acompanha o tema sozinha
    const catColor = id => css.getPropertyValue(`--cat-${id}`).trim() || COL.dim;

    const { k, tx, ty } = viewRef.current;
    const focus = hoverRef.current || selected;
    const near = focus ? g.neighbors[focus] : null;
    const lit = id => !near || near.has(id);

    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(k, k);
    ctx.lineWidth = 1 / k;             // 1px real em qualquer zoom

    for (const l of g.links) {
      if (!isActive(l.s) || !isActive(l.t)) continue;
      const on = !near || (near.has(l.source) && near.has(l.target));
      ctx.globalAlpha = on ? (l.hub ? 0.3 : 0.62) : 0.07;
      ctx.strokeStyle = on && !l.hub ? catColor(l.s.cat) : COL.line2;
      ctx.beginPath();
      ctx.moveTo(l.s.x, l.s.y);
      ctx.lineTo(l.t.x, l.t.y);
      ctx.stroke();
    }

    // Brilho de fósforo nos nós: vem do CSS (--canvas-glow), zero no tema claro
    const glow = parseFloat(css.getPropertyValue("--canvas-glow")) || 0;
    for (const n of g.nodes) {
      if (!isActive(n)) continue;
      const on = lit(n.id);
      ctx.globalAlpha = on ? 1 : 0.16;
      const color = catColor(n.cat);
      ctx.shadowColor = color;
      ctx.shadowBlur = on ? glow : 0;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      if (n.hub) {                      // hub: vazado, para não competir
        ctx.fillStyle = COL.bg; ctx.fill();
        ctx.strokeStyle = color; ctx.stroke();
      } else {
        ctx.fillStyle = color; ctx.fill();
        ctx.strokeStyle = n.id === selected ? COL.ink : COL.bg;
        ctx.lineWidth = (n.id === selected ? 2 : 1) / k;
        ctx.stroke();
        ctx.lineWidth = 1 / k;
      }
    }
    ctx.shadowBlur = 0;
    ctx.restore();

    // Rótulos em espaço de tela: fonte de tamanho fixo, sempre nítida.
    ctx.globalAlpha = 1;
    ctx.font = '11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const n of g.nodes) {
      if (!isActive(n)) continue;
      const on = lit(n.id);
      // Sem zoom mostra só hub, core e o que está aceso — 53 rótulos
      // de uma vez viram ruído. Com zoom, aparece tudo.
      const show = n.hub || nivelDe(n).rotuloVisivel || k > 1.35 || (near && on);
      if (!show) continue;
      const [sx, sy] = project(n);
      if (sx < -80 || sx > cv.clientWidth + 80 || sy < -40 || sy > cv.clientHeight + 40) continue;
      const text = n.hub ? n.label.toUpperCase() : n.label;
      const tw = ctx.measureText(text).width;
      const ty2 = sy + n.r * k + 4;
      ctx.globalAlpha = on ? 1 : 0.14;
      ctx.fillStyle = COL.bg;           // fundo sólido, sem blur
      ctx.fillRect(sx - tw / 2 - 3, ty2 - 1, tw + 6, 13);
      ctx.fillStyle = n.hub ? catColor(n.cat) : (n.id === selected ? COL.acc : COL.ink);
      ctx.fillText(text, sx, ty2);
    }
    ctx.globalAlpha = 1;
  }, [g, isActive, selected]);

  // ---- loop de animação ----
  useEffect(() => {
    const loop = () => {
      if (alphaRef.current > SIM.alphaMin) {
        tick(g, alphaRef.current, isActive);
        alphaRef.current += (0 - alphaRef.current) * SIM.alphaDecay;
        draw();
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [g, isActive, draw]);

  useEffect(() => { draw(); }, [draw, hover, selected, theme]);

  // ---- centraliza ao montar e ao redimensionar ----
  useEffect(() => {
    const cv = canvasRef.current;
    const center = () => { fitView(); draw(); };
    center();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", center);
      return () => window.removeEventListener("resize", center);
    }
    const ro = new ResizeObserver(center);
    ro.observe(cv);
    return () => ro.disconnect();
  }, [draw, fitView]);

  const atPoint = (ev) => {
    const cv = canvasRef.current;
    const rect = cv.getBoundingClientRect();
    const { k, tx, ty } = viewRef.current;
    const gx = (ev.clientX - rect.left - tx) / k;
    const gy = (ev.clientY - rect.top - ty) / k;
    let best = null, bestD = Infinity;
    for (const n of g.nodes) {
      if (!isActive(n)) continue;
      const d = Math.hypot(n.x - gx, n.y - gy);
      if (d < n.r + 6 && d < bestD) { best = n; bestD = d; }
    }
    return { node: best, gx, gy, lx: ev.clientX - rect.left, ly: ev.clientY - rect.top };
  };

  const onPointerDown = (ev) => {
    const { node, gx, gy } = atPoint(ev);
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    if (node) {
      dragRef.current = { kind: "node", node, dx: node.x - gx, dy: node.y - gy, moved: false };
      node.fx = node.x; node.fy = node.y;
    } else {
      dragRef.current = { kind: "pan", x: ev.clientX, y: ev.clientY, moved: false };
    }
  };

  const onPointerMove = (ev) => {
    const d = dragRef.current;
    if (d && d.kind === "node") {
      const { gx, gy } = atPoint(ev);
      d.node.fx = gx + d.dx; d.node.fy = gy + d.dy;
      d.moved = true;
      alphaRef.current = Math.max(alphaRef.current, 0.22);
      return;
    }
    if (d && d.kind === "pan") {
      const v = viewRef.current;
      v.tx += ev.clientX - d.x; v.ty += ev.clientY - d.y;
      d.x = ev.clientX; d.y = ev.clientY; d.moved = true;
      draw();
      return;
    }
    const { node, lx, ly } = atPoint(ev);
    const id = node ? node.id : null;
    if (id !== hoverRef.current) {
      hoverRef.current = id;
      setHover(id);
      draw();
    }
    setTip(node ? { x: lx, y: ly, node } : null);
  };

  const onPointerUp = (ev) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (d.kind === "node") {
      d.node.fx = null; d.node.fy = null;
      if (!d.moved && !d.node.hub) onSelect(d.node.id === selected ? null : d.node.id);
      if (!d.moved && d.node.hub) onSelect(null);
    }
    if (d.kind === "pan" && !d.moved) onSelect(null);
    ev.currentTarget.releasePointerCapture?.(ev.pointerId);
  };

  const onWheel = (ev) => {
    ev.preventDefault();
    const cv = canvasRef.current;
    const rect = cv.getBoundingClientRect();
    const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
    const v = viewRef.current;
    const k2 = Math.min(3, Math.max(0.4, v.k * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
    // zoom ancorado no cursor
    v.tx = mx - (mx - v.tx) * (k2 / v.k);
    v.ty = my - (my - v.ty) * (k2 / v.k);
    v.k = k2;
    draw();
  };

  // ---- teclado: percorre nós visíveis, Enter abre o painel ----
  const onKeyDown = (ev) => {
    const list = visibleNodes;
    if (!list.length) return;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") {
      ev.preventDefault();
      const i = (kbIndex + 1) % list.length;
      setKbIndex(i); hoverRef.current = list[i].id; setHover(list[i].id); draw();
    } else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") {
      ev.preventDefault();
      const i = (kbIndex - 1 + list.length) % list.length;
      setKbIndex(i); hoverRef.current = list[i].id; setHover(list[i].id); draw();
    } else if (ev.key === "Enter" || ev.key === " ") {
      if (kbIndex >= 0) { ev.preventDefault(); onSelect(list[kbIndex].id); }
    } else if (ev.key === "Escape") {
      onSelect(null); setKbIndex(-1); hoverRef.current = null; setHover(null); draw();
    }
  };

  const zoomBy = (mult) => {
    const cv = canvasRef.current;
    const v = viewRef.current;
    const mx = cv.clientWidth / 2, my = cv.clientHeight / 2;
    const k2 = Math.min(3, Math.max(0.4, v.k * mult));
    v.tx = mx - (mx - v.tx) * (k2 / v.k);
    v.ty = my - (my - v.ty) * (k2 / v.k);
    v.k = k2;
    draw();
  };

  const reset = () => {
    g.nodes.forEach(n => { n.fx = null; n.fy = null; });
    fitView();
    alphaRef.current = REDUCED() ? 0 : 0.5;
    draw();
  };

  const hoverNode = tip && tip.node;

  return (
    <div className="graph-wrap" ref={wrapRef}>
      <div className="graph-bar">
        <span className="mono-dim">arraste os nós · scroll aplica zoom · setas navegam</span>
        <span className="graph-zoom">
          <button className="zbtn" onClick={() => zoomBy(1 / 1.2)} aria-label="Diminuir zoom">−</button>
          <button className="zbtn" onClick={() => zoomBy(1.2)} aria-label="Aumentar zoom">+</button>
          <button className="zbtn" onClick={reset}>reset</button>
        </span>
      </div>

      <div className="graph-stage">
        <canvas
          ref={canvasRef}
          className="graph-canvas"
          tabIndex={0}
          role="img"
          aria-label="Grafo de competências. Use as setas para percorrer os nós e Enter para abrir o detalhe."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => { hoverRef.current = null; setHover(null); setTip(null); draw(); }}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
        />
        {hoverNode && (
          <div className="graph-tip" style={{ left: tip.x + 14, top: tip.y + 14 }} aria-hidden="true">
            <b>{hoverNode.label}</b>
            <span>{(CATS.find(c => c.id === hoverNode.cat) || {}).label}</span>
          </div>
        )}
      </div>

      <div className="graph-legend" aria-hidden="true">
        {CATS.map(c => (
          <span className="lg" key={c.id}>
            <i style={{ background: `var(--cat-${c.id})` }}></i>{c.label}
          </span>
        ))}
      </div>

      <GraphA11yList nodes={visibleNodes} />
    </div>
  );
};

// =========================================================
// Seção completa
// =========================================================
const Skills = () => {
  const [cat, setCat] = useState(null);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState(() =>
    (typeof window !== "undefined" && window.matchMedia
      && window.matchMedia("(max-width: 760px)").matches) ? "lista" : "grafo");

  const labelOf = id => (CATS.find(c => c.id === id) || {}).label || id;
  const countOf = id => SKILL_NODES.filter(n => n.cat === id).length;

  const rows = useMemo(() => {
    const list = cat ? SKILL_NODES.filter(n => n.cat === cat) : SKILL_NODES;
    const order = Object.fromEntries(CATS.map((c, i) => [c.id, i]));
    return [...list].sort((a, b) => (order[a.cat] - order[b.cat]) || a.label.localeCompare(b.label, "pt-BR"));
  }, [cat]);

  // Trocar de filtro volta para a página 1 e limpa a seleção — senão
  // o painel mostraria uma competência que sumiu do grafo.
  const pickCat = (id) => { setCat(id); setPage(1); setSelected(null); };

  const node = selected ? SKILL_NODES.find(n => n.id === selected) : null;

  return (
    <section className="sec" id="competencias" aria-labelledby="competencias-h">
      <div className="wrap">
        <SecHead id="competencias" />
        <AvisoConteudo area={["competencia", "categoria", "nivel"]} />

        <div className="sk-toolbar">
          <div className="filters" role="group" aria-label="Filtrar competências por categoria">
            <button className="filt" aria-pressed={cat === null} onClick={() => pickCat(null)}>
              todas<span className="n">{SKILL_NODES.length}</span>
            </button>
            {CATS.map(c => (
              <button key={c.id} className="filt" aria-pressed={cat === c.id}
                onClick={() => pickCat(cat === c.id ? null : c.id)}
                style={cat === c.id
                  ? { background: "var(--tint-2)", borderColor: `var(--cat-${c.id})`, color: `var(--cat-${c.id})`, textShadow: "var(--glow)" }
                  : undefined}>
                <i className="chip-dot" style={{ background: `var(--cat-${c.id})` }} aria-hidden="true"></i>
                {c.label}<span className="n">{countOf(c.id)}</span>
              </button>
            ))}
          </div>

          <div className="viewtoggle" role="group" aria-label="Modo de exibição">
            <button className="vt" aria-pressed={view === "grafo"} onClick={() => setView("grafo")}>grafo</button>
            <button className="vt" aria-pressed={view === "lista"} onClick={() => setView("lista")}>lista</button>
          </div>
        </div>

        {/* Mesmo formato de contador da versão em tabela */}
        <p className="sk-meta" aria-live="polite">
          {cat
            ? <>grep <span className="acc">"{labelOf(cat)}"</span> — {rows.length} de {SKILL_NODES.length} linhas</>
            : <>{rows.length} linhas · nenhum filtro ativo</>}
        </p>

        {SKILL_NODES.length === 0
          ? null
          : view === "grafo"
            ? <SkillGraph cat={cat} selected={selected} onSelect={setSelected} />
            : <SkillList rows={rows} page={page} setPage={setPage} />}

        {view === "grafo" && SKILL_NODES.length > 0 && (
          <div className={`sk-detail${node ? " on" : ""}`}>
            {node ? (
              <>
                <div className="panel-hd">
                  <span className="dot on" style={{ background: `var(--cat-${node.cat})`, borderColor: `var(--cat-${node.cat})` }}></span>
                  <span>{node.label}</span>
                  <span className="mono-dim">{labelOf(node.cat)}</span>
                  <span className="lvl-tag">{nivelDe(node).label}</span>
                  <button className="zbtn" style={{ marginLeft: "auto" }} onClick={() => setSelected(null)}>fechar</button>
                </div>
                <div className="panel-bd">
                  <p className="sk-ctx">{node.ctx}</p>
                  <p className="sk-lvlnote mono-dim">{nivelDe(node).desc}</p>
                </div>
              </>
            ) : (
              <div className="panel-bd mono-dim">Selecione um nó do grafo para ver onde eu uso aquela competência.</div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

Object.assign(window, { Skills });
