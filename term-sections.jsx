/* global React, SecHead, Ext, AvisoConteudo, CONFIG, PROJECTS, CERTS */
const { useState } = React;

// =========================================================
// [03] PROJETOS
// =========================================================
// PROJECTS e CERTS vêm de conteudo.xlsx (abas "projeto" e "certificado").
// Sem `const`: o identificador livre resolve pelo objeto global.

const Projects = () => {
  const [all, setAll] = useState(false);
  const corte = Number(CONFIG.projetos_visiveis) || 4;
  const visible = all ? PROJECTS : PROJECTS.slice(0, corte);
  return (
    <section className="sec" id="projetos" aria-labelledby="projetos-h">
      <div className="wrap">
        <SecHead n={3} id="projetos" />
        <AvisoConteudo area="projeto" />
        <div className="proj-list">
          {visible.map((p, i) => (
            <article className="proj" key={p.id}>
              <div className="proj-top">
                <span className="g" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <h3>{p.name}</h3>
                <span className="tagx">{p.tag}</span>
              </div>
              <p>{p.desc}</p>
              <div className="stack" aria-label="Stack">
                {p.stack.map(s => <span key={s}>{s}</span>)}
              </div>
              <div className="proj-links">
                {p.links.map(l => (
                  <a key={l.u} href={l.u} target="_blank" rel="noopener noreferrer">{l.l}<Ext /></a>
                ))}
              </div>
            </article>
          ))}
        </div>
        {PROJECTS.length > corte && (
          <button className="more" onClick={() => setAll(!all)} aria-expanded={all}>
            {all ? "── menos ──" : `── mais (+${PROJECTS.length - corte}) ──`}
          </button>
        )}
      </div>
    </section>
  );
};

// =========================================================
// [05] CERTIFICADOS
// =========================================================
const fmtDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

const Certs = () => (
  <section className="sec" id="certificados" aria-labelledby="certificados-h">
    <div className="wrap">
      <SecHead n={5} id="certificados" />
      <AvisoConteudo area="certificado" />
      <div className="cert-list">
        {CERTS.map(c => (
          <div className="cert" key={c.url}>
            <div className="cert-badge"><img src={c.img} alt="" loading="lazy" /></div>
            <div className="cert-b">
              <h3>{c.title}</h3>
              <div className="meta"><span className="k">{c.issuer}</span> · {c.kind} · emitido {fmtDate(c.date)}</div>
            </div>
            <a className="cert-v" href={c.url} target="_blank" rel="noopener noreferrer">verificar<Ext /></a>
          </div>
        ))}
      </div>
    </div>
  </section>
);

// Skills agora vive em term-graph.jsx (grafo de conhecimento)
Object.assign(window, { Projects, Certs });
