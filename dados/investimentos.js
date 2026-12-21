// Valores de investimento: ajuste aqui para balancear. Os valores são iniciais e provisórios.
// minTier é o índice da fase da empresa em dados/niveis-empresa.js.
// monthlyRange: parcela mensal (R$). monthsRange: duração do contrato (meses).
// clauseChance: chance de a oferta pedir a entrega de um projeto específico.
// breachRate: fração do saldo restante cobrada como multa ao cancelar ou quebrar a cláusula.
// advanceRate: fração do total paga na hora se o adiantamento for escolhido.
// advanceDiscount: desconto sobre o total quando há adiantamento.
// shareBonus: acréscimo sobre o total quando há participação nos lucros.
// profitShare: fração da receita de cada projeto entregue que vai para o investidor.
// offerDays: quantos dias a oferta fica disponível antes de expirar.
const INVESTIDORES = {
  anjo: {
    id: "anjo",
    name: "Investidor-anjo",
    icon: "A",
    description: "Pessoa física que aposta pouco no começo.",
    minTier: 1,
    monthlyRange: [300, 600],
    monthsRange: [4, 6],
    clauseChance: 0,
    breachRate: 0.15,
    advanceRate: 0.3,
    advanceDiscount: 0.1,
    shareBonus: 0.25,
    profitShare: 0.1,
    offerDays: 8,
  },
  venture: {
    id: "venture",
    name: "Venture capital",
    icon: "V",
    description: "Fundo de capital de risco, com contratos de prazo médio.",
    minTier: 3,
    monthlyRange: [1200, 2000],
    monthsRange: [6, 9],
    clauseChance: 0.5,
    breachRate: 0.25,
    advanceRate: 0.3,
    advanceDiscount: 0.1,
    shareBonus: 0.25,
    profitShare: 0.15,
    offerDays: 10,
  },
  fundo: {
    id: "fundo",
    name: "Fundo de investimento",
    icon: "F",
    description: "Grande fundo de investimento, com contratos longos.",
    minTier: 5,
    monthlyRange: [4000, 7000],
    monthsRange: [9, 12],
    clauseChance: 1,
    breachRate: 0.35,
    advanceRate: 0.25,
    advanceDiscount: 0.12,
    shareBonus: 0.3,
    profitShare: 0.2,
    offerDays: 12,
  },
};

const REGRAS_INVESTIMENTO = {
  // Contratos ativos ao mesmo tempo.
  maxContratosAtivos: 3,
  // Ofertas aguardando resposta ao mesmo tempo.
  maxOfertasPendentes: 2,
  // Chance diária de surgir uma nova oferta (quando há empresa e fase compatível).
  chancePorDia: 0.08,
  // Dias extras após o prazo do projeto exigido para cumprir a cláusula.
  margemClausulaDias: 5,
};
