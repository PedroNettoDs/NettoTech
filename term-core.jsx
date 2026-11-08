/* global React, CONFIG, SECOES, SECTIONS, SOBRE, RESUMO, CV_URL, BUILD_DATE, HOBBIES, ImageModal */
const { useState, useEffect, useRef, useCallback } = React;

// BUILD_DATE, SECTIONS, SOBRE, RESUMO, CV_URL e CONFIG vêm de
// conteudo.xlsx via conteudo-loader.js. Sem `const` de propósito.

// ---------------------------------------------------------
// Sem set de ícones SVG nesta versão: os "ícones" são glifos
// de texto ([>], $, ├──, ↗). Menos peso, mais coerente com o
// vocabulário de terminal e imune a escala/contraste.
// ---------------------------------------------------------
const Ext = () => <span aria-hidden="true"> ↗</span>;

// ---------------------------------------------------------
// TEMA — a fonte da verdade é o atributo data-theme no <html>,
// já aplicado pelo script inline do index.html antes da primeira
// pintura (senão a página pisca no tema errado ao carregar).
// Aqui só lemos e trocamos.
// ---------------------------------------------------------
const THEME_KEY = "nettotech_theme";
const THEME_META = { dark: "#03080c", light: "#eca159" };

const getTheme = () =>
  document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";

const applyTheme = (t) => {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* navegação privada */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_META[t]);
  // avisa quem pinta fora do fluxo do React — o canvas do grafo não
  // se redesenha sozinho quando as variáveis de cor mudam
  window.dispatchEvent(new CustomEvent("nettotech:theme", { detail: t }));
};

const useTheme = () => {
  const [theme, setTheme] = useState(getTheme);
  useEffect(() => {
    const on = (ev) => setTheme(ev.detail || getTheme());
    window.addEventListener("nettotech:theme", on);
    return () => window.removeEventListener("nettotech:theme", on);
  }, []);
  return theme;
};

const ThemeToggle = () => {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? "claro" : "escuro";
  return (
    <button type="button" className="theme-toggle" onClick={() => applyTheme(next)}
      aria-label={`Alternar para o tema ${label}`}>
      <span className="g" aria-hidden="true">{next === "light" ? "[☀]" : "[☾]"}</span>{label}
    </button>
  );
};

// Reveal foi removido de propósito: fade-in por scroll era parte
// do "cara de IA". Conteúdo aparece de imediato.

// ---------------------------------------------------------
// Typewriter — só no prompt do header, uma vez, e desligado
// em prefers-reduced-motion.
// ---------------------------------------------------------
const useTypewriter = (text, speed = 34) => {
  const reduce = typeof window !== "undefined" && window.matchMedia
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [out, setOut] = useState(reduce ? text : "");
  useEffect(() => {
    if (reduce) return;
    let i = 0, id;
    const step = () => {
      i += 1;
      setOut(text.slice(0, i));
      if (i < text.length) id = window.setTimeout(step, speed);
    };
    id = window.setTimeout(step, 240);
    return () => window.clearTimeout(id);
  }, [text, speed, reduce]);
  return out;
};

const TopBar = () => {
  const [active, setActive] = useState("sobre");
  const navRef = useRef(null);
  // No celular a nav é uma faixa que rola para o lado: quando a seção
  // ativa muda, traz o link dela para dentro da faixa.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const a = nav.querySelector('[aria-current="true"]');
    if (!a) return;
    const esq = a.offsetLeft - nav.offsetLeft, dir = esq + a.offsetWidth;
    if (esq < nav.scrollLeft || dir > nav.scrollLeft + nav.clientWidth - 28) {
      nav.scrollTo({ left: Math.max(0, esq - 16), behavior: "smooth" });
    }
  }, [active]);
  useEffect(() => {
    const onScroll = () => {
      // SECTIONS vem da planilha: se ela falhar, o array fica vazio e
      // SECTIONS[0].id lançaria aqui — fora de qualquer LimiteErro,
      // derrubando a página toda em vez de só a nav.
      if (!SECTIONS.length) return;
      const y = window.scrollY + 140;
      for (let i = SECTIONS.length - 1; i >= 0; i--) {
        const el = document.getElementById(SECTIONS[i].id);
        if (el && el.offsetTop <= y) { setActive(SECTIONS[i].id); return; }
      }
      setActive(SECTIONS[0].id);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className="topbar">
      <div className="topbar-row">
        <span className="host"><b>pedro</b>@nettotech<span className="mono-dim">:~$</span></span>
        <nav className="nav" aria-label="Seções" ref={navRef}>
          {SECTIONS.map(s => (
            <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>{s.label}</a>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
};

// Contador de visitas honesto: conta acessos DESTE navegador via
// localStorage. Mantém o elemento nostálgico sem inventar número global.
const MetaBar = () => {
  const [hits, setHits] = useState(null);
  useEffect(() => {
    const KEY = "nettotech_hits";
    let n = parseInt(localStorage.getItem(KEY) || "0", 10);
    if (Number.isNaN(n)) n = 0;
    n += 1;
    localStorage.setItem(KEY, String(n));
    setHits(n);
  }, []);
  return (
    <div className="metabar">
      <div className="metabar-row">
        <span>last updated <b>{BUILD_DATE}</b></span>
        <span>uptime <b className="ok">{CONFIG.metabar_uptime}</b></span>
        <span style={{ display: "flex", alignItems: "center", gap: 7, marginLeft: "auto" }}>
          suas visitas
          <span className="counter">{hits === null ? "0000" : String(hits).padStart(4, "0")}</span>
        </span>
      </div>
    </div>
  );
};

// O número da seção é a POSIÇÃO dela na aba `secao` da planilha, não
// um literal no código. Antes eram 7 literais espalhados por 4 arquivos:
// inserir uma seção no meio exigia renumerar todos, e esquecer um não
// dava erro nenhum. Agora reordenar linhas na planilha basta.
const numeroDaSecao = (id) => {
  const lista = typeof SECTIONS !== "undefined" ? SECTIONS : [];
  const i = lista.findIndex(s => s.id === id);
  return i >= 0 ? i + 1 : null;
};
const rotuloDoIndice = (n) => (n === null || n === undefined ? "--" : String(n).padStart(2, "0"));

const SecHead = ({ n, title, note, id }) => {
  const sec = (typeof SECOES !== "undefined" && SECOES[id]) || {};
  title = title || sec.titulo || id;
  note = note === undefined ? sec.nota : note;
  const num = n === undefined ? numeroDaSecao(id) : n;
  return (
    <>
      <div className="sechead">
        <span className="idx">[{rotuloDoIndice(num)}]</span>
        <h2 id={`${id}-h`}>{title}</h2>
        <span className="rule" aria-hidden="true"></span>
        <span className="rule-end" aria-hidden="true">┤</span>
      </div>
      {note && <p className="secnote">{note}</p>}
    </>
  );
};

// =========================================================
// BUSTO AMPLIADO — o que o modal mostra ao clicar no busto.
// Mesmo .glb do cartão, girando, sem filtro de fósforo. Começa no
// ângulo em que o busto do cartão estava, para parecer que é o
// mesmo objeto que veio para a frente, e não um novo.
// =========================================================
const BustoAmpliado = ({ use3D, angulo }) => {
  const ref = useRef(null);
  useEffect(() => {
    const mv = ref.current;
    if (!use3D || !mv) return;
    const alinhar = () => {
      try { if (mv.resetTurntableRotation) mv.resetTurntableRotation(angulo || 0); } catch (e) { /* versão sem a API */ }
    };
    if (mv.loaded) alinhar();
    mv.addEventListener("load", alinhar);
    return () => mv.removeEventListener("load", alinhar);
  }, [use3D, angulo]);

  return use3D ? (
    <model-viewer
      ref={ref}
      class="imodal-3d"
      src="assets/marble-bust.glb"
      alt="Busto de mármore 3D de Pedro Netto"
      camera-controls
      auto-rotate
      auto-rotate-delay="0"
      rotation-per-second="20deg"
      interaction-prompt="none"
      environment-image="neutral"
      exposure="1.1"
      shadow-intensity="1"
    ></model-viewer>
  ) : (
    <img className="imodal-bust" src="assets/marble-bust.png" alt="Pedro Netto — busto de mármore" />
  );
};

// =========================================================
// CARTÃO DE ENTRADA (perfil)
// =========================================================
const EntryCard = () => {
  const [tab, setTab] = useState("sobre");
  const typed = useTypewriter(CONFIG.prompt_typewriter || "");
  const bustRef = useRef(null);

  // --- Busto: componente preservado da versão atual ---
  // Parallax leve no mouse (desligado em touch/telas pequenas)
  useEffect(() => {
    if (window.matchMedia("(hover: none), (max-width: 760px)").matches) return;
    const handler = (e) => {
      const el = bustRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      el.style.transform = `perspective(1000px) rotateY(${dx * 3}deg) rotateX(${-dy * 3}deg)`;
    };
    window.addEventListener("mousemove", handler);
    return () => window.removeEventListener("mousemove", handler);
  }, []);

  // Detecção 3D idêntica à atual: só usa GLB se <model-viewer> foi
  // carregado E o arquivo existe. Retry limitado p/ não poluir o console
  // em ambientes onde o web component nunca chega.
  const [use3D, setUse3D] = useState(false);
  useEffect(() => {
    if (!window.customElements || !window.customElements.get) return;
    let tries = 0, id;
    const check = () => {
      if (!customElements.get("model-viewer")) {
        if (tries++ > 20) return;
        id = window.setTimeout(check, 300);
        return;
      }
      fetch("assets/marble-bust.glb", { method: "HEAD" })
        .then(r => { if (r.ok) setUse3D(true); })
        .catch(() => {});
    };
    check();
    return () => window.clearTimeout(id);
  }, []);

  // --- Busto ampliado ---
  // Clique abre; arrastar (girar o 3D) não. O navegador dispara `click`
  // mesmo depois de um arrasto, então medimos o quanto o ponteiro andou.
  const mvRef = useRef(null);
  const toque = useRef(null);
  const [ampliado, setAmpliado] = useState(false);
  const [angulo, setAngulo] = useState(0);
  const abrir = () => {
    const mv = mvRef.current;
    setAngulo(mv && typeof mv.turntableRotation === "number" ? mv.turntableRotation : 0);
    setAmpliado(true);
  };
  const fechar = useCallback(() => setAmpliado(false), []);
  const aoPressionar = (e) => { toque.current = { x: e.clientX, y: e.clientY }; };
  const aoClicar = (e) => {
    const t = toque.current;
    toque.current = null;
    if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 6) return;   // foi arrasto
    abrir();
  };

  const lines = tab === "sobre" ? SOBRE : RESUMO;

  return (
    <section className="sec" id="sobre" style={{ paddingTop: 30 }} aria-labelledby="sobre-h">
      <div className="wrap">
        <div className="sechead">
          <span className="idx">[{rotuloDoIndice(numeroDaSecao("sobre"))}]</span>
          <h2 id="sobre-h">{(SECOES.sobre || {}).titulo || "perfil"}</h2>
          <span className="rule" aria-hidden="true"></span>
          <span className="rule-end" aria-hidden="true">┤</span>
        </div>
        <AvisoConteudo area={["perfil", "config", "secao"]} />
        <div className="panel entry">
          <div className="entry-main">
            <p className="prompt">
              <span className="p">pedro@nettotech</span>:~$ {typed}<span className="cursor" aria-hidden="true"></span>
            </p>
            <h1 className="name">PEDRO&nbsp;<em>NETTO</em></h1>
            <p className="role">
              {(CONFIG.cargo_chips || "").split(",").map(c => c.trim()).filter(Boolean)
                .map(c => <span key={c}>{c}</span>)}
            </p>

            <div className="tabs" role="tablist" aria-label="Perfil">
              <button className="tab" role="tab" aria-selected={tab === "sobre"} onClick={() => setTab("sobre")}>{CONFIG.perfil_aba_1}</button>
              <button className="tab" role="tab" aria-selected={tab === "resumo"} onClick={() => setTab("resumo")}>{CONFIG.perfil_aba_2}</button>
            </div>

            {/* Numeração de linhas: o texto é lido como um arquivo aberto */}
            <div className="lines">
              {lines.map((t, i) => (
                <div className={`ln${t.estilo === "citacao" ? " q" : ""}`} key={`${tab}-${i}`}>
                  <span className="n" aria-hidden="true">{i + 1}</span>
                  <p className="t">{t.no}</p>
                </div>
              ))}
            </div>

            <div className="btns">
              <a className="btn btn-acc" href={CV_URL} download="cv-pedro-netto.pdf">
                <span className="g" aria-hidden="true">[↓]</span> baixar cv.pdf
              </a>
              <a className="btn" href={CV_URL} target="_blank" rel="noopener noreferrer">
                <span className="g" aria-hidden="true">[◱]</span> visualizar cv
              </a>
              <a className="btn" href={CONFIG.blog_url} target="_blank" rel="noopener noreferrer">
                <span className="g" aria-hidden="true">[≡]</span> blog
              </a>
              <button type="button" className="btn" onClick={() => window.__openMatchNetto ? window.__openMatchNetto() : window.open("https://github.com/PedroNettoDs/MatchNetto", "_blank", "noopener")}>
                <span className="g" aria-hidden="true">[✦]</span> avaliar perfil
              </button>
            </div>
          </div>

          <div className="entry-side">
            <div className="bust-wrap">
              <div className="bust-plinth" onPointerDown={aoPressionar} onClick={aoClicar}>
                {use3D ? (
                  <model-viewer
                    ref={mvRef}
                    class="bust-3d"
                    src="assets/marble-bust.glb"
                    alt="Busto de mármore 3D"
                    camera-controls
                    auto-rotate
                    auto-rotate-delay="3000"
                    rotation-per-second="20deg"
                    interaction-prompt="none"
                    environment-image="neutral"
                    exposure="1.1"
                    shadow-intensity="1"
                    disable-zoom
                  ></model-viewer>
                ) : (
                  <img ref={bustRef} className="bust-img" src="assets/marble-bust.png" alt="Pedro Netto — busto de mármore" />
                )}
              </div>
              <button type="button" className="bust-cap" onClick={abrir} aria-haspopup="dialog">
                <span>{use3D ? "bust.glb — arraste p/ girar" : "bust.png — 1bit dither"}</span>
                <span className="amp" aria-hidden="true">[⤢]</span>
                <span className="sr-only">ampliar o busto</span>
              </button>
            </div>

          </div>
        </div>
        {/* ImageModal vem de term-extra.jsx; sem ele o busto só não amplia */}
        {typeof ImageModal !== "undefined" && (
          <ImageModal aberto={ampliado} limpo onClose={fechar}
            title={use3D ? "bust.glb — arraste p/ girar" : "bust.png"}>
            <BustoAmpliado use3D={use3D} angulo={angulo} />
          </ImageModal>
        )}
      </div>
    </section>
  );
};

// =========================================================
// HOBBIES — árvore de diretórios, tom pessoal
// =========================================================
// HOBBIES vem de conteudo.xlsx (aba "hobbie"), preenchido por
// conteudo-loader.js antes do primeiro render. Sem `const` aqui de
// propósito: o identificador livre resolve pelo objeto global.

const Hobbies = () => (
  <section className="sec" id="hobbies" aria-labelledby="hobbies-h">
    <div className="wrap">
      <SecHead id="hobbies" />
      <AvisoConteudo area="hobbie" />
      <div className="panel">
        <div className="panel-hd"><span className="dot on"></span><span>~/hobbies</span><span className="mono-dim" style={{ marginLeft: "auto" }}>{HOBBIES.length} dirs</span></div>
        <div className="panel-bd">
          <div className="tree">
            {HOBBIES.map((h, i) => (
              <div className="tree-row" key={h.dir}>
                <span className="br" aria-hidden="true">{i === HOBBIES.length - 1 ? "└──" : "├──"}</span>
                <div className="c">
                  <span className="dir">{h.dir}</span>
                  <p>{h.txt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </section>
);

// =========================================================
// INFRAESTRUTURA DE CONTEÚDO
// =========================================================

// Tela enquanto o workbook não chegou. Some em ~0 frames no caso
// normal (o xlsx é pequeno e mesma origem; o Babel demora mais).
const Boot = () => (
  <div className="boot">
    <span className="p">pedro@nettotech</span>:~$ carregando conteudo.xlsx
    <span className="cursor" aria-hidden="true"></span>
  </div>
);

// Aviso escopado: um problema numa aba não pode derrubar a página.
// Tinta apagada, não vermelho — é informação, não alarme. Aparece
// também em produção: defeito visível se conserta, escondido não.
const AvisoConteudo = ({ area }) => {
  const C = window.Conteudo;
  // aceita uma aba ou várias: abas de apoio (categoria, nivel, config,
  // secao) não têm seção própria, então pegam carona na que depende delas
  const areas = Array.isArray(area) ? area : [area];
  const porArea = areas.map(a => (C && C.erros && C.erros[a]) || []);
  const msgs = porArea.reduce((acc, l) => acc.concat(l), []);
  if (!msgs.length) return null;
  // Até 3 por aba, não 5 no total: senão uma aba com muitos erros
  // esconde por completo os erros das outras que dividem o painel.
  const mostrar = porArea.reduce((acc, l) => acc.concat(l.slice(0, 3)), []);
  return (
    <div className="aviso" role="status">
      <div className="aviso-hd">
        <span className="dot" aria-hidden="true"></span>
        conteúdo indisponível nesta seção
      </div>
      <ul>
        {mostrar.map((m, i) => <li key={i}>{m}</li>)}
        {msgs.length > mostrar.length && <li className="mono-dim">e mais {msgs.length - mostrar.length}…</li>}
      </ul>
    </div>
  );
};

// React 18 desmonta a ÁRVORE INTEIRA num erro não capturado — sem
// isto, um bug que a validação não previu apaga o site todo.
class LimiteErro extends React.Component {
  constructor(props) { super(props); this.state = { erro: null }; }
  static getDerivedStateFromError(erro) { return { erro }; }
  componentDidCatch(erro) { if (window.console) console.error("[seção " + this.props.area + "]", erro); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <section className="sec">
        <div className="wrap">
          <div className="aviso" role="status">
            <div className="aviso-hd">
              <span className="dot" aria-hidden="true"></span>
              a seção “{this.props.area}” não pôde ser exibida
            </div>
            <ul><li>{String(this.state.erro && this.state.erro.message || this.state.erro)}</li></ul>
          </div>
        </div>
      </section>
    );
  }
}

// Relatório de autoria: /?validar=1 mostra o que a planilha entregou e
// tudo que ficou errado. O ciclo vira: editar planilha -> F5 -> ver.
const Relatorio = () => {
  const C = window.Conteudo || { erros: {}, contagens: {}, avisos: [] };
  const abas = Object.keys(C.erros || {});
  const problemas = abas.reduce((n, a) => n + (C.erros[a] || []).length, 0);
  return (
    <div className="wrap" style={{ padding: "28px 20px" }}>
      <div className="sechead">
        <span className="idx">[?]</span>
        <h2>conteudo.xlsx</h2>
        <span className="rule" aria-hidden="true"></span>
        <span className="rule-end" aria-hidden="true">┤</span>
      </div>
      <p className="secnote">
        {problemas === 0
          ? "Nenhum problema encontrado."
          : problemas + " problema(s) em " + abas.filter(a => (C.erros[a] || []).length).length + " aba(s)."}
        {" "}<a href="./">voltar ao site</a>
      </p>
      {C.fatal && <div className="aviso"><div className="aviso-hd"><span className="dot"></span>falha geral</div><ul><li>{C.fatal}</li></ul></div>}
      <div className="panel">
        <div className="panel-hd"><span className="dot on"></span><span>o que a planilha entregou</span></div>
        <div className="panel-bd">
          <div className="tree">
            {abas.map(a => (
              <div className="tree-row" key={a}>
                <span className="br" aria-hidden="true">{(C.erros[a] || []).length ? "[!]" : "[ok]"}</span>
                <div className="c">
                  <span className="dir">{a}</span>
                  <p>{C.contagens[a] === undefined ? "—" : C.contagens[a] + " item(ns)"}</p>
                  {(C.erros[a] || []).map((m, i) => <p key={i} className="acc">{m}</p>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {(C.avisos || []).length > 0 && (
        <div className="aviso" style={{ marginTop: 12 }}>
          <div className="aviso-hd"><span className="dot"></span>avisos de marcação</div>
          <ul>{C.avisos.map((m, i) => <li key={i}>{m}</li>)}</ul>
        </div>
      )}
    </div>
  );
};

Object.assign(window, { TopBar, MetaBar, SecHead, EntryCard, BustoAmpliado, Hobbies, Ext, BUILD_DATE, Relatorio,
  ThemeToggle, useTheme, applyTheme, getTheme, Boot, AvisoConteudo, LimiteErro,
  numeroDaSecao, rotuloDoIndice });
