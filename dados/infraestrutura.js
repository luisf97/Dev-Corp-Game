// Melhorias de infraestrutura. Valores iniciais e provisórios: ajuste aqui para balancear.
// baseCost e scaling: custo do próximo nível = baseCost × scaling^nível atual.
// bonusType: o que a melhoria altera.
//   quality    -> pontos de qualidade por nível (soma à qualidade base)
//   production -> fração de bônus de produção de linhas por nível (0.2 = +20%)
//   clicks     -> linhas extras por clique por nível
//   money      -> fração de bônus sobre a receita por nível (0.05 = +5%)
// Os ids são usados em state.servers. Não renomear os existentes, para não perder saves.
const QUALIDADE_BASE = 60;
const QUALIDADE_MAXIMA = 100;

const INFRAESTRUTURA = [
  { id: "ci", name: "CI/CD Pipeline", icon: "CI", effect: "+1 qualidade", baseCost: 350, scaling: 1.9, bonusType: "quality", bonusPerLevel: 1 },
  { id: "server", name: "Servidores cloud", icon: "VM", effect: "+20% linhas/s", baseCost: 1400, scaling: 2, bonusType: "production", bonusPerLevel: 0.2 },
  { id: "tests", name: "Suite de testes", icon: "TS", effect: "+3 qualidade", baseCost: 3200, scaling: 2.1, bonusType: "quality", bonusPerLevel: 3 },
  { id: "monitor", name: "Monitoramento de produção", icon: "MN", effect: "+2 qualidade", baseCost: 2500, scaling: 2, bonusType: "quality", bonusPerLevel: 2 },
  { id: "ide", name: "Licenças de IDE premium", icon: "ID", effect: "+1 linha por clique", baseCost: 500, scaling: 1.8, bonusType: "clicks", bonusPerLevel: 1 },
  { id: "review", name: "Ferramenta de code review", icon: "CR", effect: "+5% na receita", baseCost: 1800, scaling: 2, bonusType: "money", bonusPerLevel: 0.05 },
];
