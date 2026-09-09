/* global React, ReactDOM, TopBar, MetaBar, EntryCard, Hobbies, Projects, Skills, Certs, Posts, Experience, Education, Contact, BUILD_DATE, CONFIG, Boot, LimiteErro, Relatorio */

const Footer = () => (
  <footer className="foot">
    <div className="foot-in">
      <span className="sig">{CONFIG.rodape_assinatura}</span>
      <span>build {BUILD_DATE}</span>
      <span>{CONFIG.rodape_nota}</span>
      <span style={{ marginLeft: "auto" }}>
        <a href="#sobre">↑ topo</a>
      </span>
    </div>
    <div className="foot-in" style={{ paddingTop: 0 }}>
      <pre className="ascii" aria-hidden="true">{`┌─────────────────────────────────────────────┐
│  hosted on my own metal · powered by linux  │
└─────────────────────────────────────────────┘`}</pre>
    </div>
  </footer>
);

// Cada seção isolada: um erro que a validação não previu derruba
// só ela, não a árvore inteira (React 18 desmonta tudo por padrão).
const Secao = ({ area, children }) => <LimiteErro area={area}>{children}</LimiteErro>;

const App = () => (
  <>
    <a className="skip" href="#projetos">pular para o conteúdo</a>
    <LimiteErro area="navegação"><TopBar /></LimiteErro>
    <LimiteErro area="barra de status"><MetaBar /></LimiteErro>
    <main>
      <Secao area="perfil"><EntryCard /></Secao>
      {/* A ordem aqui precisa casar com a ordem da aba `secao`: o
          scrollspy percorre SECTIONS assumindo que é a ordem do DOM. */}
      <Secao area="posts"><Posts /></Secao>
      <Secao area="hobbie"><Hobbies /></Secao>
      <Secao area="projeto"><Projects /></Secao>
      <Secao area="competencia"><Skills /></Secao>
      <Secao area="certificado"><Certs /></Secao>
      <Secao area="experiencia"><Experience /></Secao>
      <Secao area="educacao"><Education /></Secao>
      <Secao area="contato"><Contact /></Secao>
    </main>
    <LimiteErro area="rodapé"><Footer /></LimiteErro>
  </>
);

// Rede de segurança para o caso extremo de o próprio conteudo-loader.js
// não carregar: sem isto, um identificador nunca atribuído lança
// ReferenceError e a página inteira fica em branco.
const GLOBAIS_DE_CONTEUDO = ["HOBBIES", "PROJECTS", "CERTS", "CONTACTS", "SOBRE", "RESUMO", "SECTIONS", "CATS", "SKILL_NODES", "SKILL_EDGES", "EXPERIENCES", "EDUCACAO"];
if (typeof window.__conteudoPromise === "undefined") {
  const msg = "conteudo-loader.js não carregou";
  window.Conteudo = window.Conteudo || { pronto: true, fatal: msg, erros: {}, avisos: [], contagens: {} };
  if (typeof window.CONFIG === "undefined") window.CONFIG = {};
  if (typeof window.SECOES === "undefined") window.SECOES = {};
  if (typeof window.LEVELS === "undefined") window.LEVELS = {};
  if (typeof window.BUILD_DATE === "undefined") window.BUILD_DATE = "";
  if (typeof window.CV_URL === "undefined") window.CV_URL = "";
  GLOBAIS_DE_CONTEUDO.forEach((k) => {
    if (typeof window[k] === "undefined") window[k] = [];
    const area = k.toLowerCase().replace(/s$/, "");
    if (!window.Conteudo.erros[area]) window.Conteudo.erros[area] = [msg];
  });
  window.__conteudoPromise = Promise.resolve();
}

// /?validar=1 troca o site pelo relatório da planilha
const querRelatorio = /[?&]validar=1(&|$)/.test(window.location.search);
const Raiz = () => (querRelatorio ? <Relatorio /> : <App />);

const root = ReactDOM.createRoot(document.getElementById("root"));
if (window.Conteudo && window.Conteudo.pronto) {
  root.render(<Raiz />);                      // já pronto: sem piscar o boot
} else {
  root.render(<Boot />);
  window.__conteudoPromise.then(() => root.render(<Raiz />));
}
