/* global React, SecHead, Ext */
const { useState, useEffect, useRef, useCallback } = React;

// =========================================================
// [06] EXPERIÊNCIAS
// Logos jpeg trocadas por iniciais em caixa 1px — foto colorida
// destoava da paleta e cada logo era um request a mais.
// =========================================================
const EXPERIENCES = [
  { tag: "P", logo: "img/logo_paschoalotto.jpeg", shot: "img/ex_paschoalotto.jpeg",
    role: "Analista de Infraestrutura II", co: "Paschoalotto", type: "Tempo integral",
    when: "nov 2025 — atual", loc: "Bauru, SP · Híbrido",
    bullets: [
      "Lido em incidentes críticos via ServiceNow, coordenando comunicação entre times técnicos e diretoria em ambientes de alta disponibilidade.",
      "Conduzo Pedidos de Mudança (CHG) seguindo ITIL v4, programação de atualizações em massa via Checkpoint, plano de rollback, elevando a estabilidade do ambiente.",
      "Realizo troubleshooting avançado correlacionando logs e métricas em FortiGate, Elastic, ARIA e Grafana.",
      "Implementei automações em PowerShell e Python para provisionamento de usuários no AD e rotinas administrativas, economizando horas semanais de trabalho manual."
    ] },
  { tag: "P", logo: "img/logo_paschoalotto.jpeg",
    role: "Analista de Infraestrutura", co: "Paschoalotto", type: "Tempo integral",
    when: "abr 2025 — nov 2025", loc: "Bauru, SP", past: true,
    bullets: [
      "Gerenciei incidentes e requisições N1/N2 via ServiceNow, mantendo aderência ao SLA e satisfação do usuário final.",
      "Administrei Active Directory (usuários, grupos, GPOs, OUs) e Microsoft 365 (licenças, Exchange, Centro de Administração).",
      "Apoiei a gestão de políticas de FortiGate e o monitoramento de infraestrutura em Grafana, Elastic e ARIA.",
      "Capacitei usuários internos em ferramentas e processos, reduzindo recorrência de chamados."
    ] },
  { tag: "A", logo: "img/logo_attanotech.jpeg", shot: "img/ex_attanotech.jpeg",
    role: "Fundador & Gestor de Projetos", co: "AttanoTech", type: "Projeto pessoal",
    when: "mar 2025 — atual",
    bullets: [
      "Construí pipelines de CI/CD no GitHub Actions automatizando build, testes e deploy de aplicações em ambientes Docker.",
      "Desenvolvi automações em Python para monitoramento, geração de relatórios e rotinas de backup.",
      "Apliquei práticas ITIL e metodologia Scrum na gestão dos projetos, com versionamento e code review via Git/GitHub."
    ] },
  { extra: true, past: true, tag: "L", logo: "img/logo_linx.jpeg", shot: "img/ex_linx.jpeg",
    role: "Analista de Suporte Júnior", co: "Linx Sistemas", type: "Tempo integral",
    when: "set 2023 — abr 2025", loc: "Bauru, SP",
    bullets: [
      "Prestei suporte técnico especializado a sistemas ERP/PDV (Degust, Taste, Menew, Payhub) via Salesforce, com foco em SLA e atendimento omnichannel.",
      "Realizei diagnósticos e manutenções diretas em bancos Firebase e MongoDB, incluindo coleta e análise de logs.",
      "Configurei ambientes cliente/servidor e acesso remoto via LogMeIn Rescue e TeamViewer Tensor."
    ] },
  { extra: true, past: true, tag: "K2", logo: "img/logo_ks2.jpeg", shot: "img/ex_ks2.jpeg",
    role: "Analista de TI", co: "KS2 Soluções Empresariais", type: "Tempo integral",
    when: "jan 2023 — set 2023", loc: "Bauru, SP",
    bullets: [
      "Administrei usuários, grupos e permissões em Windows Server / Active Directory, além de gestão de ativos de TI.",
      "Atuei em suporte N1/N2 via GLPI, incluindo manutenção preventiva e corretiva de estações e rede.",
      "Gerenciei contas Microsoft 365 e backups PST via Veeam, garantindo continuidade operacional.",
      "Monitorei ativos e disponibilidade com Grafana, identificando prontamente falhas de hardware e software."
    ] }
];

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
        <SecHead n={6} id="experiencia" title="experiências" />
        <div className="exp-list">
          {visible.map((e, i) => (
            <div className={`exp${e.past ? " past" : ""}`} key={`${e.co}-${i}`}>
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
// [07] EDUCAÇÃO — sem a subseção "Plataformas de aprendizado"
// =========================================================
const Education = () => (
  <section className="sec" id="educacao" aria-labelledby="educacao-h">
    <div className="wrap">
      <SecHead n={7} id="educacao" title="educação" note="Formação acadêmica e cursos complementares com foco em redes, cloud e infraestrutura." />
      <div className="edu">
        <div className="panel">
          <div className="panel-hd"><span className="dot on"></span><span>educação formal</span><span className="mono-dim" style={{ marginLeft: "auto" }}>em curso</span></div>
          <div className="panel-bd">
            <div className="exp-hd">
              <span className="exp-tag" aria-hidden="true">F</span>
              <div style={{ minWidth: 0 }}>
                <h3>Faculdade de Tecnologia de Bauru</h3>
                <div className="co">Tecnólogo em Redes de Computadores</div>
                <div className="when">2024 — o momento</div>
              </div>
            </div>
            <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--ink-dim)", maxWidth: "76ch" }}>
              Formação ampla em infraestrutura e tecnologia, com fundamentos de redes, sistemas operacionais e organização de
              computadores. Inclui projetos práticos com servidores, Active Directory, programação e automação, além de noções
              de Administração e Inglês técnico para preparação profissional.
            </p>
          </div>
        </div>

        <div className="panel">
          <div className="panel-hd"><span className="dot"></span><span>cursos complementares</span></div>
          <div className="panel-bd">
            <div className="exp-hd">
              <span className="exp-tag" aria-hidden="true">C</span>
              <div style={{ minWidth: 0 }}>
                <h3>Trilha CCNA</h3>
                <div className="co">Cisco Networking Academy</div>
                <div className="when">dez 2023</div>
              </div>
            </div>
            <ul className="bul">
              <li><strong>Introduction to Networks</strong> <span className="m">18/12/2023</span></li>
              <li><strong>Switching, Routing, and Wireless Essentials</strong> <span className="m">18/12/2023</span></li>
              <li><strong>Enterprise Networking, Security, and Automation</strong> <span className="m">22/12/2023</span></li>
            </ul>
            <div className="exp-hd" style={{ marginTop: 22 }}>
              <span className="exp-tag" aria-hidden="true">A</span>
              <div style={{ minWidth: 0 }}>
                <h3>AWS Knowledge: Cloud Essentials</h3>
                <div className="co">Amazon Web Services</div>
                <div className="when">15/10/2024</div>
              </div>
            </div>
            <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--ink-dim)", maxWidth: "76ch" }}>
              Conquistei esta badge após desenvolver conhecimentos fundamentais sobre os principais conceitos de Cloud Computing
              na AWS. Durante o treinamento, aprofundei minha compreensão dos serviços essenciais de Computação, Armazenamento,
              Redes e Bancos de Dados. Também adquiri entendimento sobre segurança na nuvem, princípios de arquitetura AWS,
              modelos de precificação e planos de suporte, fortalecendo minha base técnica para atuar em ambientes cloud.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
);

// =========================================================
// CONTATO — mantido depois do bloco de CV (não estava na lista
// de estrutura, mas remover perderia os canais do site atual)
// =========================================================
const CONTACTS = [
  { g: "[wa]", label: "WhatsApp", d: "mensagem direta", u: "https://wa.me/5514996807057?text=Ol%C3%A1%20Pedro%2C%20vi%20seu%20site%20e%20gostaria%20de%20conversar." },
  { g: "[in]", label: "LinkedIn", d: "conexões & carreira", u: "https://www.linkedin.com/in/pedronettods" },
  { g: "[gh]", label: "GitHub", d: "código & projetos", u: "https://github.com/PedroNettoDs" },
  { g: "[yt]", label: "YouTube", d: "conteúdos & labs", u: "https://youtube.com/@MrNetto" },
  { g: "[ig]", label: "Instagram", d: "bastidores", u: "https://instagram.com/pedro.nettotech/" },
  { g: "[fb]", label: "Facebook", d: "página / perfil", u: "https://facebook.com/PedroNettoDs" }
];

const Contact = () => (
  <section className="sec" id="contato" aria-labelledby="contato-h">
    <div className="wrap">
      <SecHead n={8} id="contato" title="contato" />
      <div className="panel">
        <div className="panel-hd"><span className="dot on"></span><span>canais abertos</span></div>
        <div className="panel-bd">
          <p style={{ margin: 0, fontSize: 13.5, maxWidth: "72ch" }}>
            Quer saber como posso ser mais do que um funcionário e virar um <strong>investimento</strong> para a sua empresa?
            Então é só marcar uma conversa.
          </p>
          <p style={{ margin: "8px 0 0", fontSize: 13.5, color: "var(--ink-dim)", maxWidth: "72ch" }}>
            Mas só vale a pena se a sua empresa realmente <span className="acc">exalar tecnologia</span> — porque é isso que eu respiro.
          </p>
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
// =========================================================
const ImageModal = ({ src, title, onClose }) => {
  const open = !!src;
  const closeRef = useRef(null);
  const lastFocus = useRef(null);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement;   // p/ devolver o foco ao fechar
    document.body.style.overflow = "hidden";
    if (closeRef.current) closeRef.current.focus();
    const onKey = (ev) => { if (ev.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      // devolve o foco a quem abriu: sem isso o teclado volta ao topo
      // da página e a pessoa perde o lugar na lista de experiências
      const el = lastFocus.current;
      if (el && el.focus) el.focus();
    };
  }, [open, onClose]);

  return (
    <div className={`imodal${open ? " open" : ""}`} aria-hidden={!open}>
      <button type="button" className="imodal-ov" onClick={onClose} tabIndex={-1} aria-label="Fechar imagem"></button>
      <div className="imodal-dg" role="dialog" aria-modal="true" aria-label={title || "Imagem ampliada"}>
        <div className="imodal-hd">
          <span>{title}</span>
          <button type="button" className="imodal-x" ref={closeRef} onClick={onClose}>[esc] fechar</button>
        </div>
        {src && <img src={src} alt={title || "Imagem ampliada"} />}
      </div>
    </div>
  );
};

Object.assign(window, { Experience, Education, Contact, ImageModal });
