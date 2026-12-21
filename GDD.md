# DevCorp: Game Design Document

Versão atual: regras implementadas em `script.js`, com os dados na pasta `dados/`: `tipos-funcionarios.js` (cargos), `projetos.js` (projetos), `conquistas.js` (conquistas) e `niveis-empresa.js` (níveis da empresa). Este documento descreve o estado atual e serve de base para as próximas mudanças.

## 1. Visão geral

Jogo idle/tycoon no navegador. O jogador começa como freelancer, escreve código manualmente e entrega projetos individuais. Depois funda a empresa, contrata funcionários, organiza equipes e entrega projetos de equipe, fazendo a empresa crescer por fases. Toda a interface é em português (pt-BR). A moeda é o real (R$).

## 2. Loop de jogo

- Tick a cada 250 ms. O tempo decorrido por tick é limitado a 5 s.
- Linhas, dinheiro, XP e folha de pagamento são atualizados em cada tick.
- O tempo é um calendário a partir de 01/01/2027. Cada dia do jogo dura 5 s (`DAY_SECONDS`). O tempo só passa com o jogo aberto.

## 3. Recursos

| Recurso | Como ganha | Como gasta |
| --- | --- | --- |
| Capital (`money`) | Receita de linhas, projetos entregues | Contratações, servidores, projetos, folha |
| Reputação (`reputation`) | Projetos entregues | Requisito de fase da empresa |
| Linhas (`lines`) | Escrever código e equipe | Não gasta; é estatística |
| XP de funcionário | 1 XP por segundo | Vira nível |

## 4. Produção

- **Clique:** `linhas = 1 + soma dos clickBonus da equipe`.
- **Equipe (linhas/s):** soma por funcionário de
  `rate do cargo × (1 + (nível − 1) × 0,1) × (1 + 0,2 × nível de Servidores cloud + soma dos teamBonus)`.
- **Receita:** cada linha produzida rende `linhas × qualidade / 100`, multiplicada pelo bônus de dinheiro (`moneyBonus`) da equipe.
- **Qualidade:** `min(100, 100 + nível CI/CD + 3 × nível de Testes)`.
- **Projetos:** cliques alimentam os projetos individuais; a produção da equipe alimenta só os projetos de equipe; a produção de um funcionário delegado alimenta o projeto individual dele (seção 7). A produção de equipe continua gerando receita.

## 5. Cargos

Cada contratação custa o valor fixo do cargo (`baseCost`), independente de quantos funcionários daquele cargo já existem. Salários são pagos mensalmente em R$. Contratar exige empresa fundada (seção 6) e capital não negativo para pagar o custo; sem capital suficiente, o botão mostra "Capital insuficiente".

| Cargo | Custo fixo | Linhas/s | Salário mínimo/mês | Bônus | Fase mínima | Promove para |
| --- | --- | --- | --- | --- | --- | --- |
| Estagiário | 120 | 2 | R$ 900 | +0,1 linha por clique | Estúdio Garagem | Dev Junior |
| Dev Junior | 650 | 12 | R$ 3.000 | +0,5 linha por clique | Estúdio Garagem | Dev Pleno |
| Dev Pleno | 1.800 | 30 | R$ 6.000 | +1 linha por clique | Estúdio Garagem | Dev Senior |
| Dev Senior | 2.800 | 55 | R$ 10.000 | +2 linhas por clique | Startup | (topo da trilha) |
| Designer Jr | 2.200 | 0 | R$ 2.300 | +5% dinheiro (cada um) | Estúdio Garagem | Designer Pleno |
| Designer Pleno | 4.000 | 0 | R$ 4.800 | +10% dinheiro (cada um) | Startup | Designer Senior |
| Designer Senior | 6.000 | 0 | R$ 8.000 | +15% dinheiro (cada um) | Pequena Software House | (topo da trilha) |
| Analista de Requisitos | 1.800 | 0 | R$ 2.500 | +5% linhas da equipe (cada um) | Startup | (nenhum) |
| QA / Tester | 900 | 6 | R$ 2.000 | nenhum | Startup | (nenhum) |
| DevOps | 3.500 | 25 | R$ 7.000 | +5% linhas da equipe (cada um) | Pequena Software House | (nenhum) |
| Gerente de Projetos | 5.000 | 0 | R$ 9.000 | +8% linhas da equipe (cada um) | Software House | (nenhum) |
| Tech Lead | 7.000 | 40 | R$ 14.000 | +10% linhas da equipe (cada um) | Software House | (nenhum) |
| Fundador (CEO) | — | — | 0 | R$ 0 | nenhum | — | não contratável |

O Fundador (CEO) é o cargo do jogador. Ele aparece no status da empresa e não entra na lista de contratação nem na folha de pagamento. O nome do dono é definido quando um novo jogo for criado.

Ao ser promovido, o funcionário passa a ganhar o salário mínimo do novo cargo.

### Progressão de funcionários

- Cada funcionário ganha 1 XP por segundo. A cada 30 XP sobe 1 nível.
- No nível 10 o funcionário fica pronto para promoção e para de ganhar XP. Ele não sobe de cargo sozinho.
- O controlador (jogador) confirma a promoção pelo botão no card, quando o funcionário estiver pronto. A promoção zera nível e XP e o salário passa a ser o salário mínimo do novo cargo.
- Cargos sem próximo cargo continuam subindo de nível, sem promoção.

### Folha e demissão

- Folha mensal = soma dos salários de todos os funcionários. É descontada do capital no dia 1 de cada mês.
- Demitir não devolve dinheiro e não recupera o custo de contratação.
- A contratação só é possível com empresa fundada, capital suficiente e cargo desbloqueado na fase atual.
- O nome do funcionário é sorteado automaticamente (nome e sobrenome em pt-BR). O jogador só define o salário, que não pode ficar abaixo do mínimo do cargo.
- A empresa tem um limite de funcionários que depende da fase atual (tabela da seção 6). Com o limite atingido, a contratação fica bloqueada até alguém ser demitido.
- Funcionário pode ser realocado entre equipes a qualquer momento (seção 6, "Equipes"). Salário nunca fica abaixo do mínimo do cargo.

## 6. Fases da empresa

Uma fase só avança quando **todos** os requisitos são atingidos ao mesmo tempo. Fases não voltam para trás. Os dados ficam em `dados/niveis-empresa.js`.

| Fase | Reputação | Projetos concluídos | Funcionários para entrar | Limite de funcionários | Ganhos totais |
| --- | --- | --- | --- | --- | --- |
| Freelancer | 0 | 0 | 0 | 0 (sem empresa) | R$ 0 |
| Estúdio Garagem | 70 | 1 | 0 | 2 | R$ 300 |
| Startup | 130 | 3 | 2 | 5 | R$ 5.000 |
| Pequena Software House | 200 | 5 | 5 | 10 | R$ 20.000 |
| Software House | 300 | 6 | 10 | 20 | R$ 60.000 |
| Consultoria Tech | 500 | 9 | 20 | 35 | R$ 150.000 |
| Potência Digital | 800 | 12 | 35 | 60 | R$ 350.000 |
| Multinacional Tech | 1.500 | 18 | 60 | 100 | R$ 650.000 |
| Big Tech | 2.500 | 25 | 100 | 150 | R$ 1.000.000 |

O limite de funcionários de cada fase é igual ao requisito da fase seguinte, para que a empresa sempre consiga avançar. Na fase Big Tech, o limite é 150.

A barra de progresso mostra o menor percentual entre os requisitos da próxima fase. Quando não há empresa, mostra o progresso até Estúdio Garagem.

### Fundação da empresa

- Freelancer é a fase inicial, sem empresa. O jogador pode fazer projetos individuais, mas não contrata nem cria equipes.
- A fundação é uma ação manual na aba **Empresa**, liberada quando Estúdio Garagem tem todos os requisitos (50 de reputação, 1 projeto concluído e R$ 300 ganhos) **e** o jogador tem pelo menos **R$ 10.000** em capital. Ao fundar, esse valor é descontado. Informa o nome da empresa.
- Depois de fundar, a fase vira Estúdio Garagem. As fases seguintes continuam automáticas ao atingir os requisitos.
- A fase do freelancer não é reversível. Resetar o progresso volta ao freelancer.

### Equipes

- A aba Empresa lista as equipes. Só existem depois da fundação.
- A criação de equipe fica atrás do botão "+ Nova equipe" no cabeçalho da seção. O campo só aparece ao clicar, com "Criar" e "Cancelar". Ao criar, o campo fecha.
- Uma equipe tem nome. O limite de equipes depende do nível (fase) da empresa. Os valores ainda não foram definidos, então hoje não há limite (ver seção 11).
- Cada funcionário está em uma equipe ou em "Sem equipe". A troca é feita no card do funcionário.
- Uma equipe só pode tocar um projeto de equipe por vez. Enquanto estiver ocupada, não pode ser excluída nem receber outro projeto.
- Excluir equipe remove o vínculo dos seus membros, que passam a "Sem equipe".
- Uma equipe sem membros não pode iniciar projeto de equipe.

## 7. Projetos

Contratos têm custo para iniciar. Cada projeto tem um escopo que define sua fonte de progresso. O ritmo é sempre `linhas × (0,45 + qualidade / 200)`.

| Projeto | Escopo | Custo | Linhas | Recompensa | Reputação |
| --- | --- | --- | --- | --- | --- |
| Landing page | Individual | R$ 80 | 250 | R$ 180 | +8 |
| API REST | Individual | R$ 500 | 1.800 | R$ 900 | +25 |
| Aplicativo web | Equipe | R$ 2.200 | 8.500 | R$ 4.200 | +90 |
| Plataforma SaaS | Equipe | R$ 9.000 | 35.000 | R$ 18.000 | +320 |

- **Individual:** disponível mesmo como freelancer. Pode ter um responsável ou nenhum:
  - **Só cliques** (padrão): progride só com os cliques do jogador. O jogador só pode tocar um projeto desse tipo por vez; enquanto ele estiver em andamento, os outros projetos "Só cliques" ficam bloqueados.
  - **Delegado a um funcionário:** o funcionário sai da equipe (passa a "Sem equipe") e trabalha sozinho no projeto. O projeto progride só com a produção do funcionário (linhas/s dele), sem cliques. Enquanto durar, o funcionário fica ocupado.
- **Equipe:** exige empresa e uma equipe livre com ao menos um membro, escolhida ao iniciar o contrato. Progride só com a produção (linhas/s) dos membros dessa equipe. Os cliques não contam.

A aba **Projetos** tem duas visões: **Assinar projetos** (catálogo completo com botão Iniciar) e **Em andamento** (projetos ativos da empresa, com contador). O mesmo contrato pode rodar ao mesmo tempo para responsáveis diferentes (ex.: duas landing pages para dois programadores). Um responsável (funcionário ou equipe) toca só um projeto por vez.

Funcionário ocupado não pode trocar de equipe, ser demitido nem receber outro projeto. Ocupado = delegado a um projeto individual, ou membro de uma equipe que está em projeto de equipe. Uma equipe em projeto não aceita novos membros. Ao concluir: recompensa × qualidade / 100 (com bônus de dinheiro), +reputação, +1 projeto concluído. Em projeto de equipe, a equipe fica livre de novo. Em projeto individual delegado, o funcionário fica livre e sem equipe, e o jogador pode alocá-lo de novo.

### Histórico de participações

- Cada projeto acumula as linhas produzidas por cada funcionário que contribuiu. Em projeto de equipe, cada membro contribui com a própria produção. Em projeto delegado, contribui o responsável. Os cliques do jogador não entram no histórico individual.
- Ao concluir, cada funcionário que contribuiu ganha uma entrada: projeto, escopo, equipe (se houver), linhas produzidas e data.
- O histórico guarda até 300 entradas no total. As mais antigas são descartadas.
- O card do funcionário mostra a contagem e as últimas 10 entradas. Ele também tem o botão de promoção manual (seção 5).
- Se o funcionário for demitido, as entradas continuam, com o nome "Funcionário removido".

### Prazos e atrasos

- Cada projeto tem uma quantidade de linhas e uma validade em dias. O prazo começa no aceite do contrato, não em uma data fixa.
- O tempo para entregar depende da produção da equipe ou do funcionário. Um Senior e um Pleno terminam antes de dois Juniores.
- Projeto entregue no prazo: pagamento normal.
- Projeto atrasado: é cancelado sem recompensa, perde reputação proporcional ao tamanho do projeto e paga multa de 20% da recompensa.
- Projeto pedido por investidor: a multa é um percentual do saldo restante do contrato (ver "Investimentos").
- Cliques só contam para projetos individuais.

### Investimentos

Tipos de investidor e valores ficam em `dados/investimentos.js` (`INVESTIDORES` e `REGRAS_INVESTIMENTO`). Os valores são provisórios e serão ajustados.

- **Tipos:** Anjo (a partir do nível 1, com a empresa fundada), Venture capital (nível 3) e Fundo (nível 5).
- **Oferta:** aparece com chance diária (`chancePorDia`) quando a empresa está no nível mínimo do tipo. Pode haver até 2 ofertas pendentes. A oferta tem prazo para ser respondida (`offerDays`); depois some.
- **Quantidade:** até 3 contratos ativos ao mesmo tempo.
- **Contrato:** valor mensal × número de meses = total. A parcela cai no dia 1 de cada mês, junto com a folha. Na última parcela, o restante é pago para não sobrar centavo.
- **Adiantamento (opcional):** recebe `advanceRate` do total na assinatura, com desconto de `advanceDiscount` no total. O restante vira parcelas.
- **Participação nos lucros (opcional):** o investidor recebe `profitShare` da recompensa de cada projeto entregue durante o contrato, descontado do capital. A opção "Participa" aumenta o total em `shareBonus`.
- **Cláusula de projeto:** o contrato pede um projeto específico. Prazo: aceite + prazo do projeto + `margemClausulaDias`. Se não houver entrega de projeto nesse período, o contrato é quebrado.
- **Multa:** quebra ou cancelamento voluntário cobra `breachRate` do saldo restante do contrato. O cancelamento pede confirmação.
- **Capital negativo:** parcelas e multas podem deixar o capital negativo, como o restante do jogo.

## 8. Infraestrutura (melhorias)

Definidas em `dados/infraestrutura.js` (`INFRAESTRUTURA`), com `QUALIDADE_BASE` (60%) e `QUALIDADE_MAXIMA` (100%). Os valores são provisórios.

| Melhoria | Efeito por nível | Tipo (`bonusType`) | Custo base | Escala |
| --- | --- | --- | --- | --- |
| CI/CD Pipeline | +1 qualidade | `quality` | 350 | 1,9 |
| Servidores cloud | +20% linhas/s | `production` | 1.400 | 2,0 |
| Suite de testes | +3 qualidade | `quality` | 3.200 | 2,1 |
| Monitoramento de produção | +2 qualidade | `quality` | 2.500 | 2,0 |
| Licenças de IDE premium | +1 linha por clique | `clicks` | 500 | 1,8 |
| Ferramenta de code review | +5% na receita | `money` | 1.800 | 2,0 |

Custo do próximo nível = `custo base × escala^nível atual`. A qualidade é `QUALIDADE_BASE` + soma dos bônus `quality`, limitada a 100%.

## 9. Persistência

- Estado salvo em `localStorage` na chave `dev-tycoon-state` a cada render.
- Saves antigos com contagem por cargo (`team`) são convertidos para a lista de funcionários.
- Saves antigos com fase 1 ou mais, ou com funcionários, ganham uma empresa chamada "Minha Empresa".
- Salário salvo abaixo do mínimo do cargo é elevado ao mínimo (ex.: estagiário de R$ 25 vira R$ 900).
- Saves antigos sem contador de contratações começam com o número de funcionários atuais. Conquistas desbloqueadas são guardadas em `state.achievements`.
- Projeto de equipe ativo sem equipe vinculada é cancelado e o custo é devolvido.
- "Resetar progresso" apaga tudo, com confirmação.

## 10. Conquistas

Definidas em `dados/conquistas.js` (`CONQUISTAS`). Cada conquista tem uma `metric` e um `target`. São verificadas a cada render; ao atingir o alvo, são desbloqueadas uma vez, com aviso no registro e toast. Não dão recompensa.

| Grupo | Métrica | Alvos |
| --- | --- | --- |
| Empresa criada | `empresa_criada` | 1 |
| Projetos concluídos | `projetos_concluidos` | 1, 5, 10, 20, 30, 50, 100 |
| Contratações (acumuladas) | `contratacoes` | 1, 5, 10, 20, 30, 50 |
| Linhas escritas | `linhas` | 100, 200, 400, 500, 700, 1.000, 2.000, 5.000 |
| Promoções (acumuladas) | `promocoes` | 1, 5, 10 |
| Nível da empresa | `nivel_empresa` | uma por nível, de Estúdio Garagem a Big Tech |

- Contratações e promoções são contadores que só crescem: demitir ou o funcionário sair não tira a conquista.
- A página Conquistas mostra o progresso das bloqueadas e o total "X de Y desbloqueadas".

## 11. Administrativo (protótipo visual)

- Dropdown "Administrativo" na navbar com três páginas: Projetos, Tipos de funcionário e Conquistas.
- Os formulários cadastram itens só na memória da página. Nada é salvo nem altera o jogo, e os itens somem ao recarregar.
- Serve para desenhar o cadastro que depois irá para um banco de dados.
- Conquistas seguem o estilo de limite de reputação (ex.: "Consiga 500 reputação").
- Tipos de funcionário não têm fases (`cargos_com_fase=false`).

## 12. Pontos em aberto

- **Prazo dos projetos:** implementado. O campo `deadline` (dias a partir do aceite) define o prazo (ver seção 7).
- **Capital negativo:** implementado. Se o capital ficar negativo por 120 dias seguidos, o jogo termina com uma tela de fim de jogo.
- **Investimentos:** implementados na seção 7. Os valores em `dados/investimentos.js` são provisórios. Em aberto: a participação nos lucros usa a recompensa antes do multiplicador de dinheiro; o projeto da cláusula é sorteado entre todos os projetos; investidores não podem retirar contratos com capital negativo (não implementado).
- **Designer e Tech Lead:** não produzem dinheiro diretamente; o Designer só multiplica receita. Confirmar se o Designer deve ter alguma produção própria.
- **Balanceamento:** o ritmo de XP (30 s por nível, ~5 min até o nível 10) e os requisitos de fase não foram testados em partida.
- **Cargos novos:** Designer Jr/Pleno/Sênior, Analista de Requisitos, QA, DevOps e Gerente de Projetos já existem, com custo, bônus e fase escolhidos por proporção. Validar o balanceamento em partida.
- **Dono da empresa:** o nome do dono será definido ao criar um novo jogo.
- **Limite de equipes por fase:** a regra existe no código (`maxTeams` em cada fase), mas todos os valores estão vazios (sem limite). Definir o número de equipes de cada fase.
- **Promoção pelo controlador:** o funcionário só é promovido quando o controlador confirma. Não há promoção automática.
- **Recompensa de projeto de equipe:** projetos de equipe pagam o mesmo que os individuais. Definir se devem render mais, já que dependem de funcionários pagos.
- **Ritmo dos projetos individuais:** sem responsável, avançam só com cliques. Delegados a um funcionário, avançam só com a produção dele. Confirmar se isso é suficiente ou se precisam de uma fonte passiva.
- **Persistência em banco:** modelo de dados em [MODELO_DE_DADOS.md](./MODELO_DE_DADOS.md). Falta escolher o banco e a API.

