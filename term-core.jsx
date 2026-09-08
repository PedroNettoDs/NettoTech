/* global React */
const { useState, useEffect, useRef } = React;

const BUILD_DATE = "2026-09-08";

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
const THEME_META = { dark: "#100e0c", light: "#f4f0e8" };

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

const SECTIONS = [
  { id: "sobre", label: "sobre" },
  { id: "hobbies", label: "hobbies" },
  { id: "projetos", label: "projetos" },
  { id: "competencias", label: "competencias" },
  { id: "certificados", label: "certificados" },
  { id: "experiencia", label: "experiencia" },
  { id: "educacao", label: "educacao" },
  { id: "contato", label: "contato" }
];

const TopBar = () => {
  const [active, setActive] = useState("sobre");
  useEffect(() => {
    const onScroll = () => {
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
        <nav className="nav" aria-label="Seções">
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
        <span>uptime <b className="ok">3+ anos em infra</b></span>
        <span>loc <b>Bauru / SP</b></span>
        <span style={{ display: "flex", alignItems: "center", gap: 7, marginLeft: "auto" }}>
          suas visitas
          <span className="counter">{hits === null ? "0000" : String(hits).padStart(4, "0")}</span>
        </span>
      </div>
    </div>
  );
};

const SecHead = ({ n, title, note, id }) => (
  <>
    <div className="sechead">
      <span className="idx">[{String(n).padStart(2, "0")}]</span>
      <h2 id={`${id}-h`}>{title}</h2>
      <span className="rule" aria-hidden="true"></span>
      <span className="rule-end" aria-hidden="true">┤</span>
    </div>
    {note && <p className="secnote">{note}</p>}
  </>
);

// =========================================================
// [01] CARD DE ENTRADA
// =========================================================
const SOBRE = [
  <>Desde cedo a tecnologia é uma parte da minha vida. Meu pai dizia que o computador seria meu futuro, e essa é minha missão. Sou usuário de <strong>Linux</strong> (Kubuntu) e sim, vou reclamar do Windows em toda oportunidade.</>,
  <>Tenho direcionado minha mira para <strong>CI/CD</strong>, <span className="k">LLMs</span> e <strong>Agents</strong>, <strong>Automações com Python</strong>, <strong>Cloud</strong> e <strong>Gestão de projetos</strong>. Para mim, tecnologia não é profissão — é propósito.</>
];

const RESUMO = [
  <>Analista de Infraestrutura com <strong>+3 anos de experiência</strong> em ambientes Linux, Active Directory, Microsoft 365 e monitoramento <span className="k">(Grafana, Elastic, FortiGate)</span>.</>,
  <>Experiência prática em automação com <strong>Python, Bash e PowerShell</strong>, conteinerização com <span className="k">Docker</span> e pipelines CI/CD no <strong>GitHub Actions</strong>.</>,
  <>Certificado <strong>AWS Cloud Practitioner</strong> e <strong>CCNAv7</strong>, cursando Tecnologia em Redes na FATEC Bauru. Foco em infraestrutura como código, observabilidade, ITIL e <span className="k">cultura DevOps</span>.</>
];

const CV_URL = "https://nettotech.com.br/cv-pedro-netto.pdf";

const EntryCard = () => {
  const [tab, setTab] = useState("sobre");
  const typed = useTypewriter("whoami && cat perfil.md");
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

  const lines = tab === "sobre" ? SOBRE : RESUMO;

  return (
    <section className="sec" id="sobre" style={{ paddingTop: 30 }} aria-labelledby="sobre-h">
      <div className="wrap">
        <div className="sechead">
          <span className="idx">[01]</span>
          <h2 id="sobre-h">perfil</h2>
          <span className="rule" aria-hidden="true"></span>
          <span className="rule-end" aria-hidden="true">┤</span>
        </div>
        <div className="panel entry">
          <div className="entry-main">
            <p className="prompt">
              <span className="p">pedro@nettotech</span>:~$ {typed}<span className="cursor" aria-hidden="true"></span>
            </p>
            <h1 className="name">PEDRO&nbsp;<em>NETTO</em></h1>
            <p className="role">
              <span>Analista de Infraestrutura II</span><span>Linux</span><span>Cloud</span><span>Python</span>
            </p>

            <div className="tabs" role="tablist" aria-label="Perfil">
              <button className="tab" role="tab" aria-selected={tab === "sobre"} onClick={() => setTab("sobre")}>sobre-mim.md</button>
              <button className="tab" role="tab" aria-selected={tab === "resumo"} onClick={() => setTab("resumo")}>resumo-profissional.md</button>
            </div>

            {/* Numeração de linhas: o texto é lido como um arquivo aberto */}
            <div className="lines">
              {lines.map((t, i) => (
                <div className="ln" key={`${tab}-${i}`}>
                  <span className="n" aria-hidden="true">{i + 1}</span>
                  <p className="t">{t}</p>
                </div>
              ))}
              {tab === "sobre" && (
                <div className="ln q">
                  <span className="n" aria-hidden="true">{lines.length + 1}</span>
                  <p className="t">Now is better than never — Zen of Python.</p>
                </div>
              )}
            </div>

            <div className="btns">
              <a className="btn btn-acc" href={CV_URL} download="cv-pedro-netto.pdf">
                <span className="g" aria-hidden="true">[↓]</span> baixar cv.pdf
              </a>
              <a className="btn" href={CV_URL} target="_blank" rel="noopener noreferrer">
                <span className="g" aria-hidden="true">[◱]</span> visualizar cv
              </a>
              <a className="btn" href="https://wiki.nettotech.com.br/" target="_blank" rel="noopener noreferrer">
                <span className="g" aria-hidden="true">[≡]</span> wiki
              </a>
              <button type="button" className="btn" onClick={() => window.__openMatchNetto ? window.__openMatchNetto() : window.open("https://github.com/PedroNettoDs/MatchNetto", "_blank", "noopener")}>
                <span className="g" aria-hidden="true">[✦]</span> avaliar perfil
              </button>
            </div>
          </div>

          <div className="entry-side">
            <div className="bust-wrap">
              <div className="bust-plinth">
                {use3D ? (
                  <model-viewer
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
              <div className="bust-cap">{use3D ? "bust.glb — arraste p/ girar" : "bust.png — 1bit dither"}</div>
            </div>

            {/* Badges 88x31 desenhadas em CSS */}
            <div className="badges">
              <span className="badge88 g"><b>LINUX</b>powered</span>
              <span className="badge88 a"><b>PYTHON</b>automated</span>
              <a className="badge88" href="https://wiki.nettotech.com.br/" target="_blank" rel="noopener noreferrer"><b>WIKI</b>nettotech</a>
              <a className="badge88" href="https://github.com/PedroNettoDs" target="_blank" rel="noopener noreferrer"><b>GITHUB</b>pedronettods</a>
              <span className="badge88"><b>NO</b>dark patterns</span>
              <span className="badge88 g"><b>1024×768</b>best viewed</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// =========================================================
// [02] HOBBIES — árvore de diretórios, tom pessoal
// =========================================================
const HOBBIES = [
  { dir: "self-hosting/", txt: <>Homelab rodando em Docker: <b>Jellyfin</b> pro cinema de casa, <b>Nextcloud</b> pros arquivos, <b>AdGuard Home</b> pra matar anúncio na raiz, <b>SearXNG</b> pra buscar sem ser rastreado, <b>Caddy</b> na frente de tudo e uma <b>mesh VPN</b> pra acessar de qualquer lugar. Nuvem é ótimo — a minha.</> },
  { dir: "linux/", txt: <>Kubuntu como daily driver, <b>zsh</b> configurado do jeito que gosto e aquele ritual eterno de mexer no desktop até ficar perfeito. Nunca fica perfeito.</> },
  { dir: "knowledge/", txt: <>Vault no <b>Obsidian</b> como segundo cérebro, publicado como digital garden em <a href="https://wiki.nettotech.com.br/" target="_blank" rel="noopener noreferrer">wiki.nettotech.com.br</a>. Se aprendi, está anotado.</> },
  { dir: "conteudo/", txt: <>Gravo conteúdo técnico no canal <a href="https://youtube.com/@MrNetto" target="_blank" rel="noopener noreferrer">NettoTech</a> — explicar em voz alta é o melhor jeito de descobrir o que ainda não entendi.</> },
  { dir: "francais/", txt: <>Francês nível iniciante. <span className="mono-dim">je suis débutant, mais j'essaie.</span></> }
];

const Hobbies = () => (
  <section className="sec" id="hobbies" aria-labelledby="hobbies-h">
    <div className="wrap">
      <SecHead n={2} id="hobbies" title="hobbies" note="O que roda fora do horário comercial." />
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

Object.assign(window, { TopBar, MetaBar, SecHead, EntryCard, Hobbies, Ext, BUILD_DATE,
  ThemeToggle, useTheme, applyTheme, getTheme });
