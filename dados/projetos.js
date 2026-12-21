// Projetos disponíveis. Chave = id do projeto.
// scope "individual": progride com os cliques do jogador.
// scope "team": progride com a produção da equipe escolhida (exige empresa).
// deadline: dias de prazo, contados a partir do aceite do contrato.
const PROJETOS = {
  landing: { id: "landing", name: "Landing page", icon: "LP", scope: "individual", cost: 80, lines: 20, reward: 180, reputation: 8, deadline: 12 },
  api: { id: "api", name: "API REST", icon: "API", scope: "individual", cost: 500, lines: 1800, reward: 900, reputation: 25, deadline: 24 },
  app: { id: "app", name: "Aplicativo web", icon: "APP", scope: "team", cost: 2200, lines: 8500, reward: 4200, reputation: 90, deadline: 42 },
  saas: { id: "saas", name: "Plataforma SaaS", icon: "SaaS", scope: "team", cost: 9000, lines: 35000, reward: 18000, reputation: 320, deadline: 75 },
  blog: { id: "blog", name: "Blog pessoal", icon: "BLG", scope: "individual", cost: 150, lines: 500, reward: 320, reputation: 12, deadline: 15 },
  sistema: { id: "sistema", name: "Sistema interno", icon: "SI", scope: "individual", cost: 1200, lines: 4200, reward: 2300, reputation: 45, deadline: 30 },
  loja: { id: "loja", name: "Loja virtual", icon: "LOJA", scope: "team", cost: 4000, lines: 15000, reward: 7600, reputation: 150, deadline: 50 },
  mobile: { id: "mobile", name: "Aplicativo mobile", icon: "MOB", scope: "team", cost: 6000, lines: 22000, reward: 11000, reputation: 200, deadline: 60 },
  bi: { id: "bi", name: "Painel de BI", icon: "BI", scope: "team", cost: 15000, lines: 60000, reward: 27000, reputation: 450, deadline: 90 },
  erp: { id: "erp", name: "Sistema ERP", icon: "ERP", scope: "team", cost: 40000, lines: 150000, reward: 72000, reputation: 1200, deadline: 150 },
};
