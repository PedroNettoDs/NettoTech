/* global React, SecHead, Ext, AvisoConteudo, CONFIG, PROJECTS, CERTS, PostsBlog */
const { useState, useEffect, useRef } = React;

// Data ISO (AAAA-MM-DD) -> dd/mm/aaaa. Usada por certificados e posts.
// `T00:00:00` sem sufixo de fuso = meia-noite LOCAL, então os
// componentes da data não se deslocam.
const fmtDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

// =========================================================
// PROJETOS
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
        <SecHead id="projetos" />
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
// POSTS — do blog, não da planilha
//
// Único conteúdo do site que NÃO vem de conteudo.xlsx: é dado do
// Blogspot, buscado por JSONP (o feed não manda CORS). A planilha
// controla COMO a seção aparece — quantos posts, o link do blog —
// mas não O QUE ela mostra.
//
// Também é a única seção assíncrona, de propósito: a planilha é
// local e rápida; o blog é um terceiro, e não pode segurar a
// primeira pintura da página.
// =========================================================
const Posts = () => {
  const [estado, setEstado] = useState(() =>
    (window.PostsBlog && window.PostsBlog.pronto)
      ? { pronto: true, erro: window.PostsBlog.erro, posts: window.POSTS || [] }
      : { pronto: false, erro: null, posts: [] });
  const faixa = useRef(null);
  const [rolagem, setRolagem] = useState({ inicio: true, fim: false });

  useEffect(() => {
    if (estado.pronto) return;
    let vivo = true;
    // __postsPromise nunca rejeita: resolve com { posts, erro }
    Promise.resolve(window.__postsPromise).then((r) => {
      if (vivo) setEstado({ pronto: true, erro: (r && r.erro) || null, posts: (r && r.posts) || [] });
    });
    return () => { vivo = false; };
  }, []);

  // Não existe estado de "slide atual": a posição É o scrollLeft da faixa.
  // Isto só liga/desliga as setas nas pontas.
  const aoRolar = () => {
    const el = faixa.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setRolagem({ inicio: el.scrollLeft <= 2, fim: el.scrollLeft >= max - 2 });
  };
  useEffect(aoRolar, [estado.posts.length]);

  const deslizar = (dir) => {
    const el = faixa.current;
    if (!el) return;
    const card = el.querySelector(".proj");
    const passo = card ? card.getBoundingClientRect().width + 10 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * passo, behavior: "smooth" });
  };

  const blog = CONFIG.blog_url || (window.PostsBlog && window.PostsBlog.blog) || "";
  const semProtocolo = (u) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const posts = estado.posts;

  return (
    <section className="sec" id="posts" aria-labelledby="posts-h">
      <div className="wrap">
        <SecHead id="posts" />

        {!estado.pronto && (
          <p className="carregando" role="status">
            <span className="p">pedro@nettotech</span>:~$ curl blog/feed
            <span className="cursor" aria-hidden="true"></span>
          </p>
        )}

        {/* Falha do blog não usa <AvisoConteudo>: aquele lê Conteudo.erros,
            que é da planilha. Mesma marcação, origem diferente. */}
        {estado.pronto && estado.erro && (
          <div className="aviso" role="status">
            <div className="aviso-hd">
              <span className="dot" aria-hidden="true"></span>
              não deu para carregar os posts agora
            </div>
            <ul>
              <li>{estado.erro}</li>
              {blog && <li>As postagens seguem no ar em <a href={blog} target="_blank" rel="noopener noreferrer">{semProtocolo(blog)}<Ext /></a></li>}
            </ul>
          </div>
        )}

        {estado.pronto && !estado.erro && posts.length === 0 && (
          <p className="vazio">
            Nenhuma postagem ainda.{blog && <> Acompanhe em <a href={blog} target="_blank" rel="noopener noreferrer">{semProtocolo(blog)}<Ext /></a>.</>}
          </p>
        )}

        {posts.length > 0 && (
          <>
            <div className="carrossel-topo">
              <span className="mono-dim">{posts.length} posts · arraste ou use as setas</span>
              <span className="carrossel-nav">
                <button type="button" className="zbtn" onClick={() => deslizar(-1)}
                  disabled={rolagem.inicio} aria-label="Posts anteriores">◄</button>
                <button type="button" className="zbtn" onClick={() => deslizar(1)}
                  disabled={rolagem.fim} aria-label="Próximos posts">►</button>
              </span>
            </div>

            {/* Rolagem NATIVA com scroll-snap, não um slider reimplementado:
                arrastar no celular, trackpad, teclado e leitor de tela vêm
                de graça, e todos os cards ficam no DOM mesmo fora da vista. */}
            <div className="carrossel" ref={faixa} onScroll={aoRolar}
              role="region" aria-label="Postagens do blog" tabIndex={0}>
              {posts.map((p, i) => (
                <article className="proj" key={p.id}>
                  <div className="proj-top">
                    <span className="g" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    <h3>{p.titulo}</h3>
                    {p.data && <span className="tagx">{fmtDate(p.data)}</span>}
                  </div>
                  {p.resumo && <p>{p.resumo}</p>}
                  {p.rotulos.length > 0 && (
                    <div className="stack" aria-label="Rótulos">
                      {p.rotulos.map(r => <span key={r}>{r}</span>)}
                    </div>
                  )}
                  <div className="proj-links">
                    {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer">ler no blog<Ext /></a>}
                  </div>
                </article>
              ))}
            </div>

            {blog && (
              <a className="more" href={blog} target="_blank" rel="noopener noreferrer">
                ── ver todos no blog ↗ ──
              </a>
            )}
          </>
        )}
      </div>
    </section>
  );
};

// =========================================================
// CERTIFICADOS
// =========================================================
const Certs = () => (
  <section className="sec" id="certificados" aria-labelledby="certificados-h">
    <div className="wrap">
      <SecHead id="certificados" />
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
Object.assign(window, { Projects, Posts, Certs });
