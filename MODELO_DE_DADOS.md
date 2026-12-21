# DevCorp: Modelo de dados

Modelo relacional pensado para PostgreSQL. Os nomes são em snake_case. Regras de jogo estão no [GDD](./GDD.md). Definições fixas (cargos, fases, projetos, servidores) ficam em tabelas de referência e são seedadas. O estado de cada jogador fica em tabelas próprias.

## 1. Diagrama

```
players 1──N companies 1──N employees      N──1 role_definitions
                       1──N teams 1──N employees (team_id, opcional)
                       1──N company_servers N──1 server_definitions
                       1──N company_projects N──1 project_definitions
                       company_projects N──0..1 teams (team_id, só escopo de equipe)
                       1──N activity_log
company_tier_definitions (referência, usada por companies.company_tier)
role_definitions.unlock_tier ──> company_tier_definitions
```

## 2. Referência (seed, somente leitura no jogo)

```sql
CREATE TABLE company_tier_definitions (
  tier                   SMALLINT PRIMARY KEY,           -- 0..8, ordem da fase
  name                   TEXT NOT NULL,
  reputation_required    INTEGER NOT NULL DEFAULT 0,
  projects_required      INTEGER NOT NULL DEFAULT 0,
  employees_required     INTEGER NOT NULL DEFAULT 0,
  total_earned_required  NUMERIC(14,2) NOT NULL DEFAULT 0,
  max_teams              INTEGER CHECK (max_teams IS NULL OR max_teams >= 0)  -- NULL = sem limite (valores ainda não definidos)
);

CREATE TABLE role_definitions (
  id            TEXT PRIMARY KEY,                        -- 'intern', 'junior', ...
  name          TEXT NOT NULL,
  icon          TEXT NOT NULL,
  base_cost     NUMERIC(14,2) NOT NULL,                  -- custo fixo da contratação
  rate          NUMERIC(10,2) NOT NULL DEFAULT 0,        -- linhas/s base
  salary        NUMERIC(10,2) NOT NULL,                  -- por mês; começa no mínimo do cargo, nunca abaixo dele
  click_bonus   NUMERIC(6,2) NOT NULL DEFAULT 0,
  money_bonus   NUMERIC(6,3) NOT NULL DEFAULT 0,
  team_bonus    NUMERIC(6,3) NOT NULL DEFAULT 0,
  next_role_id  TEXT REFERENCES role_definitions(id),    -- NULL = sem promoção
  unlock_tier   SMALLINT NOT NULL REFERENCES company_tier_definitions(tier) CHECK (unlock_tier >= 1)
);

CREATE TABLE project_definitions (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  icon        TEXT NOT NULL,
  cost        NUMERIC(14,2) NOT NULL,
  lines       NUMERIC(14,2) NOT NULL,                    -- linhas para concluir
  reward      NUMERIC(14,2) NOT NULL,
  reputation  INTEGER NOT NULL,
  deadline    INTEGER NOT NULL,                           -- dias a partir do aceite; ver GDD, seção 7
  scope       TEXT NOT NULL CHECK (scope IN ('individual', 'team'))  -- individual: cliques (sem responsável) ou produção do responsável; team: produção da equipe
);

CREATE TABLE server_definitions (
  id               TEXT PRIMARY KEY,                      -- 'ci', 'server', 'tests', 'monitor', 'ide', 'review'
  name             TEXT NOT NULL,
  icon             TEXT NOT NULL,
  effect           TEXT NOT NULL,
  base_cost        NUMERIC(14,2) NOT NULL,
  cost_scaling     NUMERIC(6,3) NOT NULL,
  bonus_type       TEXT NOT NULL CHECK (bonus_type IN ('quality', 'production', 'clicks', 'money')),
  bonus_per_level  NUMERIC(6,3) NOT NULL                  -- pontos, fração ou linhas por nível, conforme bonus_type
);

CREATE TABLE investor_definitions (
  id                 TEXT PRIMARY KEY,                    -- 'anjo', 'venture', 'fundo'
  name               TEXT NOT NULL,
  icon               TEXT NOT NULL,
  description        TEXT NOT NULL,
  min_tier           SMALLINT NOT NULL REFERENCES company_tier_definitions(tier),  -- minTier
  monthly_min        NUMERIC(14,2) NOT NULL,              -- monthlyRange[0]
  monthly_max        NUMERIC(14,2) NOT NULL,              -- monthlyRange[1]
  months_min         INTEGER NOT NULL,                    -- monthsRange[0]
  months_max         INTEGER NOT NULL,                    -- monthsRange[1]
  clause_chance      NUMERIC(4,3) NOT NULL,               -- clauseChance: chance de pedir um projeto específico
  breach_rate        NUMERIC(4,3) NOT NULL,               -- breachRate: multa, fração do saldo restante
  advance_rate       NUMERIC(4,3) NOT NULL,               -- advanceRate: fração do total paga na assinatura
  advance_discount   NUMERIC(4,3) NOT NULL,               -- advanceDiscount: desconto no total
  share_bonus        NUMERIC(4,3) NOT NULL,               -- shareBonus: acréscimo no total com participação
  profit_share       NUMERIC(4,3) NOT NULL,               -- profitShare: fração da recompensa dos projetos
  offer_days         INTEGER NOT NULL                     -- offerDays: dias para responder a oferta
);

-- Regras globais de investimento (uma linha). Vem de REGRAS_INVESTIMENTO.
CREATE TABLE investment_rules (
  id                       SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  max_active_contracts     INTEGER NOT NULL DEFAULT 3,     -- maxContratosAtivos
  max_pending_offers       INTEGER NOT NULL DEFAULT 2,     -- maxOfertasPendentes
  chance_per_day           NUMERIC(4,3) NOT NULL,          -- chancePorDia
  clause_margin_days       INTEGER NOT NULL                -- margemClausulaDias: dias extras após o prazo do projeto
);
```

Os valores de `investor_definitions` e `investment_rules` estão em `dados/investimentos.js` e são provisórios.

## 3. Estado do jogador

```sql
CREATE TABLE players (
  id          UUID PRIMARY KEY,
  name        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE companies (
  id                 UUID PRIMARY KEY,
  player_id          UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  name               TEXT CHECK (char_length(name) BETWEEN 1 AND 40),  -- NULL enquanto é freelancer
  money              NUMERIC(16,2) NOT NULL DEFAULT 50000,  -- pode ficar negativo (ver GDD, seção 11)
  reputation         INTEGER NOT NULL DEFAULT 0 CHECK (reputation >= 0),
  tech_credits       INTEGER NOT NULL DEFAULT 0 CHECK (tech_credits >= 0),
  total_lines        NUMERIC(18,2) NOT NULL DEFAULT 0,
  total_earned       NUMERIC(16,2) NOT NULL DEFAULT 0,
  completed_projects INTEGER NOT NULL DEFAULT 0 CHECK (completed_projects >= 0),
  total_hires        INTEGER NOT NULL DEFAULT 0 CHECK (total_hires >= 0),        -- contratações acumuladas
  total_promotions   INTEGER NOT NULL DEFAULT 0 CHECK (total_promotions >= 0),   -- promoções acumuladas
  company_tier       SMALLINT NOT NULL DEFAULT 0 REFERENCES company_tier_definitions(tier),  -- 0 = freelancer
  founded_at         TIMESTAMPTZ,                         -- preenchido na fundação (tier 0 -> 1)
  day_index          INTEGER NOT NULL DEFAULT 0 CHECK (day_index >= 0),    -- dias desde 01/01/2027
  day_progress       NUMERIC(8,3) NOT NULL DEFAULT 0 CHECK (day_progress >= 0),  -- segundos no dia atual (0 a 5)
  negative_days      INTEGER NOT NULL DEFAULT 0 CHECK (negative_days >= 0),  -- dias seguidos com capital negativo; 120 = fim de jogo
  game_over          BOOLEAN NOT NULL DEFAULT false,
  last_tick_at       TIMESTAMPTZ NOT NULL DEFAULT now(),  -- base para progresso offline
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((company_tier = 0) = (name IS NULL AND founded_at IS NULL))
);
CREATE INDEX companies_player_idx ON companies(player_id);

CREATE TABLE company_achievements (
  company_id     UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,            -- id em dados/conquistas.js
  unlocked_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, achievement_id)
);

CREATE TABLE teams (
  id          BIGSERIAL PRIMARY KEY,
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX teams_company_idx ON teams(company_id);

CREATE TABLE employees (
  id          BIGSERIAL PRIMARY KEY,
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  role_id     TEXT NOT NULL REFERENCES role_definitions(id),
  team_id     BIGINT REFERENCES teams(id) ON DELETE SET NULL,  -- NULL = sem equipe
  salary      NUMERIC(10,2) NOT NULL CHECK (salary >= 0),
  level       INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp          NUMERIC(8,3) NOT NULL DEFAULT 0 CHECK (xp >= 0 AND xp < 30),
  hired_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX employees_company_idx ON employees(company_id);
CREATE INDEX employees_team_idx ON employees(team_id);

CREATE TABLE company_servers (
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  server_id   TEXT NOT NULL REFERENCES server_definitions(id),
  level       INTEGER NOT NULL DEFAULT 0 CHECK (level >= 0),
  PRIMARY KEY (company_id, server_id)
);

CREATE TABLE company_projects (
  id            BIGSERIAL PRIMARY KEY,
  company_id    UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  project_id    TEXT NOT NULL REFERENCES project_definitions(id),
  team_id       BIGINT REFERENCES teams(id) ON DELETE RESTRICT,  -- obrigatório se o escopo for 'team'; NULL se 'individual'
  employee_id   BIGINT REFERENCES employees(id) ON DELETE RESTRICT,  -- responsável de projeto individual delegado; NULL = só cliques
  lines_done    NUMERIC(14,2) NOT NULL DEFAULT 0,
  status        TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  deadline_day  INTEGER NOT NULL,                                   -- dia do jogo em que o prazo termina (day_index + deadline)
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ
);
-- O mesmo projeto pode estar ativo várias vezes na empresa, desde que com responsáveis diferentes
-- (ex.: dois programadores tocando a mesma landing page). A ocupação abaixo impede duplicidade por responsável.
-- Uma equipe toca no máximo um projeto ativo por vez.
CREATE UNIQUE INDEX company_projects_team_active_uidx
  ON company_projects(team_id) WHERE status = 'active' AND team_id IS NOT NULL;
-- Um funcionário toca no máximo um projeto ativo por vez (ocupado não troca de equipe nem é demitido; equipe em projeto de equipe não aceita novos membros).
CREATE UNIQUE INDEX company_projects_employee_active_uidx
  ON company_projects(employee_id) WHERE status = 'active' AND employee_id IS NOT NULL;
-- A regra "team_id obrigatório se escopo = 'team'" cruza tabelas, então é garantida pela aplicação
-- ou por trigger. ON DELETE RESTRICT espelha o bloqueio de excluir equipe ocupada.

CREATE TABLE project_participations (
  id            BIGSERIAL PRIMARY KEY,
  company_id    UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id   BIGINT REFERENCES employees(id) ON DELETE SET NULL,  -- NULL após demissão; o nome fica no snapshot
  employee_name TEXT NOT NULL,                                        -- snapshot; "Funcionário removido" se já demitido
  company_project_id BIGINT NOT NULL REFERENCES company_projects(id) ON DELETE CASCADE,
  project_name  TEXT NOT NULL,
  scope         TEXT NOT NULL CHECK (scope IN ('individual', 'team')),
  team_name     TEXT,                                                 -- snapshot da equipe no momento da conclusão
  lines         NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (lines >= 0),
  completed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX project_participations_employee_idx ON project_participations(employee_id, completed_at DESC);
CREATE INDEX project_participations_company_idx ON project_participations(company_id, completed_at DESC);

CREATE TABLE activity_log (
  id          BIGSERIAL PRIMARY KEY,
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX activity_log_company_idx ON activity_log(company_id, created_at DESC);

CREATE TABLE investment_offers (
  id                 BIGINT PRIMARY KEY,                  -- nextInvestmentId no jogo
  company_id         UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  investor_id        TEXT NOT NULL REFERENCES investor_definitions(id),
  monthly            NUMERIC(14,2) NOT NULL,              -- valor mensal oferecido
  months             INTEGER NOT NULL CHECK (months > 0),
  clause_project_id  TEXT REFERENCES project_definitions(id),  -- projeto exigido; NULL = sem cláusula
  expires_day        INTEGER NOT NULL                     -- expira quando day_index > expires_day
);

CREATE TABLE investment_contracts (
  id                   BIGINT PRIMARY KEY,                 -- mesmo id da oferta aceita
  company_id           UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  investor_id          TEXT NOT NULL REFERENCES investor_definitions(id),
  installment          NUMERIC(14,2) NOT NULL,             -- valor da parcela mensal
  months_left          INTEGER NOT NULL CHECK (months_left >= 0),
  balance              NUMERIC(14,2) NOT NULL CHECK (balance >= 0),  -- saldo a receber
  profit_share         NUMERIC(4,3) NOT NULL DEFAULT 0,    -- 0 = sem participação nos lucros
  clause_project_id    TEXT REFERENCES project_definitions(id),
  clause_deadline_day  INTEGER,                            -- day_index + prazo do projeto + margem; NULL sem cláusula
  clause_baseline      INTEGER NOT NULL DEFAULT 0          -- entregas do projeto no aceite
);
CREATE INDEX investment_contracts_company_idx ON investment_contracts(company_id);
-- Quebra de cláusula: no jogo, o contador state.deliveries[clause_project_id] comparado com clause_baseline.
-- Equivalente no banco: nenhuma conclusão de clause_project_id em company_projects após o aceite até clause_deadline_day.
```


## 4. Regras de mapeamento

- **Campo `projects` do save atual:** não é usado no jogo. Não entra no modelo.
- **Campo `team` do save atual:** substituído pela tabela `employees`. Saves antigos são convertidos na importação (mesma regra de `migrateLegacyTeam`).
- **Empresa:** o jogador começa com uma linha em `companies` com `company_tier = 0` e `name` nulo (freelancer). Fundar a empresa preenche `name` e `founded_at` e sobe para o tier 1. Contratações e equipes só são permitidas com `company_tier >= 1`.
- **Equipes:** `employees.team_id` (nulo = sem equipe). Excluir equipe ocupada é bloqueado; excluir equipe livre define `team_id = NULL` nos membros (`ON DELETE SET NULL`).
- **Salário:** `employees.salary` começa no mínimo do cargo (`role_definitions.salary`). Saves antigos com salário menor são elevados ao mínimo.
- **Escopo do projeto:** `project_definitions.scope` decide a fonte de progresso. `individual` avança com cliques se `employee_id` for NULL e com a produção de `employee_id` se estiver preenchido; não usa `team_id`. `team` avança com a produção dos membros de `team_id` e não usa `employee_id`.
- **Delegação:** ao iniciar um projeto individual com responsável, `employees.team_id` vira NULL e `company_projects.employee_id` recebe o funcionário. Enquanto houver um projeto ativo com esse `employee_id`, o funcionário não pode trocar de equipe nem ser demitido. Ele também não pode ser delegado nem entrar em equipe com projeto ativo.
- **Jogador:** só um projeto ativo individual com `team_id` e `employee_id` NULL por vez. Os cliques alimentam só esse projeto.
- **Projeto concluído:** a linha em `company_projects` muda para `status = 'completed'` e libera a equipe. Os ativos ficam com `status = 'active'`, e a UI lê só os ativos.
- **Demissão:** remoção física da linha em `employees`. As participações continuam, com `employee_id = NULL` e o nome no snapshot.
- **Participação:** ao concluir um projeto, cada funcionário com `lines_done` contribuído gera uma linha em `project_participations`. Em escopo `team`, são os membros da equipe. Em escopo `individual`, só o responsável delegado. Cliques não geram participação.
- **Limite de funcionários:** máximo de linhas em `employees` por empresa, definido pela fase atual (`maxEmployees` em `dados/niveis-empresa.js`). Bloqueado na aplicação, não por constraint.
- **Limite de equipes:** `company_tier_definitions.max_teams` (NULL = sem limite). Criar equipe só é permitido se `COUNT(*)` de `teams` for menor que o limite da fase atual.
- **Fundação:** custo de R$ 10.000 descontado de `companies.money` na mesma transação que preenche `name` e `founded_at`.
- **Promoção pelo controlador:** o funcionário chega ao nível 10 e fica pronto, sem ganhar mais XP. O controlador confirma a promoção. Zera `level` e `xp` e troca `role_id` e `salary` pelo cargo e salário mínimo do novo cargo, na mesma transação.
- **Nome "#id" do funcionário:** usa `employees.id`. Não precisa de contador separado.
- **Quantidade de cargos:** `COUNT(*)` por `role_id` em `employees`. Não precisa de coluna.
- **Membros de uma equipe:** `COUNT(*)` de `employees` por `team_id`.

## 5. Gravação e tempo

- O tick (250 ms) não deve gravar no banco. A cada ação do jogador e a cada ~5 s, grava `companies` e as linhas alteradas.
- Não há progresso offline: o tempo só passa com o jogo aberto. Por isso `last_tick_at` não é usado para calcular progresso ao reabrir.
- Toda mudança de dinheiro, contratação, demissão e promoção deve rodar em transação, para não deixar o saldo e a equipe dessincronizados.

## 6. Pontos em aberto

- Qual banco e API (PostgreSQL com API própria, Supabase, ou outro).
- Limite de tempo do progresso offline: não se aplica. O tempo não passa com o jogo fechado.
- Se o servidor calcula o tick (autoritativo) ou se o cliente envia o estado (confiável só para jogo single-player).
- Histórico de transações financeiras (tabela `money_ledger`) para auditoria. Não está incluído.
- Limites de equipe por fase (`max_teams`): valores ainda não definidos.
- Cargos de Designer (Jr, Pleno e Sênior), Analista de Requisitos, QA, DevOps e Gerente de Projetos já estão no jogo. Os valores de custo, bônus e fase foram escolhidos por proporção, então precisam de ajuste após testes de balanceamento.
- Cargo do dono (`fundador`, "Fundador (CEO)"): não é contratável e não tem salário. Fica fora de `employees`. O nome do dono será definido ao criar um novo jogo.
