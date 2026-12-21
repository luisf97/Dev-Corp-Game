// Tipos de funcionário (cargos). Chave = id do cargo.
const TIPOS_FUNCIONARIOS = {
  fundador: { id: "fundador", name: "Fundador (CEO)", icon: "CEO", baseCost: 0, salary: 0, unlock: 1, contratavel: false },
  intern: { id: "intern", name: "Estagiário", icon: "I", baseCost: 120, rate: 2, salary: 900, clickBonus: 0.1, nextRole: "junior", unlock: 1 },
  junior: { id: "junior", name: "Dev Junior", icon: "J", baseCost: 650, rate: 12, salary: 3000, clickBonus: 0.5, nextRole: "pleno", unlock: 1 },
  pleno: { id: "pleno", name: "Dev Pleno", icon: "P", baseCost: 1800, rate: 30, salary: 6000, clickBonus: 1, nextRole: "senior", unlock: 1 },
  senior: { id: "senior", name: "Dev Senior", icon: "S", baseCost: 2800, rate: 55, salary: 10000, clickBonus: 2, unlock: 2 },
  designer: { id: "designer", name: "Designer Jr", icon: "D", baseCost: 2200, salary: 2300, moneyBonus: 0.05, nextRole: "designer_pleno", unlock: 1 },
  designer_pleno: { id: "designer_pleno", name: "Designer Pleno", icon: "DP", baseCost: 4000, salary: 4800, moneyBonus: 0.1, nextRole: "designer_senior", unlock: 2 },
  designer_senior: { id: "designer_senior", name: "Designer Senior", icon: "DS", baseCost: 6000, salary: 8000, moneyBonus: 0.15, unlock: 3 },
  analista: { id: "analista", name: "Analista de Requisitos", icon: "AR", baseCost: 1800, salary: 2500, teamBonus: 0.05, unlock: 2 },
  qa: { id: "qa", name: "QA / Tester", icon: "QA", baseCost: 900, rate: 6, salary: 2000, unlock: 2 },
  devops: { id: "devops", name: "DevOps", icon: "DO", baseCost: 3500, rate: 25, salary: 7000, teamBonus: 0.05, unlock: 3 },
  gerente: { id: "gerente", name: "Gerente de Projetos", icon: "GP", baseCost: 5000, salary: 9000, teamBonus: 0.08, unlock: 4 },
  techlead: { id: "techlead", name: "Tech Lead", icon: "TL", baseCost: 7000, rate: 40, salary: 14000, teamBonus: 0.1, unlock: 4 },
};
