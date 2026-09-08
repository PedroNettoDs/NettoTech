/* ==========================================================
   NETTOTECH — dados do grafo de competências
   Arquivo de DADOS puro: nenhum componente, nenhum React.
   Editar aqui não exige mexer em term-graph.jsx.

   Carregado como <script> comum (não text/babel), então roda
   antes dos componentes e expõe tudo em window.
   ========================================================== */

/* Categorias — a ordem aqui é a ordem dos chips de filtro.
   A COR de cada categoria mora em terminal.css, nas variáveis
   --cat-<id> (uma variante por tema, clara e escura). Ficou lá
   porque com dois temas seriam dois hex por categoria aqui, e o
   CSS já resolve a troca sozinho. Para recolorir, editar lá. */
const CATS = [
  { id: "so",     label: "Sistemas Operacionais" },
  { id: "rede",   label: "Redes" },
  { id: "cloud",  label: "Cloud" },
  { id: "devops", label: "Containers / DevOps" },
  { id: "lang",   label: "Linguagens" },
  { id: "obs",    label: "Observabilidade" },
  { id: "ia",     label: "IA / LLM" },
  { id: "proc",   label: "Processos" }
];

/* Níveis — 3 bastam, como pedido. `r` é o raio do nó em px
   (antes do zoom). A diferença precisa ser visível sem virar
   bolha: 9 / 6.5 / 4.5 lê bem em tela cheia e no mobile. */
const LEVELS = {
  core:     { label: "core",     r: 9,   desc: "uso diário, é onde eu resolvo problema sozinho" },
  solido:   { label: "sólido",   r: 6.5, desc: "uso recorrente em produção, com autonomia" },
  familiar: { label: "familiar", r: 4.5, desc: "já entreguei com isso, mas consulto documentação" }
};

/* Os 45 nós. `ctx` = "onde eu uso isso", 1–2 linhas, que é o que
   aparece no painel ao clicar. Sem isso o grafo seria bonito e
   igualmente mudo — que é justamente o problema da lista atual. */
const SKILL_NODES = [
  // ---- Sistemas Operacionais ----
  { id: "linux",           label: "Linux",                 cat: "so",     level: "core",     ctx: "Daily driver desde sempre. Todo o homelab roda em cima disso — Docker, Caddy, mesh VPN — e boa parte do troubleshooting no trabalho começa num shell." },
  { id: "ubuntu",          label: "Ubuntu",                cat: "so",     level: "solido",   ctx: "Base da maioria dos meus servidores e VPS. É o que eu uso quando quero previsibilidade de pacote e ciclo de LTS." },
  { id: "kubuntu",         label: "Kubuntu",               cat: "so",     level: "solido",   ctx: "Minha estação de trabalho. KDE configurado no detalhe e aquele ritual eterno de nunca ficar pronto." },
  { id: "debian",          label: "Debian",                cat: "so",     level: "solido",   ctx: "Escolha padrão para container base e serviço que precisa ficar de pé sem surpresa." },
  { id: "windows-server",  label: "Windows Server",        cat: "so",     level: "solido",   ctx: "Ambiente corporativo na Paschoalotto e na KS2: papéis de servidor, file server e a camada onde vive o Active Directory." },
  { id: "active-directory",label: "Active Directory",      cat: "so",     level: "core",     ctx: "Administração diária de usuários, grupos e OUs. Provisionamento que eu automatizei em PowerShell para não fazer na mão." },
  { id: "gpos",            label: "GPOs",                  cat: "so",     level: "solido",   ctx: "Políticas de máquina e usuário para padronizar o parque — inclusive no IaC de fileserver que fiz para a FATEC." },

  // ---- Redes ----
  { id: "tcpip",           label: "TCP/IP",                cat: "rede",   level: "solido",   ctx: "Fundamento de todo troubleshooting de rede. Sem ler um traço de pacote direito, o resto é chute." },
  { id: "ccna",            label: "CCNAv7",                cat: "rede",   level: "solido",   ctx: "Trilha completa da Cisco (ITN, SRWE, ENSA) concluída em 2023. É a base formal por trás do que eu faço em rede." },
  { id: "vpn",             label: "VPN",                   cat: "rede",   level: "solido",   ctx: "Acesso remoto corporativo via FortiGate e mesh VPN no homelab para alcançar meus serviços de qualquer lugar." },
  { id: "fortigate",       label: "FortiGate",             cat: "rede",   level: "core",     ctx: "Políticas de firewall, regras de acesso e análise de log. É o primeiro lugar que eu abro quando algo 'não conecta'." },
  { id: "firewall",        label: "Firewall",              cat: "rede",   level: "solido",   ctx: "Desenho e revisão de regras — o que abre, para quem, por quanto tempo. Segurança começa por aqui." },
  { id: "governanca",      label: "Governança de acessos", cat: "rede",   level: "solido",   ctx: "Quem pode o quê, e por quê. Revisão de permissão e desligamento tratados como processo, não como favor." },
  { id: "ssh",             label: "SSH",                   cat: "rede",   level: "solido",   ctx: "A porta de entrada de tudo que eu administro remotamente. Chave, config e túnel." },
  { id: "ftp",             label: "FTP",                   cat: "rede",   level: "familiar", ctx: "Transferência em integrações legadas — aparece pouco, mas quando aparece precisa funcionar." },

  // ---- Cloud ----
  { id: "aws",             label: "AWS",                   cat: "cloud",  level: "solido",   ctx: "Computação, armazenamento e rede na prática, com o Cloud Practitioner como base formal por trás." },
  { id: "aws-ccp",         label: "AWS Cloud Practitioner",cat: "cloud",  level: "solido",   ctx: "Certificação de 2024. Consolidou arquitetura, modelo de precificação e segurança na nuvem." },
  { id: "vps",             label: "VPS",                   cat: "cloud",  level: "solido",   ctx: "Onde hospedo projetos autorais e parte do laboratório. Provisionar, endurecer e monitorar." },
  { id: "hyperv",          label: "Hyper-V",               cat: "cloud",  level: "familiar", ctx: "Virtualização em ambiente Microsoft — laboratório e workload legado sobre Windows Server." },
  { id: "m365",            label: "Microsoft 365",         cat: "cloud",  level: "core",     ctx: "Licenciamento, Centro de Administração e suporte ao usuário final. Rotina desde a KS2." },
  { id: "exchange",        label: "Exchange Online",       cat: "cloud",  level: "solido",   ctx: "Caixas, permissões e políticas de retenção — que virei automação em Python no Exchange Retention Manager." },

  // ---- Containers / DevOps ----
  { id: "docker",          label: "Docker",                cat: "devops", level: "core",     ctx: "Tudo no homelab é container: Jellyfin, Nextcloud, AdGuard, SearXNG, Caddy. Também empacota meus projetos de IA." },
  { id: "kubernetes",      label: "Kubernetes",            cat: "devops", level: "familiar", ctx: "Estudo e laboratório. Entendo o modelo e me viro, mas ainda não operei cluster em produção." },
  { id: "iac",             label: "IaC",                   cat: "devops", level: "solido",   ctx: "Infra descrita em código: o fileserver da FATEC saiu de 2h de setup manual para 15 minutos reprodutíveis." },
  { id: "github-actions",  label: "GitHub Actions",        cat: "devops", level: "core",     ctx: "Pipelines de build, teste e deploy dos meus projetos e da AttanoTech. Deploy que não depende de mim lembrar do passo." },
  { id: "git",             label: "Git / GitHub",          cat: "devops", level: "solido",   ctx: "Versionamento e code review em tudo que escrevo. Se não está no repositório, não existe." },
  { id: "btd",             label: "Build · Test · Deploy", cat: "devops", level: "solido",   ctx: "O ciclo que os pipelines automatizam — com rollback pensado antes, não depois." },

  // ---- Linguagens ----
  { id: "python",          label: "Python",                cat: "lang",   level: "core",     ctx: "Minha ferramenta principal de automação: NF-e Consolidator, Exchange Retention Manager, Alfred e o briefing de notícias." },
  { id: "bash",            label: "Bash",                  cat: "lang",   level: "core",     ctx: "Cola de tudo em Linux: provisionamento, rotina de backup e o IaC de fileserver inteiro." },
  { id: "powershell",      label: "PowerShell",            cat: "lang",   level: "solido",   ctx: "Automação do lado Microsoft — provisionamento no AD e rotinas administrativas que economizam horas por semana." },

  // ---- Observabilidade ----
  { id: "grafana",         label: "Grafana",               cat: "obs",    level: "core",     ctx: "Painel onde eu correlaciono métrica com incidente. Uso desde a KS2 para pegar falha de hardware antes do usuário ligar." },
  { id: "elastic",         label: "Elastic",               cat: "obs",    level: "solido",   ctx: "Busca e correlação de log em volume — o passo seguinte quando o painel mostra que algo está errado, mas não o quê." },
  { id: "aria",            label: "ARIA",                  cat: "obs",    level: "familiar", ctx: "Monitoramento de rede no stack da Paschoalotto, junto de FortiGate e Elastic." },
  { id: "logs",            label: "Logs & métricas",       cat: "obs",    level: "solido",   ctx: "A matéria-prima do troubleshooting avançado: ler, correlacionar e chegar na causa raiz em vez do sintoma." },
  { id: "monitoramento",   label: "Monitoramento",         cat: "obs",    level: "solido",   ctx: "Disponibilidade de ativo e serviço, com alerta que chega antes da reclamação." },
  { id: "backup",          label: "Backup",                cat: "obs",    level: "solido",   ctx: "Rotina automatizada e — a parte que gente esquece — restauração testada. Backup que não restaura não é backup." },

  // ---- IA / LLM ----
  { id: "ollama",          label: "Ollama",                cat: "ia",     level: "solido",   ctx: "LLM rodando local no meu hardware. Base do Alfred e do briefing diário, sem depender de API externa." },
  { id: "rag",             label: "RAG",                   cat: "ia",     level: "familiar", ctx: "Recuperação sobre base própria: o Alfred consulta meu vault do Obsidian como memória persistente." },
  { id: "agentes-ia",      label: "Agentes de IA",         cat: "ia",     level: "solido",   ctx: "Agentes que executam de verdade — comando no host, pesquisa web autônoma e decisão sobre ferramenta." },
  { id: "automacoes-ia",   label: "Automações com IA",     cat: "ia",     level: "solido",   ctx: "IA acoplada a processo real: o MatchNetto cruza vaga, currículo e evidência de GitHub e devolve score." },

  // ---- Processos ----
  { id: "itil",            label: "ITIL v4",               cat: "proc",   level: "core",     ctx: "O vocabulário do dia a dia em infraestrutura: incidente, requisição, problema e mudança com rastro." },
  { id: "scrum",           label: "Scrum",                 cat: "proc",   level: "familiar", ctx: "Condução dos projetos da AttanoTech em ciclo curto, com entrega revisável." },
  { id: "jira",            label: "Jira",                  cat: "proc",   level: "solido",   ctx: "Backlog e acompanhamento de sprint nos projetos onde a régua é entrega, não chamado." },
  { id: "servicenow",      label: "ServiceNow",            cat: "proc",   level: "core",     ctx: "Onde eu vivo em incidente crítico: registro, comunicação entre time técnico e diretoria, e aderência a SLA." },
  { id: "chg",             label: "CHG",                   cat: "proc",   level: "solido",   ctx: "Pedido de mudança fim a fim: janela, plano de rollback e atualização em massa via Checkpoint." }
];

/* Arestas — relação que existe NA PRÁTICA, não "tudo com tudo".
   Cada par foi escolhido porque as duas coisas aparecem juntas no
   mesmo trabalho. As ligações entre categorias diferentes são as
   mais importantes: são elas que impedem o grafo de virar 8 ilhas
   soltas e que contam a história de como as áreas se conectam. */
const SKILL_EDGES = [
  // Sistemas Operacionais — família Linux
  ["linux", "ubuntu"], ["linux", "debian"], ["ubuntu", "kubuntu"], ["ubuntu", "debian"],
  // Sistemas Operacionais — mundo Microsoft
  ["windows-server", "active-directory"], ["active-directory", "gpos"], ["windows-server", "gpos"],
  ["windows-server", "hyperv"],
  ["active-directory", "governanca"],

  // Redes
  ["tcpip", "ccna"], ["tcpip", "vpn"], ["tcpip", "firewall"], ["tcpip", "ssh"], ["tcpip", "ftp"],
  ["ccna", "firewall"], ["firewall", "fortigate"], ["fortigate", "vpn"], ["governanca", "vpn"],

  // Cloud
  ["aws", "aws-ccp"], ["aws", "vps"], ["m365", "exchange"], ["hyperv", "vps"],

  // DevOps
  ["docker", "kubernetes"], ["docker", "iac"], ["docker", "btd"],
  ["git", "github-actions"], ["github-actions", "btd"], ["github-actions", "docker"],
  ["iac", "btd"],

  // Linguagens
  ["python", "bash"], ["bash", "powershell"],

  // Observabilidade
  ["grafana", "logs"], ["elastic", "logs"], ["aria", "logs"],
  ["monitoramento", "grafana"], ["monitoramento", "logs"], ["monitoramento", "elastic"],
  ["backup", "monitoramento"], ["grafana", "elastic"],

  // IA / LLM
  ["ollama", "rag"], ["ollama", "agentes-ia"], ["rag", "agentes-ia"], ["agentes-ia", "automacoes-ia"],

  // Processos
  ["itil", "chg"], ["itil", "servicenow"], ["servicenow", "chg"], ["servicenow", "jira"], ["scrum", "jira"],

  // ---- Pontes entre categorias (o que faz o grafo ter história) ----
  ["linux", "bash"],              // so   <-> lang
  ["bash", "ssh"],                // lang <-> rede
  ["linux", "ssh"],               // so   <-> rede
  ["linux", "docker"],            // so   <-> devops
  ["linux", "vps"],               // so   <-> cloud
  ["active-directory", "powershell"], // so <-> lang
  ["exchange", "powershell"],     // cloud<-> lang
  ["m365", "active-directory"],   // cloud<-> so
  ["aws", "iac"],                 // cloud<-> devops
  ["vps", "docker"],              // cloud<-> devops
  ["vps", "ssh"],                 // cloud<-> rede
  ["iac", "bash"],                // devops<-> lang
  ["git", "python"],              // devops<-> lang
  ["aws", "backup"],              // cloud<-> obs
  ["fortigate", "logs"],          // rede <-> obs
  ["itil", "monitoramento"],      // proc <-> obs
  ["servicenow", "governanca"],   // proc <-> rede
  ["chg", "btd"],                 // proc <-> devops
  ["python", "ollama"],           // lang <-> ia
  ["python", "automacoes-ia"],    // lang <-> ia
  ["ollama", "docker"],           // ia   <-> devops
  ["gpos", "iac"]                 // so   <-> devops
];

Object.assign(window, { CATS, LEVELS, SKILL_NODES, SKILL_EDGES });
