/* global React, SecHead, Ext, AvisoConteudo, CONFIG, MD, CONTACTS, EXPERIENCES, EDUCACAO */
const { useState, useEffect, useRef, useCallback } = React;

// =========================================================
// EXPERIÊNCIAS
// Logos jpeg trocadas por iniciais em caixa 1px — foto colorida
// destoava da paleta e cada logo era um request a mais.
// =========================================================
// EXPERIENCES e EDUCACAO vêm de conteudo.xlsx (abas "experiencia" e
// "educacao"). `past` é derivado de `fim` preenchido, não é coluna.

const Experience = () => {
  const [all, setAll] = useState(false);
  // O modal pertence a quem o usa. Antes ele era montado lá no
  // term-app.jsx e alcançado por window.__openImageModal — se aquele
  // arquivo viesse do cache sem o <ImageModal />, a foto aparecia e o
  // clique não fazia nada, sem erro nenhum. Estado local mata isso.
  const [zoom, setZoom] = useState(null);
  const closeZoom = useCallback(() => setZoom(null), []);
  const visible = all ? EXPERIENCES : EXPERIENCES.filter(e => !e.extra);
  const extras = EXPERIENCES.filter(e => e.extra).length;
  return (
    <section className="sec" id="experiencia" aria-labelledby="experiencia-h">
      <div className="wrap">
        <SecHead id="experiencia" />
        <AvisoConteudo area="experiencia" />
        <div className="exp-list">
          {visible.map((e, i) => (
            <div className={`exp${e.past ? " past" : ""}`} key={e.id}>
              <div className="exp-hd">
                <span className="exp-tag" aria-hidden="true">
                  {e.tag}
                  {/* a inicial fica atrás: se a logo falhar em carregar,
                      ela reaparece em vez de sobrar uma caixa vazia */}
                  {e.logo && <img src={e.logo} alt="" loading="lazy"
                    onError={ev => { ev.currentTarget.style.visibility = "hidden"; }} />}
                </span>
                <div style={{ minWidth: 0 }}>
                  <h3>{e.role}</h3>
                  <div className="co">{e.co} <span className="mono-dim">· {e.type}</span></div>
                  <div className="when">{e.when}{e.loc ? ` · ${e.loc}` : ""}</div>
                </div>
              </div>
              <ul className="bul">{e.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>
              {e.shot && (
                <button type="button" className="exp-shot"
                  onClick={() => setZoom({ src: e.shot, title: `${e.role} — ${e.co}` })}>
                  <img src={e.shot} alt={`Registro da experiência em ${e.co}`} loading="lazy" />
                  <span className="exp-shot-cap">
                    {e.shot.split("/").pop()} <span className="mono-dim">— clique p/ ampliar</span>
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
        {extras > 0 && (
          <button className="more" onClick={() => setAll(!all)} aria-expanded={all}>
            {all ? "── menos ──" : `── histórico completo (+${extras}) ──`}
          </button>
        )}
        <ImageModal src={zoom && zoom.src} title={zoom && zoom.title} onClose={closeZoom} />
      </div>
    </section>
  );
};

// =========================================================
// EDUCAÇÃO — sem a subseção "Plataformas de aprendizado"
// =========================================================
const Education = () => (
  <section className="sec" id="educacao" aria-labelledby="educacao-h">
    <div className="wrap">
      <SecHead id="educacao" />
      <AvisoConteudo area="educacao" />
      <div className="edu">
        {EDUCACAO.map(p => (
          <div className="panel" key={p.id}>
            <div className="panel-hd">
              <span className={`dot${p.status ? " on" : ""}`}></span>
              <span>{p.titulo}</span>
              {p.status && <span className="mono-dim" style={{ marginLeft: "auto" }}>{p.status}</span>}
            </div>
            <div className="panel-bd">
              {p.entradas.map((e, i) => (
                <React.Fragment key={e.tag + i}>
                  <div className="exp-hd" style={i ? { marginTop: 22 } : undefined}>
                    <span className="exp-tag" aria-hidden="true">{e.tag}</span>
                    <div style={{ minWidth: 0 }}>
                      <h3>{e.titulo}</h3>
                      <div className="co">{e.subtitulo}</div>
                      <div className="when">{e.quando}</div>
                    </div>
                  </div>
                  {e.itens.length > 0 && (
                    <ul className="bul">{e.itens.map((t, j) => <li key={j}>{t}</li>)}</ul>
                  )}
                  {e.texto && <p className="edu-p">{e.texto}</p>}
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

// =========================================================
// CONTATO — mantido depois do bloco de CV (não estava na lista
// de estrutura, mas remover perderia os canais do site atual)
// =========================================================
// CONTACTS vem de conteudo.xlsx (aba "contato").

const Contact = () => (
  <section className="sec" id="contato" aria-labelledby="contato-h">
    <div className="wrap">
      <SecHead id="contato" />
      <div className="panel">
        <div className="panel-hd"><span className="dot on"></span><span>canais abertos</span></div>
        <div className="panel-bd">
          <p style={{ margin: 0, fontSize: 13.5, maxWidth: "72ch" }}>{MD.rico(CONFIG.contato_p1)}</p>
          <p style={{ margin: "8px 0 0", fontSize: 13.5, color: "var(--ink-dim)", maxWidth: "72ch" }}>{MD.rico(CONFIG.contato_p2)}</p>
          <div className="contact-grid">
            {CONTACTS.map(c => (
              <a className="ct" key={c.u} href={c.u} target="_blank" rel="noopener noreferrer">
                <span className="g" aria-hidden="true">{c.g}</span>
                <span>{c.label}<br /><span className="d">{c.d}</span></span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  </section>
);

// =========================================================
// MODAL DE IMAGEM — controlado pelo pai (sem estado global).
// Usa as classes .imodal* que já existiam em terminal.css.
//
// Uso 1 (foto): <ImageModal src=… />, abre quando há src.
// Uso 2 (qualquer conteúdo, ex.: o busto 3D): <ImageModal aberto
// limpo>…</ImageModal>. `limpo` desliga o CRT da página inteira
// enquanto o modal está aberto (classe crt-off no <html>).
// =========================================================
const ImageModal = ({ src, title, onClose, aberto, limpo, children }) => {
  const open = aberto === undefined ? !!src : !!aberto;
  const closeRef = useRef(null);
  const lastFocus = useRef(null);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement;   // p/ devolver o foco ao fechar
    document.body.style.overflow = "hidden";
    if (limpo) document.documentElement.classList.add("crt-off");
    if (closeRef.current) closeRef.current.focus();
    const onKey = (ev) => { if (ev.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      if (limpo) document.documentElement.classList.remove("crt-off");
      // devolve o foco a quem abriu: sem isso o teclado volta ao topo
      // da página e a pessoa perde o lugar na lista de experiências
      const el = lastFocus.current;
      if (el && el.focus) el.focus();
    };
  }, [open, onClose, limpo]);

  return (
    <div className={`imodal${open ? " open" : ""}${limpo ? " limpo" : ""}`} aria-hidden={!open}>
      <button type="button" className="imodal-ov" onClick={onClose} tabIndex={-1} aria-label="Fechar imagem"></button>
      <div className="imodal-dg" role="dialog" aria-modal="true" aria-label={title || "Imagem ampliada"}>
        <div className="imodal-hd">
          <span>{title}</span>
          <button type="button" className="imodal-x" ref={closeRef} onClick={onClose}>[esc] fechar</button>
        </div>
        {/* conteúdo só existe aberto: o busto 3D não renderiza escondido */}
        {open && (children || (src && <img src={src} alt={title || "Imagem ampliada"} />))}
      </div>
    </div>
  );
};

Object.assign(window, { Experience, Education, Contact, ImageModal });
