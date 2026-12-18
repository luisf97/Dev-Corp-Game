# Dev Tycoon: Modelo de dados

Modelo relacional pensado para PostgreSQL. Os nomes são em snake_case. Regras de jogo estão no [GDD](./GDD.md). Definições fixas (cargos, fases, projetos, servidores) ficam em tabelas de referência e são seedadas. O estado de cada jogador fica em tabelas próprias.

## 1. Diagrama

```
players 1──N companies 1──N employees      N──1 role_definitions
                       1──N company_servers N──1 server_definitions
                       1──N company_projects N──1 project_definitions
                       1──N activity_log
company_tier_definitions (referência, usada por companies.company_tier)
role_definitions.unlock_tier ──> company_tier_definitions
```

## 2. Referência (seed, somente leitura no jogo)

```sql
CREATE TABLE company_tier_definitions (
  tier                   SMALLINT PRIMARY KEY,           -- 0..4, ordem da fase
  name                   TEXT NOT NULL,
  reputation_required    INTEGER NOT NULL DEFAULT 0,
  projects_required      INTEGER NOT NULL DEFAULT 0,
  employees_required     INTEGER NOT NULL DEFAULT 0,
  total_earned_required  NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE TABLE role_definitions (
  id            TEXT PRIMARY KEY,                        -- 'intern', 'junior', ...
  name          TEXT NOT NULL,
  icon          TEXT NOT NULL,
  base_cost     NUMERIC(14,2) NOT NULL,
  cost_scaling  NUMERIC(6,3) NOT NULL,
  rate          NUMERIC(10,2) NOT NULL DEFAULT 0,        -- linhas/s base
  salary        NUMERIC(10,2) NOT NULL,                  -- por mês
  click_bonus   NUMERIC(6,2) NOT NULL DEFAULT 0,
  money_bonus   NUMERIC(6,3) NOT NULL DEFAULT 0,
  team_bonus    NUMERIC(6,3) NOT NULL DEFAULT 0,
  next_role_id  TEXT REFERENCES role_definitions(id),    -- NULL = sem promoção
  unlock_tier   SMALLINT NOT NULL REFERENCES company_tier_definitions(tier)
);

CREATE TABLE project_definitions (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  icon        TEXT NOT NULL,
  cost        NUMERIC(14,2) NOT NULL,
  lines       NUMERIC(14,2) NOT NULL,                    -- linhas para concluir
  reward      NUMERIC(14,2) NOT NULL,
  reputation  INTEGER NOT NULL,
  duration    INTEGER NOT NULL                            -- ver GDD, seção 11
);

CREATE TABLE server_definitions (
  id               TEXT PRIMARY KEY,                      -- 'ci', 'server', 'tests'
  name             TEXT NOT NULL,
  icon             TEXT NOT NULL,
  effect           TEXT NOT NULL,
  base_cost        NUMERIC(14,2) NOT NULL,
  cost_scaling     NUMERIC(6,3) NOT NULL,
  quality_bonus    INTEGER NOT NULL DEFAULT 0,
  production_bonus NUMERIC(6,3) NOT NULL DEFAULT 0
);
```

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
  money              NUMERIC(16,2) NOT NULL DEFAULT 40,  -- pode ficar negativo (ver GDD, seção 11)
  reputation         INTEGER NOT NULL DEFAULT 0 CHECK (reputation >= 0),
  tech_credits       INTEGER NOT NULL DEFAULT 0 CHECK (tech_credits >= 0),
  total_lines        NUMERIC(18,2) NOT NULL DEFAULT 0,
  total_earned       NUMERIC(16,2) NOT NULL DEFAULT 0,
  completed_projects INTEGER NOT NULL DEFAULT 0 CHECK (completed_projects >= 0),
  company_tier       SMALLINT NOT NULL DEFAULT 0 REFERENCES company_tier_definitions(tier),
  payroll_elapsed    NUMERIC(8,3) NOT NULL DEFAULT 0 CHECK (payroll_elapsed >= 0),
  last_tick_at       TIMESTAMPTZ NOT NULL DEFAULT now(),  -- base para progresso offline
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX companies_player_idx ON companies(player_id);

CREATE TABLE employees (
  id          BIGSERIAL PRIMARY KEY,
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  role_id     TEXT NOT NULL REFERENCES role_definitions(id),
  level       INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp          NUMERIC(8,3) NOT NULL DEFAULT 0 CHECK (xp >= 0 AND xp < 30),
  hired_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX employees_company_idx ON employees(company_id);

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
  lines_done    NUMERIC(14,2) NOT NULL DEFAULT 0,
  status        TEXT NOT NULL CHECK (status IN ('active', 'completed')),
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ
);
-- Um projeto só pode estar ativo uma vez por empresa (regra de startProject).
CREATE UNIQUE INDEX company_projects_active_uidx
  ON company_projects(company_id, project_id) WHERE status = 'active';

CREATE TABLE activity_log (
  id          BIGSERIAL PRIMARY KEY,
  company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX activity_log_company_idx ON activity_log(company_id, created_at DESC);
```

## 4. Regras de mapeamento

- **Campo `projects` do save atual:** não é usado no jogo. Não entra no modelo.
- **Campo `team` do save atual:** substituído pela tabela `employees`. Saves antigos são convertidos na importação (mesma regra de `migrateLegacyTeam`).
- **Demissão:** remoção física da linha em `employees`. Se quisermos histórico, trocar por `dismissed_at`.
- **Projeto concluído:** a linha em `company_projects` muda para `status = 'completed'`. Os ativos ficam com `status = 'active'`, e a UI lê só os ativos.
- **Nome "#id" do funcionário:** usa `employees.id`. Não precisa de contador separado.
- **Quantidade de cargos:** `COUNT(*)` por `role_id` em `employees`. Não precisa de coluna.

## 5. Gravação e tempo

- O tick (250 ms) não deve gravar no banco. A cada ação do jogador e a cada ~5 s, grava `companies` e as linhas alteradas.
- `last_tick_at` permite calcular o progresso offline ao reabrir o jogo: `elapsed = min(now − last_tick_at, limite)`. O limite offline ainda precisa ser decidido.
- Toda mudança de dinheiro, contratação, demissão e promoção deve rodar em transação, para não deixar o saldo e a equipe dessincronizados.

## 6. Pontos em aberto

- Qual banco e API (PostgreSQL com API própria, Supabase, ou outro).
- Limite de tempo do progresso offline.
- Se o servidor calcula o tick (autoritativo) ou se o cliente envia o estado (confiável só para jogo single-player).
- Histórico de transações financeiras (tabela `money_ledger`) para auditoria. Não está incluído.
