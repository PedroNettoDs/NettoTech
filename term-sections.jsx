/* global React, SecHead, Ext */
const { useState } = React;

// =========================================================
// [03] PROJETOS
// =========================================================
const PROJECTS = [
  { id: "matchnetto", tag: "IA / LLM", name: "MatchNetto",
    desc: "Analisador de compatibilidade vaga × candidato com IA. Recrutador cola a descrição da vaga e o sistema cruza currículo + evidências reais do GitHub via Claude, retornando score, pontos fortes, gaps e recomendação. Rodando em Cloudflare Worker com anti-bot via Turnstile.",
    stack: ["React", "Claude API", "Cloudflare Workers", "N8N", "Turnstile"],
    links: [{ l: "github", u: "https://github.com/PedroNettoDs/MatchNetto" }, { l: "demo (youtube)", u: "https://youtu.be/c0k6STmCDbI" }] },
  { id: "alfred", tag: "IA / LLM", name: "Alfred-Pennyworth",
    desc: "Assistente pessoal local com LLMs via Ollama, execução de comandos no host, pesquisa web autônoma e RAG via Knowledge Base. Integra vault Obsidian para memória persistente, eliminando dependência de APIs externas. Totalmente offline e privado.",
    stack: ["Python", "Ollama", "Docker", "RAG"],
    links: [{ l: "github", u: "https://github.com/PedroNettoDs/Alfred-Pennyworth" }] },
  { id: "briefing", tag: "IA / LLM", name: "Briefing de Notícias — LLM",
    desc: "Automatiza a curação diária de notícias em Markdown e áudio. Coleta de feeds RSS e SearXNG, agrupa por tema via clustering semântico, sintetiza com Ollama para gerar relatório estruturado e podcast. Economiza tempo no consumo de informações relevantes.",
    stack: ["Python", "Ollama", "Docker", "NLP"],
    links: [{ l: "github", u: "https://github.com/PedroNettoDs/Briefing-LLM" }] },
  { id: "submax", tag: "SaaS", name: "SubMAX",
    desc: "Plataforma SaaS multi-tenant de gerenciamento fitness com portais dedicados para personal trainer e aluno. Backend REST API com autenticação JWT isolada, integração WhatsApp, editor visual de rotinas com drag-and-drop, avaliações com 26 métricas antropométricas e execução de treino em tempo real. Hospedado em cloud com CI/CD automatizado.",
    stack: ["Django", "React", "TypeScript", "PostgreSQL", "CI/CD"],
    links: [{ l: "submax.com.br", u: "https://www.submax.com.br" }] },
  { id: "nfe", tag: "Automação", name: "NF-e Consolidator",
    desc: "Processa arquivos XML de NF-e em lote e gera planilhas consolidadas com extração automatizada de dados (chave, datas, CNPJ/CPF, valores). Reduz 80% do tempo de processamento manual, suportando até 100+ XMLs por execução.",
    stack: ["Python", "XML", "Tkinter", "Automation"],
    links: [{ l: "github", u: "https://github.com/PedroNettoDs/NF-e-Consolidator" }] },
  { id: "iac", tag: "Infraestrutura", name: "IaC de Fileserver",
    desc: "Infrastructure as Code para provisionamento automatizado de fileserver institucional. Reduz tempo de setup de 2 horas para 15 minutos, garante padronização, rastreabilidade e reprodutibilidade completa do ambiente. Desenvolvido para FATEC Bauru com Bash, Samba e GPO.",
    stack: ["Bash", "Samba", "GPO", "IaC"],
    links: [{ l: "github", u: "https://github.com/PedroNettoDs/IaC-Fileserver" }] },
  { id: "exchange", tag: "Automação", name: "Exchange Retention Manager",
    desc: "Automatiza políticas de retenção no Exchange Online com autenticação OAuth, validação de permissões e logs estruturados. Interface intuitiva com execução em menos de 15 minutos por caixa de correio. Garante conformidade e rastreabilidade em ambientes corporativos.",
    stack: ["Python", "Exchange Online", "PowerShell", "Automation"],
    links: [{ l: "github", u: "https://github.com/PedroNettoDs/Exchange-Retention-Manager" }] },
  { id: "wiki", tag: "Documentação", name: "Wiki NettoTech",
    desc: "Base de conhecimento pessoal com anotações, tutoriais e referências sobre Linux, redes, cloud e infraestrutura — escrita no dia a dia do aprendizado.",
    stack: ["Linux", "Redes", "Cloud", "Infraestrutura"],
    links: [{ l: "wiki.nettotech.com.br", u: "https://wiki.nettotech.com.br/" }] }
];

const Projects = () => {
  const [all, setAll] = useState(false);
  const visible = all ? PROJECTS : PROJECTS.slice(0, 4);
  return (
    <section className="sec" id="projetos" aria-labelledby="projetos-h">
      <div className="wrap">
        <SecHead n={3} id="projetos" title="projetos" note="Projetos autorais com foco em automação, infraestrutura e documentação técnica." />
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
        {PROJECTS.length > 4 && (
          <button className="more" onClick={() => setAll(!all)} aria-expanded={all}>
            {all ? "── menos ──" : `── mais (+${PROJECTS.length - 4}) ──`}
          </button>
        )}
      </div>
    </section>
  );
};

// =========================================================
// [05] CERTIFICADOS
// =========================================================
const CERTS = [
  { kind: "Certificado", title: "CCNA: Introduction to Networks", issuer: "Cisco", date: "2023-12-18",
    img: "https://images.credly.com/size/340x340/images/70d71df5-f3dc-4380-9b9d-f22513a70417/CCNAITN__1_.png",
    url: "https://www.credly.com/badges/3dee7804-554c-4868-ba70-3f0d0a5bfea8" },
  { kind: "Certificado", title: "CCNA: Switching, Routing, and Wireless Essentials", issuer: "Cisco", date: "2023-12-18",
    img: "https://images.credly.com/size/340x340/images/f4ccdba9-dd65-4349-baad-8f05df116443/CCNASRWE__1_.png",
    url: "https://www.credly.com/badges/a6d10622-e238-4ddc-a47a-ecc6c7c61935" },
  { kind: "Certificado", title: "CCNA: Enterprise Networking, Security, and Automation", issuer: "Cisco", date: "2023-12-22",
    img: "https://images.credly.com/size/340x340/images/0a6d331e-8abf-4272-a949-33f754569a76/CCNAENSA__1_.png",
    url: "https://www.credly.com/badges/883eb270-a7eb-44cb-a0f3-19a1f8cfe019" },
  { kind: "Training Badge", title: "AWS Knowledge: Cloud Essentials", issuer: "Amazon Web Services Training and Certification", date: "2024-10-15",
    img: "https://images.credly.com/size/340x340/images/7cf036b0-c609-4378-a7be-9969e1dea7ab/blob",
    url: "https://www.credly.com/badges/eaa33ec3-74e7-4784-9e60-d1fd389f5b7f" },
  { kind: "Certificado", title: "Computer Network", issuer: "Huawei", date: "2024-10-14",
    img: "https://images.credly.com/size/340x340/images/f0486748-58d5-468d-ab92-b7e85bed0517/image.png",
    url: "https://www.credly.com/badges/ac3bff27-909e-4aa5-8c35-cb0b2fa37a23" },
  { kind: "Certificado", title: "IT Essentials", issuer: "Cisco", date: "2024-12-04",
    img: "https://images.credly.com/size/340x340/images/04e8034c-81f5-4f7f-ab23-e8b428c31ce9/ITE.png",
    url: "https://www.credly.com/badges/866df61a-2ab3-471e-80d3-f864148e6eab" }
];

const fmtDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
};

const Certs = () => (
  <section className="sec" id="certificados" aria-labelledby="certificados-h">
    <div className="wrap">
      <SecHead n={5} id="certificados" title="certificados" note="Formação contínua validada por certificações reconhecidas. Todas verificáveis no Credly." />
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
