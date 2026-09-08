/* global React, ReactDOM, TopBar, MetaBar, EntryCard, Hobbies, Projects, Skills, Certs, Experience, Education, Contact, BUILD_DATE */

const Footer = () => (
  <footer className="foot">
    <div className="foot-in">
      <span className="sig">pedro netto · infraestrutura &amp; automação</span>
      <span>build {BUILD_DATE}</span>
      <span>sem cookies · sem tracker · sem analytics</span>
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

const App = () => (
  <>
    <a className="skip" href="#projetos">pular para o conteúdo</a>
    <TopBar />
    <MetaBar />
    <main>
      <EntryCard />
      <Hobbies />
      <Projects />
      <Skills />
      <Certs />
      <Experience />
      <Education />
      <Contact />
    </main>
    <Footer />
  </>
);

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
