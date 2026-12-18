# Dev Tycoon: Game Design Document

Versão atual: regras implementadas em `script.js`. Este documento descreve o estado atual e serve de base para as próximas mudanças.

## 1. Visão geral

Jogo idle/tycoon no navegador. O jogador escreve código manualmente, contrata funcionários, entrega projetos e faz a empresa crescer por fases. Toda a interface é em português (pt-BR).

## 2. Loop de jogo

- Tick a cada 250 ms. O tempo decorrido por tick é limitado a 5 s.
- Linhas, dinheiro, XP e folha de pagamento são atualizados em cada tick.
- Um "mês" do jogo dura 60 s (`GAME_MONTH_SECONDS`).

## 3. Recursos

| Recurso | Como ganha | Como gasta |
| --- | --- | --- |
| Capital (`money`) | Receita de linhas, projetos entregues | Contratações, servidores, projetos, folha |
| Reputação (`reputation`) | Projetos entregues | Requisito de fase da empresa |
| Crédito técnico (`tech`) | Fundar startup (prestígio) | Multiplicador permanente de produção |
| Linhas (`lines`) | Escrever código e equipe | Não gasta; é estatística |
| XP de funcionário | 1 XP por segundo | Vira nível |

## 4. Produção

- **Clique:** `linhas = (1 + soma dos clickBonus da equipe) × multiplicador de prestígio`.
- **Equipe (linhas/s):** soma por funcionário de
  `rate do cargo × (1 + (nível − 1) × 0,1) × (1 + 0,2 × nível de Servidores cloud + soma dos teamBonus) × (1 + 0,5 × crédito técnico)`.
- **Receita:** cada linha produzida rende `linhas × qualidade / 100`, multiplicada pelo bônus de dinheiro (`moneyBonus`) da equipe.
- **Qualidade:** `min(100, 100 + nível CI/CD + 3 × nível de Testes)`.

## 5. Cargos

Cada contratação custa `baseCost × scaling^(quantidade atual do cargo)`. Salários são pagos mensalmente.

| Cargo | Custo base | Escala | Linhas/s | Salário/mês | Bônus | Fase mínima | Promove para |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Estagiário | 120 | 1,35 | 2 | 25 | +0,1 linha por clique | Freelancer | Dev Junior |
| Dev Junior | 650 | 1,40 | 12 | 110 | +0,5 linha por clique | Freelancer | Dev Pleno |
| Dev Pleno | 1.800 | 1,42 | 30 | 220 | +1 linha por clique | Indie Studio | Dev Senior |
| Dev Senior | 2.800 | 1,45 | 55 | 420 | +2 linhas por clique | Startup | (topo da trilha) |
| Designer | 2.200 | 1,40 | 0 | 260 | +5% dinheiro (cada um) | Indie Studio | (nenhum) |
| Tech Lead | 7.000 | 1,50 | 40 | 700 | +10% linhas da equipe (cada um) | Software House | (nenhum) |

### Progressão de funcionários

- Cada funcionário ganha 1 XP por segundo. A cada 30 XP sobe 1 nível.
- No nível 10 o funcionário é promovido ao próximo cargo, com nível e XP zerados.
- Cargos sem próximo cargo continuam subindo de nível, sem promoção.

### Folha e demissão

- Folha mensal = soma dos salários de todos os funcionários. É descontada do capital a cada 60 s.
- Demitir não devolve dinheiro e não recupera o custo de contratação.
- A contratação só é possível com capital suficiente e cargo desbloqueado na fase atual.

## 6. Fases da empresa

Uma fase só avança quando **todos** os requisitos são atingidos ao mesmo tempo. Fases não voltam para trás.

| Fase | Reputação | Projetos concluídos | Funcionários | Ganhos totais |
| --- | --- | --- | --- | --- |
| Freelancer | 0 | 0 | 0 | 0 |
| Indie Studio | 30 | 1 | 2 | $300 |
| Startup | 100 | 3 | 5 | $3.000 |
| Software House | 300 | 6 | 10 | $15.000 |
| Empresa Consolidada | 800 | 12 | 18 | $80.000 |

A barra de progresso mostra o menor percentual entre os quatro requisitos da próxima fase.

## 7. Projetos

Contratos têm custo para iniciar. Enquanto ativos, recebem linhas de todas as fontes de produção, com ritmo `linhas × (0,45 + qualidade / 200)`.

| Projeto | Custo | Linhas | Recompensa | Reputação |
| --- | --- | --- | --- | --- |
| Landing page | $80 | 250 | $180 | +8 |
| API REST | $500 | 1.800 | $900 | +25 |
| Aplicativo web | $2.200 | 8.500 | $4.200 | +90 |
| Plataforma SaaS | $9.000 | 35.000 | $18.000 | +320 |

Ao concluir: recompensa × qualidade / 100 (com bônus de dinheiro), +reputação, +1 projeto concluído.

## 8. Servidores (melhorias)

| Servidor | Efeito | Custo base | Escala |
| --- | --- | --- | --- |
| CI/CD Pipeline | +1 qualidade por nível | 350 | 1,9 |
| Servidores cloud | +20% linhas da equipe por nível | 1.400 | 2,0 |
| Suite de testes | +3 qualidade por nível | 3.200 | 2,1 |

Custo do próximo nível = `custo base × escala^nível atual`.

## 9. Prestígio (fundar startup)

- Disponível quando a reputação é pelo menos 500.
- Crédito técnico ganho = `floor(√(reputação / 500))`.
- Reseta o progresso (capital, reputação, equipe, projetos, servidores, fase), mantendo apenas o crédito técnico.
- Cada crédito técnico dá +50% de produção permanente.

## 10. Persistência

- Estado salvo em `localStorage` na chave `dev-tycoon-state` a cada render.
- Saves antigos com contagem por cargo (`team`) são convertidos para a lista de funcionários.
- "Resetar progresso" apaga tudo, com confirmação.

## 11. Pontos em aberto

- **Duração dos projetos:** `duration` existe nas definições, mas não é usada. Decidir se o projeto deve ter prazo ou se o campo sai.
- **Capital negativo:** a folha pode deixar o capital abaixo de zero. Definir se isso bloqueia ações, gera dívida ou é permitido.
- **Designer e Tech Lead:** não produzem dinheiro diretamente; o Designer só multiplica receita. Confirmar se o Designer deve ter alguma produção própria.
- **Balanceamento:** o ritmo de XP (30 s por nível, ~5 min até o nível 10) e os requisitos de fase não foram testados em partida.
- **Persistência em banco:** modelo de dados em [MODELO_DE_DADOS.md](./MODELO_DE_DADOS.md). Falta escolher o banco e a API.

