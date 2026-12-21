// Níveis (fases) da empresa. A posição no array é o número salvo em state.companyTier.
// Fase 0 é o freelancer (sem empresa). A fase 1 é alcançada ao fundar a empresa.
// employees: funcionários necessários para entrar na fase.
// maxEmployees: limite de funcionários enquanto a empresa está na fase. Igual ao requisito da fase seguinte.
// maxTeams: limite de equipes da fase (null = sem limite, a definir por fase).
const NIVEIS_EMPRESA = [
  { name: "Freelancer", reputation: 0, completedProjects: 0, employees: 0, maxEmployees: 0, totalEarned: 0, maxTeams: null },
  { name: "Estúdio Garagem", reputation: 70, completedProjects: 1, employees: 0, maxEmployees: 2, totalEarned: 300, maxTeams: null },
  { name: "Startup", reputation: 130, completedProjects: 3, employees: 2, maxEmployees: 5, totalEarned: 5000, maxTeams: null },
  { name: "Pequena Software House", reputation: 200, completedProjects: 5, employees: 5, maxEmployees: 10, totalEarned: 20000, maxTeams: null },
  { name: "Software House", reputation: 300, completedProjects: 6, employees: 10, maxEmployees: 20, totalEarned: 60000, maxTeams: null },
  { name: "Consultoria Tech", reputation: 500, completedProjects: 9, employees: 20, maxEmployees: 35, totalEarned: 150000, maxTeams: null },
  { name: "Potência Digital", reputation: 800, completedProjects: 12, employees: 35, maxEmployees: 60, totalEarned: 350000, maxTeams: null },
  { name: "Multinacional Tech", reputation: 1500, completedProjects: 18, employees: 60, maxEmployees: 100, totalEarned: 650000, maxTeams: null },
  { name: "Big Tech", reputation: 2500, completedProjects: 25, employees: 100, maxEmployees: 150, totalEarned: 1000000, maxTeams: null },
];
