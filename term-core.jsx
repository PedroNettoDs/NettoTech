/* global React, CONFIG, SECOES, SECTIONS, SOBRE, RESUMO, CV_URL, BUILD_DATE, HOBBIES, ImageModal */
const { useState, useEffect, useRef, useCallback, useMemo } = React;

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
const THEME_META = { dark: "#020905", light: "#93e6a1" };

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

// Chave de alavanca do gabinete: "tela" é o terminal de fósforo,
// "pôster" é o tema claro de papel reticulado.
const ThemeToggle = () => {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? "claro (pôster)" : "escuro (tela)";
  return (
    <button type="button" className="theme-toggle chave" onClick={() => applyTheme(next)}
      aria-label={`Alternar para o tema ${label}`}>
      <span className={`alavanca ${theme}`} aria-hidden="true"><i></i></span>
      <span className={theme === "dark" ? "on" : ""}>tela</span>
      <span className="sep" aria-hidden="true">/</span>
      <span className={theme === "light" ? "on" : ""}>pôster</span>
    </button>
  );
};

// ---------------------------------------------------------
// GABINETE STEAMPUNK — peças desenhadas em SVG, sem imagem
// ---------------------------------------------------------
// Engrenagem: polígono de dentes trapezoidais + furo central e
// furos de alívio (fill-rule evenodd recorta os círculos).
const engrenagemPath = (dentes, R, prof) => {
  const r = R - prof, pts = [];
  for (let i = 0; i < dentes; i++) {
    const a = (i / dentes) * Math.PI * 2, passo = (Math.PI * 2) / dentes;
    const ang = [a - passo * .5, a - passo * .22, a - passo * .14, a + passo * .14, a + passo * .22, a + passo * .5];
    const rad = [r, r, R, R, r, r];
    ang.forEach((t, k) => pts.push([Math.cos(t) * rad[k], Math.sin(t) * rad[k]]));
  }
  const circ = (cx, cy, rr) => `M${(cx + rr).toFixed(1)} ${cy.toFixed(1)}a${rr} ${rr} 0 1 0 ${-2 * rr} 0a${rr} ${rr} 0 1 0 ${2 * rr} 0z`;
  let d = "M" + pts.map(p => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "z";
  d += circ(0, 0, r * .2);
  const furos = dentes > 12 ? 6 : 4;
  for (let i = 0; i < furos; i++) {
    const t = (i / furos) * Math.PI * 2;
    d += circ(Math.cos(t) * r * .56, Math.sin(t) * r * .56, r * .17);
  }
  return d;
};

const Engrenagem = ({ dentes, tam, className, style }) => {
  const R = 100, d = useMemo(() => engrenagemPath(dentes, R, 13), [dentes]);
  return (
    <svg className={`engr ${className || ""}`} style={{ width: tam, height: tam, ...style }}
      viewBox="-102 -102 204 204" aria-hidden="true" focusable="false">
      <path d={d} fillRule="evenodd" />
      <circle r={R * .38} className="aro" />
    </svg>
  );
};

// Quatro engrenagens nos cantos, duas a duas engrenadas: giram em
// sentidos opostos na razão dos dentes. Param em reduced-motion.
const Engrenagens = () => (
  <div className="engrenagens" aria-hidden="true">
    <Engrenagem dentes={18} tam={320} className="g-a horario" style={{ top: 96, right: -118, animationDuration: "90s" }} />
    <Engrenagem dentes={10} tam={184} className="g-b anti" style={{ top: 16, right: 150, animationDuration: "50s" }} />
    <Engrenagem dentes={20} tam={360} className="g-c anti" style={{ bottom: -130, left: -140, animationDuration: "100s" }} />
    <Engrenagem dentes={9} tam={168} className="g-d horario" style={{ bottom: 120, left: 140, animationDuration: "45s" }} />
  </div>
);

// Manômetro do contador de visitas: o ponteiro sobe com as visitas
// deste navegador (escala até 40; passa disso, fica no fim).
const Manometro = ({ valor }) => {
  const ang = -90 + (Math.min(valor || 0, 40) / 40) * 180;
  const marcas = [];
  for (let i = 0; i <= 8; i++) {
    const t = (-180 + i * 22.5) * Math.PI / 180;
    marcas.push(<line key={i} x1={22 + Math.cos(t) * 14} y1={24 + Math.sin(t) * 14}
      x2={22 + Math.cos(t) * 18} y2={24 + Math.sin(t) * 18} />);
  }
  return (
    <svg className="manometro" viewBox="0 0 44 27" aria-hidden="true" focusable="false">
      <path className="m-arco" d="M3 24A19 19 0 0 1 41 24" />
      <g className="m-marcas">{marcas}</g>
      <line className="m-ponteiro" x1="22" y1="24" x2="22" y2="9" transform={`rotate(${ang} 22 24)`} />
      <circle className="m-eixo" cx="22" cy="24" r="2.4" />
    </svg>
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
        <span className="lampada" title="energia: ligada" aria-hidden="true"></span>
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
          <Manometro valor={hits} />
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

// Título de pôster: a última palavra (ou o último terço de uma palavra
// só) vai no pedaço invertido, como "RÁP|IDO" e "POSS|ÍVEL" nos posts.
// O texto continua contínuo no h2 — leitor de tela lê a palavra inteira.
const TituloPoster = ({ texto }) => {
  const s = String(texto || "");
  const pal = s.split(" ");
  let a, b;
  if (pal.length > 1) { a = pal.slice(0, -1).join(" "); b = pal[pal.length - 1]; }
  else { const k = Math.max(1, Math.round(s.length / 3)); a = s.slice(0, s.length - k); b = s.slice(s.length - k); }
  return <>{a && <span className="pt">{a}</span>}{pal.length > 1 && " "}<span className="pt inv">{b}</span></>;
};

const SecHead = ({ n, title, note, id }) => {
  const sec = (typeof SECOES !== "undefined" && SECOES[id]) || {};
  title = title || sec.titulo || id;
  note = note === undefined ? sec.nota : note;
  const num = n === undefined ? numeroDaSecao(id) : n;
  return (
    <>
      <div className="sechead">
        <span className="idx">[{rotuloDoIndice(num)}]</span>
        <h2 id={`${id}-h`}><TituloPoster texto={title} /></h2>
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
// FICHA DE OPERADOR — trancada por um login de brincadeira.
// Usuário e senha estão no post-it colado na tela (p.netto / senha):
// não protege nada, é cenário. Liberada uma vez, a ficha fica
// aberta nesta aba do navegador (sessionStorage).
// =========================================================
const FICHA_KEY = "nettotech_ficha";
const FICHA_USUARIO = "p.netto";
const FICHA_SENHA = "senha";

const FichaOperador = ({ ficha, onRetrato }) => {
  const [liberada, setLiberada] = useState(() => {
    try { return sessionStorage.getItem(FICHA_KEY) === "ok"; } catch (e) { return false; }
  });
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [estado, setEstado] = useState("pronto");     // pronto | verificando | negado
  const [postit, setPostit] = useState(false);
  const dadosRef = useRef(null);
  const usuarioRef = useRef(null);
  const acao = useRef(false);                          // foco só muda depois de um clique, nunca no carregamento
  const timer = useRef(0);
  const subtitulo = useTypewriter(liberada
    ? "> acesso autorizado — ficha de operador"
    : "> acesso restrito — identifique-se", 28);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!acao.current) return;
    if (liberada && dadosRef.current) dadosRef.current.focus();
    if (!liberada && usuarioRef.current) usuarioRef.current.focus();
  }, [liberada]);

  const entrar = (ev) => {
    ev.preventDefault();
    if (estado === "verificando") return;
    const ok = usuario.trim().toLowerCase() === FICHA_USUARIO && senha === FICHA_SENHA;
    const reduz = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setEstado("verificando");
    timer.current = window.setTimeout(() => {
      acao.current = true;
      setSenha("");
      if (ok) {
        try { sessionStorage.setItem(FICHA_KEY, "ok"); } catch (e) { /* navegação privada: libera só agora */ }
        setEstado("pronto");
        setLiberada(true);
      } else {
        setEstado("negado");
      }
    }, reduz ? 0 : 700);
  };

  const trancar = () => {
    try { sessionStorage.removeItem(FICHA_KEY); } catch (e) { /* ok */ }
    acao.current = true;
    setUsuario(""); setSenha(""); setEstado("pronto"); setPostit(false);
    setLiberada(false);
  };

  const mensagem = estado === "verificando" ? "> verificando credenciais…"
    : estado === "negado" ? "> acesso negado — usuário ou senha não conferem. dica: o post-it." : "";

  return (
    <div className={`ficha${liberada ? "" : " trancada"}`}>
      <p className="ficha-hd">NETTOTECH TERMINAL v1.0</p>
      <p className="ficha-sub">{subtitulo}</p>
      {liberada ? (
        <>
          <div className="ficha-grid" ref={dadosRef} tabIndex={-1} aria-label="Ficha de operador liberada">
            <button type="button" className="ficha-foto" onClick={onRetrato} aria-haspopup="dialog">
              <img src="assets/operador-steampunk.jpg" alt="Pedro Netto em recriação steampunk, de espada, montado num dinossauro — retícula verde e preta" loading="eager" />
              <span className="ficha-id">ID: P.NETTO</span>
            </button>
            <dl className="ficha-dados">
              {ficha.map(([k, v]) => (
                <React.Fragment key={k}>
                  <dt>{k}:</dt>
                  <dd className={k === "status" ? "status-on" : undefined}>{v}</dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
          <button type="button" className="ficha-sair" onClick={trancar}>encerrar sessão</button>
        </>
      ) : (
        <div className="ficha-login">
          <form className="login" onSubmit={entrar} autoComplete="off" aria-label="Login do terminal">
            <label className="login-campo">
              <span>usuário:</span>
              <input ref={usuarioRef} type="text" name="nt-operador" value={usuario}
                onChange={e => setUsuario(e.target.value)} autoComplete="off"
                autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </label>
            <label className="login-campo">
              <span>senha:</span>
              <input type="password" name="nt-chave" value={senha}
                onChange={e => setSenha(e.target.value)} autoComplete="off" />
            </label>
            <div className="login-acoes">
              <button type="submit" className="btn btn-acc" disabled={estado === "verificando"}>
                {estado === "verificando" ? "verificando…" : "entrar"}
              </button>
            </div>
            <p className={`login-msg${estado === "negado" ? " negado" : ""}`} role="status">{mensagem}</p>
          </form>

          {/* Post-it colado na tela: frente com o lembrete, verso com o login */}
          <button type="button" className={`postit${postit ? " aberto" : ""}`}
            onClick={() => setPostit(!postit)} aria-expanded={postit}>
            {postit ? (
              <>
                <span className="pi-linha">usuário: <b>p.netto</b></span>
                <span className="pi-linha">senha: <b>senha</b></span>
              </>
            ) : (
              <>
                <span className="pi-linha">lembrete:</span>
                <span className="pi-linha">login do terminal</span>
                <span className="pi-dica">(clique)</span>
              </>
            )}
            <span className="sr-only">{postit ? " — esconder o lembrete" : " — mostrar usuário e senha"}</span>
          </button>
        </div>
      )}
    </div>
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

  // --- Ficha de operador ---
  // Campos opcionais na aba `config` (ficha_funcao, ficha_base,
  // ficha_status); sem eles, saem do que a planilha já tem.
  const [retrato, setRetrato] = useState(false);
  const fecharRetrato = useCallback(() => setRetrato(false), []);
  const cargo = (CONFIG.cargo_chips || "").split(",").map(c => c.trim()).filter(Boolean)[0];
  const ficha = [
    ["nome", "Pedro Netto"],
    ["função", CONFIG.ficha_funcao || cargo],
    ["base", CONFIG.ficha_base || CONFIG.metabar_local],
    ["uptime", CONFIG.metabar_uptime],
    ["status", CONFIG.ficha_status || "online"]
  ].filter(([, v]) => v);

  return (
    <section className="sec" id="sobre" style={{ paddingTop: 30 }} aria-labelledby="sobre-h">
      <div className="wrap">
        <div className="sechead">
          <span className="idx">[{rotuloDoIndice(numeroDaSecao("sobre"))}]</span>
          <h2 id="sobre-h"><TituloPoster texto={(SECOES.sobre || {}).titulo || "perfil"} /></h2>
          <span className="rule" aria-hidden="true"></span>
          <span className="rule-end" aria-hidden="true">┤</span>
        </div>
        <AvisoConteudo area={["perfil", "config", "secao"]} />
        <div className="panel entry">
          <div className="entry-main">
            <FichaOperador ficha={ficha} onRetrato={() => setRetrato(true)} />
            <p className="prompt">
              <span className="p">pedro@nettotech</span>:~$ {typed}<span className="cursor" aria-hidden="true"></span>
            </p>
            <h1 className="name"><span>PEDRO</span>{" "}<em>NETTO</em></h1>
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
        {typeof ImageModal !== "undefined" && (
          <ImageModal aberto={retrato} onClose={fecharRetrato} title="operador.jpg — P.NETTO"
            src="assets/operador-steampunk.jpg" />
        )}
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

Object.assign(window, { Engrenagens, TituloPoster, TopBar, MetaBar, SecHead, EntryCard, BustoAmpliado, Hobbies, Ext, BUILD_DATE, Relatorio,
  ThemeToggle, useTheme, applyTheme, getTheme, Boot, AvisoConteudo, LimiteErro,
  numeroDaSecao, rotuloDoIndice });
