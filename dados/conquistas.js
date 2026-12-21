// Conquistas do jogo. Chave = id da conquista.
// metric: empresa_criada | projetos_concluidos | contratacoes | linhas | promocoes | nivel_empresa
// target: valor mínimo da métrica. Para nivel_empresa, é o índice do nível em NIVEIS_EMPRESA.
const CONQUISTAS = {
  "empresa-criada": { id: "empresa-criada", name: "Empreendedor", description: "Crie sua empresa.", metric: "empresa_criada", target: 1 },

  "projetos-1": { id: "projetos-1", name: "Primeira entrega", description: "Finalize 1 projeto.", metric: "projetos_concluidos", target: 1 },
  "projetos-5": { id: "projetos-5", name: "Em ritmo", description: "Finalize 5 projetos.", metric: "projetos_concluidos", target: 5 },
  "projetos-10": { id: "projetos-10", name: "Portfólio", description: "Finalize 10 projetos.", metric: "projetos_concluidos", target: 10 },
  "projetos-20": { id: "projetos-20", name: "Reputação sólida", description: "Finalize 20 projetos.", metric: "projetos_concluidos", target: 20 },
  "projetos-30": { id: "projetos-30", name: "Fábrica de software", description: "Finalize 30 projetos.", metric: "projetos_concluidos", target: 30 },
  "projetos-50": { id: "projetos-50", name: "Veterano", description: "Finalize 50 projetos.", metric: "projetos_concluidos", target: 50 },
  "projetos-100": { id: "projetos-100", name: "Lenda dos contratos", description: "Finalize 100 projetos.", metric: "projetos_concluidos", target: 100 },

  "contratacoes-1": { id: "contratacoes-1", name: "Primeiro funcionário", description: "Contrate 1 funcionário.", metric: "contratacoes", target: 1 },
  "contratacoes-5": { id: "contratacoes-5", name: "Time começando", description: "Contrate 5 funcionários.", metric: "contratacoes", target: 5 },
  "contratacoes-10": { id: "contratacoes-10", name: "Equipe formada", description: "Contrate 10 funcionários.", metric: "contratacoes", target: 10 },
  "contratacoes-20": { id: "contratacoes-20", name: "Recursos humanos", description: "Contrate 20 funcionários.", metric: "contratacoes", target: 20 },
  "contratacoes-30": { id: "contratacoes-30", name: "Departamento grande", description: "Contrate 30 funcionários.", metric: "contratacoes", target: 30 },
  "contratacoes-50": { id: "contratacoes-50", name: "Grande contratador", description: "Contrate 50 funcionários.", metric: "contratacoes", target: 50 },

  "linhas-100": { id: "linhas-100", name: "Primeiras linhas", description: "Escreva 100 linhas.", metric: "linhas", target: 100 },
  "linhas-200": { id: "linhas-200", name: "Pegando o jeito", description: "Escreva 200 linhas.", metric: "linhas", target: 200 },
  "linhas-400": { id: "linhas-400", name: "Mão na massa", description: "Escreva 400 linhas.", metric: "linhas", target: 400 },
  "linhas-500": { id: "linhas-500", name: "Código em série", description: "Escreva 500 linhas.", metric: "linhas", target: 500 },
  "linhas-700": { id: "linhas-700", name: "Teclado quente", description: "Escreva 700 linhas.", metric: "linhas", target: 700 },
  "linhas-1000": { id: "linhas-1000", name: "Milhar de linhas", description: "Escreva 1000 linhas.", metric: "linhas", target: 1000 },
  "linhas-2000": { id: "linhas-2000", name: "Codificador incansável", description: "Escreva 2000 linhas.", metric: "linhas", target: 2000 },
  "linhas-5000": { id: "linhas-5000", name: "Máquina de código", description: "Escreva 5000 linhas.", metric: "linhas", target: 5000 },

  "promocoes-1": { id: "promocoes-1", name: "Primeira promoção", description: "Promova 1 funcionário.", metric: "promocoes", target: 1 },
  "promocoes-5": { id: "promocoes-5", name: "Plano de carreira", description: "Promova 5 funcionários.", metric: "promocoes", target: 5 },
  "promocoes-10": { id: "promocoes-10", name: "Escola de talentos", description: "Promova 10 funcionários.", metric: "promocoes", target: 10 },

  "nivel-1": { id: "nivel-1", name: "Saindo da garagem", description: "Alcance o nível Estúdio Garagem.", metric: "nivel_empresa", target: 1 },
  "nivel-2": { id: "nivel-2", name: "Startup", description: "Alcance o nível Startup.", metric: "nivel_empresa", target: 2 },
  "nivel-3": { id: "nivel-3", name: "Software House à vista", description: "Alcance o nível Pequena Software House.", metric: "nivel_empresa", target: 3 },
  "nivel-4": { id: "nivel-4", name: "Software House", description: "Alcance o nível Software House.", metric: "nivel_empresa", target: 4 },
  "nivel-5": { id: "nivel-5", name: "Consultoria", description: "Alcance o nível Consultoria Tech.", metric: "nivel_empresa", target: 5 },
  "nivel-6": { id: "nivel-6", name: "Potência", description: "Alcance o nível Potência Digital.", metric: "nivel_empresa", target: 6 },
  "nivel-7": { id: "nivel-7", name: "Multinacional", description: "Alcance o nível Multinacional Tech.", metric: "nivel_empresa", target: 7 },
  "nivel-8": { id: "nivel-8", name: "Big Tech", description: "Alcance o nível Big Tech.", metric: "nivel_empresa", target: 8 },
};
