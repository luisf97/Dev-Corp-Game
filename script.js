const $ = (selector) => document.querySelector(selector);

const elements = {
  money: $("#money"),
  reputation: $("#reputation"),
  levelName: $("#level-name"),
  buildOutput: $("#build-output"),
  buildValue: $("#build-value"),
  build: $("#build"),
  linesPerSecond: $("#lines-per-second"),
  quality: $("#quality"),
  activeContracts: $("#active-contracts"),
  payrollAmount: $("#payroll-amount"),
  payrollCountdown: $("#payroll-countdown"),
  levelProgress: $("#level-progress"),
  levelBar: $("#level-bar"),
  log: $("#log"),
  hiringList: $("#hiring-list"),
  employeeList: $("#employee-list"),
  levelRequirements: $("#level-requirements"),
  projectList: $("#project-list"),
  projectProgressList: $("#project-progress-list"),
  projectsSignToggle: $("#projects-sign-toggle"),
  projectsProgressToggle: $("#projects-progress-toggle"),
  projectProgressCount: $("#project-progress-count"),
  serverList: $("#server-list"),
  reset: $("#reset"),
  toast: $("#toast"),
  companyStatus: $("#company-status"),
  foundingCard: $("#founding-card"),
  foundingRequirements: $("#founding-requirements"),
  foundingForm: $("#founding-form"),
  foundingButton: $("#founding-button"),
  teamsSection: $("#teams-section"),
  teamForm: $("#team-form"),
  teamToggle: $("#team-toggle"),
  teamCancel: $("#team-cancel"),
  teamList: $("#team-list"),
  achievementList: $("#achievement-list"),
  achievementCount: $("#achievement-count"),
  gameDate: $("#game-date"),
  gameOver: $("#game-over"),
  gameOverReset: $("#game-over-reset"),
  investmentOfferList: $("#investment-offer-list"),
  investmentContractList: $("#investment-contract-list"),
  investmentCount: $("#investment-count"),
};

const companyTiers = NIVEIS_EMPRESA;

const FOUNDING_COST = 10000;
const MAX_HISTORY_ENTRIES = 300;
// Relógio: 5 s reais = 1 dia do jogo. Início em 01/01/2027 (UTC evita efeito de fuso e horário de verão).
const DAY_SECONDS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const GAME_START_DATE = Date.UTC(2027, 0, 1);
// Multa por atraso: fração da recompensa do projeto.
const LATE_FINE_RATE = 0.2;
// Capital negativo por esta quantidade de dias seguidos encerra o jogo.
const NEGATIVE_CAPITAL_LIMIT_DAYS = 120;
const XP_PER_SECOND = 1;
const XP_PER_LEVEL = 30;
const PROMOTION_LEVEL = 10;

function defaultState() {
  return {
    money: 50000,
    reputation: 100,
    lines: 0,
    company: null,
    teams: [],
    nextTeamId: 1,
    employees: [],
    nextEmployeeId: 1,
    companyTier: 0,
    completedProjects: 0,
    totalEarned: 0,
    totalHires: 0,
    totalPromotions: 0,
    achievements: {},
    servers: {},
    projects: {},
    activeProjects: [],
    history: [],
    dayIndex: 0,
    dayProgress: 0,
    negativeDays: 0,
    gameOver: false,
    investmentOffers: [],
    investments: [],
    nextInvestmentId: 1,
    // Quantidade de entregas por projeto, usada para checar cláusulas de investidores.
    deliveries: {},
  };
}

function migrateLegacyTeam(team) {
  const employees = [];
  ["intern", "junior", "senior"].forEach((roleId) => {
    const count = Math.floor(Number(team[roleId])) || 0;
    for (let i = 0; i < count; i += 1) {
      employees.push({ id: employees.length + 1, role: roleId, level: 1, xp: 0 });
    }
  });
  return employees;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem("dev-tycoon-state"));
    if (!saved) return defaultState();
    const loaded = { ...defaultState(), ...saved };
    if (!Array.isArray(saved.employees)) {
      loaded.employees = migrateLegacyTeam(saved.team || {});
    }
    delete loaded.team;
    loaded.employees = loaded.employees.map((employee) => {
      const role = getRole(employee.role);
      return {
        ...employee,
        name: employee.name || `${role.name} #${employee.id}`,
        salary: Math.max(Number.isFinite(employee.salary) ? employee.salary : 0, role.salary),
        teamId: employee.teamId ?? null,
      };
    });
    loaded.nextEmployeeId = loaded.employees.reduce((max, employee) => Math.max(max, employee.id), 0) + 1;
    // Saves anteriores não contavam contratações: usa pelo menos o quadro atual.
    loaded.totalHires = Math.max(Number(loaded.totalHires) || 0, loaded.employees.length);
    loaded.teams = Array.isArray(saved.teams) ? saved.teams : [];
    loaded.nextTeamId = loaded.teams.reduce((max, team) => Math.max(max, team.id), 0) + 1;
    // Saves anteriores à separação freelancer/empresa: quem já tinha fase ou equipe ganha uma empresa.
    if (!loaded.company && (loaded.companyTier >= 1 || loaded.employees.length > 0)) {
      loaded.company = { name: "Minha Empresa" };
      loaded.companyTier = Math.max(loaded.companyTier, 1);
    }
    // Projetos de equipe sem equipe não podem progredir: devolve o custo.
    loaded.activeProjects = (loaded.activeProjects || [])
      .filter((item) => {
        const project = PROJETOS[item.id];
        if (project && project.scope === "team" && !item.teamId) {
          loaded.money += project.cost;
          return false;
        }
        return Boolean(project);
      })
      .map((item) => ({
        ...item,
        teamId: item.teamId ?? null,
        employeeId: item.employeeId ?? null,
        contributions: item.contributions ?? {},
        // Saves anteriores ao relógio ganham o prazo a partir do dia atual.
        deadlineDay: item.deadlineDay ?? loaded.dayIndex + PROJETOS[item.id].deadline,
      }));
    loaded.history = Array.isArray(saved.history) ? saved.history : [];
    return loaded;
  } catch {
    return defaultState();
  }
}

let state = loadState();
let lastTick = Date.now();
let toastTimer = null;

function formatNumber(value) {
  if (value < 1000) return Number(value).toFixed(value < 100 ? 0 : 0);
  const units = [
    ["T", 1e12],
    ["B", 1e9],
    ["M", 1e6],
    ["K", 1e3],
  ];
  const unit = units.find((item) => value >= item[1]);
  return `${(value / unit[1]).toFixed(value >= unit[1] * 100 ? 0 : 1)}${unit[0]}`;
}

function moneyText(value) {
  return `R$ ${formatNumber(value)}`;
}

// Monta um texto de requisitos de fase, omitindo os que não se aplicam.
function describeTierRequirements(tier) {
  const parts = [`${tier.reputation} REP`, `${tier.completedProjects} projetos`];
  if (tier.employees) parts.push(`${tier.employees} funcionários`);
  parts.push(`${moneyText(tier.totalEarned)} ganhos`);
  return parts.join(" · ");
}

function saveState() {
  localStorage.setItem("dev-tycoon-state", JSON.stringify(state));
}

function formatGameDate(dayIndex) {
  const date = new Date(GAME_START_DATE + dayIndex * DAY_MS);
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${date.getUTCFullYear()}`;
}

function getDaysUntilNextMonth() {
  const now = new Date(GAME_START_DATE + state.dayIndex * DAY_MS);
  const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  return Math.round((nextMonth - now.getTime()) / DAY_MS);
}

function getRole(id) {
  return TIPOS_FUNCIONARIOS[id];
}

function getProjectDefinition(id) {
  return PROJETOS[id];
}

function getTeam(id) {
  return state.teams.find((team) => team.id === id);
}

function getTeamMembers(teamId) {
  return state.employees.filter((employee) => employee.teamId === teamId);
}

function getTeamProject(teamId) {
  return state.activeProjects.find((item) => item.teamId === teamId);
}

// Funcionário delegado a um projeto individual fica ocupado até a entrega.
function getTeamLimit() {
  return companyTiers[state.companyTier].maxTeams;
}

function getEmployeeHistory(employeeId) {
  return state.history.filter((entry) => entry.employeeId === employeeId);
}

function getEmployeeProject(employeeId) {
  return state.activeProjects.find((item) => item.employeeId === employeeId);
}

// O jogador trabalha em um único projeto próprio por vez (sem responsável).
function isFounderBusy() {
  return state.activeProjects.some((item) => item.teamId === null && item.employeeId === null);
}

// Ocupado = delegado a um projeto individual, ou membro de equipe que está em projeto.
function isEmployeeBusy(employee) {
  return Boolean(getEmployeeProject(employee.id)) || (employee.teamId !== null && Boolean(getTeamProject(employee.teamId)));
}

// Equipe pode receber um projeto se tiver membros e não estiver ocupada.
function isTeamAvailable(team) {
  return Boolean(team) && getTeamMembers(team.id).length > 0 && !getTeamProject(team.id);
}

function getEmployeesByRole(roleId) {
  return state.employees.filter((employee) => employee.role === roleId).length;
}

function sumRoleBonus(key) {
  return state.employees.reduce((total, employee) => total + (getRole(employee.role)[key] || 0), 0);
}

function getEmployeeName(employee) {
  return employee.name;
}

function getServerLevel(id) {
  const level = Number(state.servers[id]);
  return Number.isFinite(level) && level > 0 ? Math.floor(level) : 0;
}

// Soma o bônus de um tipo de melhoria de infraestrutura, levando em conta o nível de cada uma.
function getInfraBonus(bonusType) {
  return INFRAESTRUTURA
    .filter((item) => item.bonusType === bonusType)
    .reduce((total, item) => total + getServerLevel(item.id) * item.bonusPerLevel, 0);
}

function getRateMultiplier() {
  return 1 + getInfraBonus("production") + sumRoleBonus("teamBonus");
}

function getEmployeeRate(employee) {
  const role = getRole(employee.role);
  return (role.rate || 0) * (1 + (employee.level - 1) * 0.1) * getRateMultiplier();
}

function getTeamRate() {
  return state.employees.reduce((total, employee) => total + getEmployeeRate(employee), 0);
}

function getTeamRateFor(teamId) {
  return getTeamMembers(teamId).reduce((total, employee) => total + getEmployeeRate(employee), 0);
}

function getClickLines() {
  return 1 + sumRoleBonus("clickBonus") + getInfraBonus("clicks");
}

function getMoneyMultiplier() {
  return 1 + sumRoleBonus("moneyBonus") + getInfraBonus("money");
}

function earn(amount) {
  const gain = amount * getMoneyMultiplier();
  state.money += gain;
  state.totalEarned += gain;
}

function getQuality() {
  return Math.min(QUALIDADE_MAXIMA, QUALIDADE_BASE + getInfraBonus("quality"));
}

function getUpgradeCost(definition) {
  return Math.floor(definition.baseCost * definition.scaling ** getServerLevel(definition.id));
}

function getHiringCost(role) {
  return role.baseCost;
}

function getPayrollCost() {
  return state.employees.reduce((total, employee) => total + employee.salary, 0);
}

function getNextTier() {
  return companyTiers[state.companyTier + 1];
}

// Limite de funcionários da fase atual. Freelancer não tem equipe.
function getMaxEmployees() {
  return companyTiers[state.companyTier].maxEmployees;
}

function meetsTier(tier) {
  return state.reputation >= tier.reputation
    && state.completedProjects >= tier.completedProjects
    && state.employees.length >= tier.employees
    && state.totalEarned >= tier.totalEarned;
}

function updateCompanyTier() {
  if (!state.company) return;
  let reached = state.companyTier;
  while (companyTiers[reached + 1] && meetsTier(companyTiers[reached + 1])) reached += 1;
  if (reached === state.companyTier) return;

  state.companyTier = reached;
  addLog(`Empresa evoluiu para ${companyTiers[reached].name}.`);
  showToast(`Nova fase: ${companyTiers[reached].name}`);
}

function canFoundCompany() {
  return !state.company && meetsTier(companyTiers[1]) && state.money >= FOUNDING_COST;
}

function foundCompany(name) {
  if (!canFoundCompany() || !name) return false;
  state.money -= FOUNDING_COST;
  state.company = { name };
  state.companyTier = 1;
  addLog(`Empresa ${name} fundada por ${moneyText(FOUNDING_COST)}. Agora você pode contratar e criar equipes.`);
  showToast(`${name} fundada`);
  render();
  return true;
}

function getCompanyProgress() {
  const next = getNextTier();
  if (!next) return 100;
  const ratios = [
    [state.reputation, next.reputation],
    [state.completedProjects, next.completedProjects],
    [state.employees.length, next.employees],
    [state.totalEarned, next.totalEarned],
  ]
    .filter(([, required]) => required > 0)
    .map(([value, required]) => value / required);
  return Math.floor(Math.min(1, ...ratios) * 100);
}

function getNextTierText() {
  const next = getNextTier();
  if (!next) return "Nível máximo da empresa alcançado";
  if (!state.company) return `Fundar empresa (${moneyText(FOUNDING_COST)}): ${describeTierRequirements(next)}`;
  return `Próximo: ${next.name} · ${describeTierRequirements(next)}`;
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 2200);
}

function addLog(message) {
  const entry = document.createElement("p");
  const time = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  entry.textContent = `[${time}] ${message}`;
  elements.log.prepend(entry);
  while (elements.log.children.length > 10) {
    elements.log.lastElementChild.remove();
  }
}

function describeRole(role) {
  const parts = [];
  if (role.rate) parts.push(`${formatNumber(role.rate)} linhas/s`);
  if (role.clickBonus) parts.push(`+${role.clickBonus} linha por clique`);
  if (role.moneyBonus) parts.push(`+${Math.round(role.moneyBonus * 100)}% dinheiro`);
  if (role.teamBonus) parts.push(`+${Math.round(role.teamBonus * 100)}% linhas da equipe`);
  parts.push(`mínimo ${moneyText(role.salary)}/mês`);
  return parts.join(" · ");
}

const hiringCards = new Map();
const serverCards = new Map();

const FIRST_NAMES = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Felipe", "Gabriela", "Henrique", "Isabela", "João", "Karina", "Lucas", "Mariana", "Nicolas", "Olívia", "Pedro", "Rafaela", "Samuel", "Tatiane", "Victor"];
const LAST_NAMES = ["Almeida", "Barbosa", "Cardoso", "Dias", "Esteves", "Freitas", "Gomes", "Holanda", "Lima", "Moraes", "Nunes", "Oliveira", "Pereira", "Ribeiro", "Santos", "Teixeira", "Vieira"];

function randomEmployeeName() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}

function buildHiringCard(role) {
  const form = document.createElement("form");
  form.className = "card";
  form.innerHTML = `
    <span class="card__icon">${role.icon}</span>
    <span class="card__body">
      <strong></strong>
      <small></small>
      <span class="hire-fields">
        <input name="salary" type="number" min="${role.salary}" step="1" value="${role.salary}" aria-label="Salário mensal" required>
      </span>
    </span>
    <button class="card__button" type="submit"></button>
  `;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const salary = Number(form.elements.namedItem("salary").value);
    if (hireEmployee(role, randomEmployeeName(), salary)) form.reset();
  });
  return form;
}

function updateHiringCard(role, form) {
  const unlocked = state.companyTier >= role.unlock;
  const cost = getHiringCost(role);
  form.querySelector("strong").textContent = `${role.name} · ${getEmployeesByRole(role.id)} na equipe`;
  form.querySelector("small").textContent = unlocked
    ? describeRole(role)
    : state.company
      ? `Desbloqueia em ${companyTiers[role.unlock].name}`
      : "Requer empresa fundada (aba Empresa)";
  form.querySelectorAll("input").forEach((input) => {
    input.disabled = !unlocked;
  });
  const button = form.querySelector("button");
  const full = state.employees.length >= getMaxEmployees();
  const insufficient = unlocked && !full && state.money < cost;
  if (full) button.textContent = `Equipe cheia · ${getMaxEmployees()}/${getMaxEmployees()}`;
  else if (insufficient) button.textContent = `Capital insuficiente · ${moneyText(cost)}`;
  else button.textContent = `Contratar · ${moneyText(cost)}`;
  button.disabled = !unlocked || full || insufficient;
  form.querySelectorAll("input").forEach((input) => {
    input.disabled = !unlocked || full;
  });
}

function renderHiring() {
  Object.values(TIPOS_FUNCIONARIOS).filter((role) => role.contratavel !== false).forEach((role) => {
    if (!hiringCards.has(role.id)) {
      const form = buildHiringCard(role);
      hiringCards.set(role.id, form);
      elements.hiringList.append(form);
    }
    updateHiringCard(role, hiringCards.get(role.id));
  });
}

// Atualiza a lista reaproveitando os elementos existentes (por chave), para que
// selects e botões não sejam recriados a cada tick e não percam o foco.
function syncList(container, items, getKey, buildNode, updateNode, emptyText) {
  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = emptyText;
    container.replaceChildren(empty);
    return;
  }

  const existing = new Map([...container.children].map((node) => [node.dataset.key, node]));
  const nodes = items.map((item) => {
    const key = String(getKey(item));
    const node = existing.get(key) || buildNode(item);
    node.dataset.key = key;
    updateNode(node, item);
    return node;
  });

  const current = [...container.children];
  const changed = nodes.length !== current.length || nodes.some((node, index) => node !== current[index]);
  if (changed) container.replaceChildren(...nodes);
}

// Preenche as opções só quando a lista muda, para não fechar o dropdown aberto.
function syncOptions(select, items, selectedId, emptyLabel, noneLabel = null) {
  const key = `${noneLabel}|${items.map((item) => `${item.id}:${item.name}`).join("|")}`;
  if (select.dataset.optionsKey !== key) {
    select.dataset.optionsKey = key;
    const options = noneLabel === null ? [] : [new Option(noneLabel, "")];
    items.forEach((item) => options.push(new Option(item.name, String(item.id))));
    if (!options.length) options.push(new Option(emptyLabel, ""));
    select.replaceChildren(...options);
  }
  const value = selectedId === null || selectedId === undefined ? "" : String(selectedId);
  if (document.activeElement !== select) select.value = value;
}

function buildEmployeeCard() {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <span class="card__icon"></span>
    <span class="card__body">
      <strong></strong>
      <small></small>
      <div class="progress__track"><i></i></div>
      <label class="field-row"><span>Equipe</span><select aria-label="Equipe do funcionário"></select></label>
      <details class="employee-history">
        <summary></summary>
        <ul></ul>
        <button class="card__button" type="button" data-action="promote"></button>
      </details>
    </span>
    <button class="card__button card__button--danger" type="button">Demitir</button>
  `;
  card.querySelector(".card__button--danger").addEventListener("click", () => dismissEmployee(Number(card.dataset.key)));
  card.querySelector('[data-action="promote"]').addEventListener("click", () => promoteByController(Number(card.dataset.key)));
  card.querySelector("select").addEventListener("change", (event) => {
    const teamId = event.target.value ? Number(event.target.value) : null;
    assignEmployeeToTeam(Number(card.dataset.key), teamId);
  });
  return card;
}

function updateEmployeeCard(card, employee) {
  const role = getRole(employee.role);
  const nextRole = role.nextRole ? getRole(role.nextRole) : null;
  const rate = role.rate ? `${formatNumber(getEmployeeRate(employee))} linhas/s · ` : "";
  const levelText = nextRole ? `Nível ${employee.level}/${PROMOTION_LEVEL}` : `Nível ${employee.level}`;
  const project = getEmployeeProject(employee.id);
  const select = card.querySelector("select");
  const ready = isReadyForPromotion(employee);
  card.querySelector(".card__icon").textContent = role.icon;
  card.querySelector("strong").textContent = `${getEmployeeName(employee)} · ${levelText}`;
  card.querySelector("small").textContent = `${rate}${moneyText(employee.salary)}/mês${ready ? ` · pronto para virar ${nextRole.name}` : nextRole ? ` · vira ${nextRole.name} no nível ${PROMOTION_LEVEL}` : ""}${project ? ` · trabalhando em ${getProjectDefinition(project.id).name}` : ""}`;
  card.querySelector(".progress__track i").style.width = `${(employee.xp / XP_PER_LEVEL) * 100}%`;
  select.disabled = Boolean(project);
  card.querySelector(".card__button--danger").disabled = Boolean(project);
  syncOptions(select, state.teams, employee.teamId, "Sem equipe", "Sem equipe");

  const history = getEmployeeHistory(employee.id);
  const details = card.querySelector(".employee-history");
  details.querySelector("summary").textContent = `Histórico · ${history.length} participaç${history.length === 1 ? "ão" : "ões"}`;
  const list = details.querySelector("ul");
  list.replaceChildren(...(history.length
    ? history.slice(-10).reverse().map((entry) => {
      const item = document.createElement("li");
      const where = entry.scope === "team" ? `equipe ${entry.teamName ?? "removida"}` : "individual";
      item.textContent = `${entry.projectName} · ${where} · ${formatNumber(entry.lines)} linhas`;
      return item;
    })
    : [Object.assign(document.createElement("li"), { textContent: "Nenhuma participação ainda." })]));
  const promote = details.querySelector('[data-action="promote"]');
  promote.disabled = !nextRole;
  promote.textContent = nextRole ? `Promover para ${nextRole.name}` : "Cargo máximo";
}

function renderEmployees() {
  syncList(
    elements.employeeList,
    state.employees,
    (employee) => employee.id,
    buildEmployeeCard,
    updateEmployeeCard,
    "Nenhum funcionário contratado.",
  );
}

function hireEmployee(role, name, salary) {
  const cost = getHiringCost(role);
  if (!state.company || state.companyTier < role.unlock || state.money < cost) return false;
  if (state.employees.length >= getMaxEmployees()) {
    showToast(`Limite de ${getMaxEmployees()} funcionários atingido`);
    return false;
  }
  if (!name || !Number.isInteger(salary) || salary < role.salary) return false;

  state.money -= cost;
  state.employees.push({ id: state.nextEmployeeId, name, role: role.id, level: 1, xp: 0, salary, teamId: null });
  state.nextEmployeeId += 1;
  state.totalHires += 1;
  addLog(`${name} contratado como ${role.name}. Equipe: ${state.employees.length}.`);
  showToast(`${name} contratado · folha +${moneyText(salary)}`);
  render();
  return true;
}

function assignEmployeeToTeam(id, teamId) {
  const employee = state.employees.find((item) => item.id === id);
  if (!employee || employee.teamId === teamId) return;
  if (isEmployeeBusy(employee)) {
    showToast("Funcionário em projeto não pode trocar de equipe");
    return;
  }
  if (teamId !== null && !getTeam(teamId)) return;
  if (teamId !== null && getTeamProject(teamId)) {
    showToast("Equipe em projeto não aceita novos membros");
    return;
  }

  employee.teamId = teamId;
  const team = getTeam(teamId);
  addLog(`${employee.name} ${team ? `movido para a equipe ${team.name}` : "removido da equipe"}.`);
  render();
}

function createTeam(name) {
  if (!state.company || !name) return false;
  const limit = getTeamLimit();
  if (limit !== null && state.teams.length >= limit) {
    showToast(`Limite de ${limit} equipes da fase atual atingido`);
    return false;
  }
  state.teams.push({ id: state.nextTeamId, name });
  state.nextTeamId += 1;
  addLog(`Equipe ${name} criada.`);
  showToast(`Equipe ${name} criada`);
  render();
  return true;
}

function deleteTeam(id) {
  const team = getTeam(id);
  if (!team) return;
  if (getTeamProject(id)) {
    showToast("Equipe em projeto não pode ser removida");
    return;
  }

  state.teams = state.teams.filter((item) => item.id !== id);
  state.employees.forEach((employee) => {
    if (employee.teamId === id) employee.teamId = null;
  });
  addLog(`Equipe ${team.name} removida.`);
  render();
}

function dismissEmployee(id) {
  const employee = state.employees.find((item) => item.id === id);
  if (!employee) return;
  if (getEmployeeProject(id)) {
    showToast("Funcionário em projeto não pode ser demitido");
    return;
  }

  state.employees = state.employees.filter((item) => item.id !== id);
  addLog(`${getEmployeeName(employee)} demitido. Equipe: ${state.employees.length}.`);
  showToast(`${employee.name} demitido · folha -${moneyText(employee.salary)}`);
  render();
}

function promoteEmployee(employee) {
  const previous = getRole(employee.role);
  const next = getRole(previous.nextRole);
  employee.role = next.id;
  employee.salary = next.salary;
  employee.level = 1;
  employee.xp = 0;
  state.totalPromotions += 1;
  addLog(`${getEmployeeName(employee)} foi promovido.`);
  showToast(`Promoção: ${next.name}`);
}

function isReadyForPromotion(employee) {
  return employee.level >= PROMOTION_LEVEL && Boolean(getRole(employee.role).nextRole);
}

function promoteByController(id) {
  const employee = state.employees.find((item) => item.id === id);
  if (!employee || !getRole(employee.role).nextRole) return;
  promoteEmployee(employee);
  render();
}

function progressEmployees(seconds) {
  state.employees.forEach((employee) => {
    if (isReadyForPromotion(employee)) {
      employee.level = PROMOTION_LEVEL;
      employee.xp = XP_PER_LEVEL;
      return;
    }
    employee.xp += seconds * XP_PER_SECOND;
    while (employee.xp >= XP_PER_LEVEL) {
      employee.xp -= XP_PER_LEVEL;
      employee.level += 1;
      if (isReadyForPromotion(employee)) {
        employee.level = PROMOTION_LEVEL;
        employee.xp = XP_PER_LEVEL;
        break;
      }
    }
  });
}

function processPayroll() {
  const payroll = getPayrollCost();
  if (payroll === 0) return;

  state.money -= payroll;
  addLog(`Folha de pagamento: ${moneyText(payroll)}.`);
  showToast(`Salários pagos: ${moneyText(payroll)}`);
}

// Projeto não entregue até o fim do prazo: cancelado, sem recompensa, com multa e perda de reputação.
function failLateProjects() {
  const late = state.activeProjects.filter((item) => state.dayIndex > item.deadlineDay);
  late.forEach((active) => {
    const project = getProjectDefinition(active.id);
    state.activeProjects = state.activeProjects.filter((item) => item !== active);
    const fine = project.reward * LATE_FINE_RATE;
    state.money -= fine;
    state.reputation = Math.max(0, state.reputation - project.reputation);
    addLog(`Prazo perdido: ${project.name} foi cancelado. Multa de ${moneyText(fine)} e -${project.reputation} REP.`);
    showToast(`Projeto cancelado: ${project.name}`);
  });
}

function updateNegativeCapital() {
  if (state.money >= 0) {
    state.negativeDays = 0;
    return;
  }
  state.negativeDays += 1;
  if (state.negativeDays === 1) {
    addLog(`Capital negativo. Se continuar negativo por ${NEGATIVE_CAPITAL_LIMIT_DAYS} dias, o jogo termina.`);
  }
  if (state.negativeDays >= NEGATIVE_CAPITAL_LIMIT_DAYS) {
    state.gameOver = true;
    addLog(`Fim de jogo: o capital ficou negativo por ${NEGATIVE_CAPITAL_LIMIT_DAYS} dias seguidos.`);
  }
}

function advanceDay() {
  state.dayIndex += 1;
  // A folha e as parcelas dos investidores são pagas no primeiro dia de cada mês.
  if (new Date(GAME_START_DATE + state.dayIndex * DAY_MS).getUTCDate() === 1) {
    processPayroll();
    processInvestmentPayments();
  }
  failLateProjects();
  checkInvestmentClauses();
  expireInvestmentOffers();
  spawnInvestmentOffer();
  updateNegativeCapital();
}

function formatPercent(value) {
  return `${Math.round(value * 100)}%`;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function getInvestorType(id) {
  return INVESTIDORES[id];
}

function createInvestmentOffer(type) {
  const offer = {
    id: state.nextInvestmentId,
    typeId: type.id,
    monthly: Math.round(randomBetween(...type.monthlyRange) / 10) * 10,
    months: Math.round(randomBetween(...type.monthsRange)),
    clauseProjectId: null,
    expiresDay: state.dayIndex + type.offerDays,
  };
  state.nextInvestmentId += 1;
  if (Math.random() < type.clauseChance) offer.clauseProjectId = pickRandom(Object.keys(PROJETOS));
  return offer;
}

function spawnInvestmentOffer() {
  if (!state.company || state.investmentOffers.length >= REGRAS_INVESTIMENTO.maxOfertasPendentes) return;
  const types = Object.values(INVESTIDORES).filter((type) => state.companyTier >= type.minTier);
  if (!types.length || Math.random() >= REGRAS_INVESTIMENTO.chancePorDia) return;

  const offer = createInvestmentOffer(pickRandom(types));
  state.investmentOffers.push(offer);
  addLog(`Nova oferta de ${getInvestorType(offer.typeId).name}: ${moneyText(offer.monthly)}/mês por ${offer.months} meses.`);
  showToast("Nova oferta de investimento");
}

function expireInvestmentOffers() {
  const expired = state.investmentOffers.filter((offer) => state.dayIndex > offer.expiresDay);
  if (!expired.length) return;
  state.investmentOffers = state.investmentOffers.filter((offer) => !expired.includes(offer));
  expired.forEach((offer) => addLog(`Oferta de ${getInvestorType(offer.typeId).name} expirou.`));
}

// Calcula os termos conforme as opções escolhidas: adiantamento reduz o total, participação nos lucros aumenta.
function getInvestmentTerms(offer, { advance = false, share = false } = {}) {
  const type = getInvestorType(offer.typeId);
  let total = offer.monthly * offer.months;
  if (share) total *= 1 + type.shareBonus;
  if (advance) total *= 1 - type.advanceDiscount;
  total = Math.round(total);
  const upfront = advance ? Math.round(total * type.advanceRate) : 0;
  return {
    total,
    upfront,
    installment: Math.round((total - upfront) / offer.months),
    months: offer.months,
    profitShare: share ? type.profitShare : 0,
  };
}

function acceptInvestmentOffer(offerId, options) {
  const offer = state.investmentOffers.find((item) => item.id === offerId);
  if (!offer || state.investments.length >= REGRAS_INVESTIMENTO.maxContratosAtivos) return false;

  const type = getInvestorType(offer.typeId);
  const terms = getInvestmentTerms(offer, options);
  const clause = offer.clauseProjectId ? getProjectDefinition(offer.clauseProjectId) : null;
  state.money += terms.upfront;
  state.investments.push({
    id: offer.id,
    typeId: type.id,
    installment: terms.installment,
    monthsLeft: terms.months,
    balance: terms.total - terms.upfront,
    profitShare: terms.profitShare,
    clauseProjectId: offer.clauseProjectId,
    clauseDeadlineDay: clause ? state.dayIndex + clause.deadline + REGRAS_INVESTIMENTO.margemClausulaDias : null,
    // Entregas já feitas do projeto exigido não contam para a cláusula.
    clauseBaseline: clause ? state.deliveries[clause.id] || 0 : 0,
  });
  state.investmentOffers = state.investmentOffers.filter((item) => item !== offer);

  const advanceText = terms.upfront ? `, adiantamento de ${moneyText(terms.upfront)}` : "";
  const shareText = terms.profitShare ? `, ${formatPercent(terms.profitShare)} dos lucros` : "";
  addLog(`Contrato com ${type.name}: ${moneyText(terms.installment)}/mês por ${terms.months} meses${advanceText}${shareText}.`);
  showToast(`Investimento aceito: ${type.name}`);
  render();
  return true;
}

function refuseInvestmentOffer(offerId) {
  const offer = state.investmentOffers.find((item) => item.id === offerId);
  if (!offer) return;
  state.investmentOffers = state.investmentOffers.filter((item) => item !== offer);
  addLog(`Oferta de ${getInvestorType(offer.typeId).name} recusada.`);
  render();
}

// Parcela mensal paga no dia 1. Na última parcela, paga o saldo restante para fechar os arredondamentos.
function processInvestmentPayments() {
  if (!state.investments.length) return;
  let received = 0;
  state.investments.forEach((contract) => {
    const payment = contract.monthsLeft === 1 ? contract.balance : contract.installment;
    received += payment;
    contract.balance -= payment;
    contract.monthsLeft -= 1;
  });
  state.money += received;
  addLog(`Investimentos recebidos: ${moneyText(received)}.`);
  state.investments.filter((contract) => contract.monthsLeft <= 0).forEach((contract) => {
    addLog(`Contrato com ${getInvestorType(contract.typeId).name} concluído.`);
  });
  state.investments = state.investments.filter((contract) => contract.monthsLeft > 0);
}

// Encerra o contrato antes do fim e cobra multa sobre o saldo restante.
function endInvestment(contract, reason) {
  const type = getInvestorType(contract.typeId);
  const fine = Math.round(contract.balance * type.breachRate);
  state.money -= fine;
  state.investments = state.investments.filter((item) => item !== contract);
  addLog(`Contrato com ${type.name} encerrado (${reason}). Multa de ${moneyText(fine)}.`);
  showToast(`Contrato encerrado: ${type.name}`);
}

function checkInvestmentClauses() {
  const breached = state.investments.filter((contract) => contract.clauseProjectId
    && state.dayIndex > contract.clauseDeadlineDay
    && (state.deliveries[contract.clauseProjectId] || 0) <= contract.clauseBaseline);
  breached.forEach((contract) => endInvestment(contract, "cláusula de entrega não cumprida"));
}

// Parte da receita de cada projeto entregue vai para os investidores com participação nos lucros.
function payInvestorShares(revenue) {
  const shares = state.investments.reduce((total, contract) => total + revenue * contract.profitShare, 0);
  if (!shares) return;
  state.money -= shares;
  addLog(`Participação nos lucros: ${moneyText(shares)} repassados aos investidores.`);
}

function readInvestmentOptions(card) {
  return {
    advance: card.querySelector('[data-option="advance"]').checked,
    share: card.querySelector('[data-option="share"]').checked,
  };
}

function buildInvestmentOfferCard() {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <span class="card__icon"></span>
    <span class="card__body">
      <strong></strong>
      <small class="investment-description"></small>
      <label class="field-row"><input type="checkbox" data-option="advance"><span>Adiantamento: recebe parte agora, com desconto no total</span></label>
      <label class="field-row"><input type="checkbox" data-option="share"><span>Participação nos lucros: total maior, parte da receita dos projetos</span></label>
      <small class="investment-terms"></small>
    </span>
    <span class="investment-actions">
      <button class="card__button" type="button" data-action="accept">Aceitar</button>
      <button class="card__button card__button--danger" type="button" data-action="refuse">Recusar</button>
    </span>
  `;
  card.querySelector('[data-action="accept"]').addEventListener("click", () => {
    acceptInvestmentOffer(Number(card.dataset.key), readInvestmentOptions(card));
  });
  card.querySelector('[data-action="refuse"]').addEventListener("click", () => refuseInvestmentOffer(Number(card.dataset.key)));
  // Os checkboxes mudam os termos na hora, sem esperar o próximo render.
  card.addEventListener("change", render);
  return card;
}

function updateInvestmentOfferCard(card, offer) {
  const type = getInvestorType(offer.typeId);
  const clause = offer.clauseProjectId ? getProjectDefinition(offer.clauseProjectId) : null;
  const terms = getInvestmentTerms(offer, readInvestmentOptions(card));
  const full = state.investments.length >= REGRAS_INVESTIMENTO.maxContratosAtivos;
  const accept = card.querySelector('[data-action="accept"]');

  card.querySelector(".card__icon").textContent = type.icon;
  card.querySelector("strong").textContent = `${type.name} · ${moneyText(offer.monthly)}/mês · ${offer.months} meses`;
  card.querySelector(".investment-description").textContent =
    `${type.description} ${clause ? `Exige a entrega de ${clause.name}.` : "Sem cláusula."} Expira em ${formatGameDate(offer.expiresDay)}.`;
  card.querySelector(".investment-terms").textContent =
    `Total ${moneyText(terms.total)} · recebe agora ${moneyText(terms.upfront)} · parcela ${moneyText(terms.installment)}`;
  accept.textContent = full ? "Limite de contratos" : "Aceitar";
  accept.disabled = full;
}

function buildInvestmentContractCard() {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <span class="card__icon"></span>
    <span class="card__body">
      <strong></strong>
      <small class="investment-description"></small>
    </span>
    <button class="card__button card__button--danger" type="button"></button>
  `;
  card.querySelector("button").addEventListener("click", () => {
    const contract = state.investments.find((item) => item.id === Number(card.dataset.key));
    if (!contract) return;
    const type = getInvestorType(contract.typeId);
    if (!window.confirm(`Encerrar o contrato com ${type.name}? Haverá multa sobre o saldo restante.`)) return;
    endInvestment(contract, "cancelado pelo jogador");
    render();
  });
  return card;
}

function updateInvestmentContractCard(card, contract) {
  const type = getInvestorType(contract.typeId);
  const clause = contract.clauseProjectId ? getProjectDefinition(contract.clauseProjectId) : null;
  const clauseDone = clause && (state.deliveries[clause.id] || 0) > contract.clauseBaseline;
  let clauseText = "Sem cláusula.";
  if (clause) {
    clauseText = clauseDone
      ? `Cláusula cumprida (${clause.name}).`
      : `Entregar ${clause.name} até ${formatGameDate(contract.clauseDeadlineDay)}.`;
  }
  const shareText = contract.profitShare ? `${formatPercent(contract.profitShare)} dos lucros` : "sem participação nos lucros";
  const fine = Math.round(contract.balance * type.breachRate);

  card.querySelector(".card__icon").textContent = type.icon;
  card.querySelector("strong").textContent = `${type.name} · ${moneyText(contract.installment)}/mês`;
  card.querySelector(".investment-description").textContent =
    `Restam ${contract.monthsLeft} meses · a receber ${moneyText(contract.balance)} · ${shareText}. ${clauseText}`;
  card.querySelector(".card__button").textContent = `Encerrar · multa ${moneyText(fine)}`;
}

function renderInvestments() {
  syncList(
    elements.investmentOfferList,
    state.company ? state.investmentOffers : [],
    (offer) => offer.id,
    buildInvestmentOfferCard,
    updateInvestmentOfferCard,
    state.company ? "Nenhuma oferta no momento." : "Funde uma empresa para receber ofertas de investidores.",
  );
  syncList(
    elements.investmentContractList,
    state.investments,
    (contract) => contract.id,
    buildInvestmentContractCard,
    updateInvestmentContractCard,
    "Nenhum contrato de investimento ativo.",
  );
  elements.investmentCount.textContent = `${state.investments.length} de ${REGRAS_INVESTIMENTO.maxContratosAtivos}`;
}

function buildProjectCard() {
  const card = document.createElement("article");
  card.className = "card project-card";
  card.innerHTML = `
    <span class="card__icon"></span>
    <span class="card__body">
      <strong></strong>
      <small></small>
    </span>
    <select class="project-card__team" aria-label="Responsável pelo projeto"></select>
    <button class="card__button project-card__buy" type="button"></button>
  `;
  card.querySelector("button").addEventListener("click", () => {
    const select = card.querySelector("select");
    const assigneeId = select.value ? Number(select.value) : null;
    startProject(getProjectDefinition(card.dataset.key), assigneeId);
  });
  return card;
}

// Lista de assinatura: o mesmo projeto pode ser iniciado várias vezes, uma para cada responsável livre.
function updateProjectCard(card, project) {
  const isTeamProject = project.scope === "team";
  const select = card.querySelector("select");
  const button = card.querySelector("button");

  card.querySelector(".card__icon").textContent = project.icon;
  card.querySelector("strong").textContent = `${project.name} · ${isTeamProject ? "Equipe" : "Individual"}`;
  card.querySelector("small").textContent = `${formatNumber(project.lines)} linhas · ${moneyText(project.reward)} · +${project.reputation} REP · ${project.deadline} dias`;

  if (isTeamProject) {
    const freeTeams = state.teams.filter((team) => isTeamAvailable(team));
    // Mantém a escolha atual se ainda estiver livre; senão usa a primeira equipe livre.
    const current = freeTeams.find((team) => String(team.id) === select.value) || freeTeams[0];
    syncOptions(select, freeTeams, current ? current.id : null, state.company ? "Nenhuma equipe livre" : "Requer empresa");
  } else {
    // Projeto individual: sem responsável, o jogador programa sozinho pelos cliques.
    const freeEmployees = state.employees.filter((employee) => !isEmployeeBusy(employee));
    const current = freeEmployees.find((employee) => String(employee.id) === select.value);
    const items = freeEmployees.map((employee) => ({ id: employee.id, name: `${employee.name} · ${getRole(employee.role).name}` }));
    syncOptions(select, items, current ? current.id : null, "", "Só cliques");
  }

  button.textContent = `Iniciar · ${moneyText(project.cost)}`;
  const teamReady = !isTeamProject || (state.company && select.value && isTeamAvailable(getTeam(Number(select.value))));
  const founderReady = isTeamProject || select.value || !isFounderBusy();
  button.disabled = state.money < project.cost || !teamReady || !founderReady;
}

function renderProjects() {
  syncList(
    elements.projectList,
    Object.values(PROJETOS),
    (project) => project.id,
    buildProjectCard,
    updateProjectCard,
    "Nenhum projeto disponível.",
  );
}

// Chave única por execução: o mesmo projeto pode estar em andamento com responsáveis diferentes.
function getActiveProjectKey(active) {
  return `${active.id}-${active.teamId ?? "x"}-${active.employeeId ?? "x"}`;
}

function buildActiveProjectCard() {
  const card = document.createElement("article");
  card.className = "card project-card";
  card.innerHTML = `
    <span class="card__icon"></span>
    <span class="card__body">
      <strong></strong>
      <small></small>
    </span>
    <div class="project-progress"><i></i></div>
  `;
  return card;
}

function getActiveProjectAssignee(active) {
  if (active.teamId !== null) {
    const team = getTeam(active.teamId);
    return team ? `Equipe ${team.name}` : "Equipe removida";
  }
  if (active.employeeId !== null) {
    const employee = state.employees.find((item) => item.id === active.employeeId);
    return employee ? employee.name : "Funcionário removido";
  }
  return "Você (só cliques)";
}

function updateActiveProjectCard(card, active) {
  const project = getProjectDefinition(active.id);
  const percent = Math.min(100, (active.lines / project.lines) * 100);
  card.querySelector(".card__icon").textContent = project.icon;
  card.querySelector("strong").textContent = `${project.name} · ${getActiveProjectAssignee(active)}`;
  card.querySelector("small").textContent = `${Math.floor(percent)}% · ${formatNumber(active.lines)}/${formatNumber(project.lines)} linhas · prazo ${formatGameDate(active.deadlineDay)}`;
  card.querySelector(".project-progress i").style.width = `${percent}%`;
}

function renderActiveProjects() {
  elements.projectProgressCount.textContent = state.activeProjects.length;
  syncList(
    elements.projectProgressList,
    state.activeProjects,
    getActiveProjectKey,
    buildActiveProjectCard,
    updateActiveProjectCard,
    "Nenhum projeto em andamento.",
  );
}

function setProjectsView(view) {
  const showSign = view === "sign";
  elements.projectList.hidden = !showSign;
  elements.projectProgressList.hidden = showSign;
  elements.projectsSignToggle.classList.toggle("is-secondary", !showSign);
  elements.projectsProgressToggle.classList.toggle("is-secondary", showSign);
}

function renderTeams() {
  elements.foundingCard.style.display = state.company ? "none" : "";
  elements.teamsSection.style.display = state.company ? "" : "none";
  elements.companyStatus.textContent = state.company
    ? `${state.company.name} · ${companyTiers[state.companyTier].name} · ${TIPOS_FUNCIONARIOS.fundador.name}: você`
    : "Freelancer";
  elements.foundingRequirements.textContent = describeTierRequirements(companyTiers[1]);
  elements.foundingButton.disabled = !canFoundCompany();

  syncList(
    elements.teamList,
    state.teams,
    (team) => team.id,
    buildTeamCard,
    updateTeamCard,
    "Nenhuma equipe criada.",
  );
}

function buildTeamCard() {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <span class="card__icon">EQ</span>
    <span class="card__body">
      <strong></strong>
      <small></small>
    </span>
    <button class="card__button card__button--danger" type="button">Remover</button>
  `;
  card.querySelector("button").addEventListener("click", () => deleteTeam(Number(card.dataset.key)));
  return card;
}

function updateTeamCard(card, team) {
  const members = getTeamMembers(team.id);
  const project = getTeamProject(team.id);
  const status = project ? `Trabalhando em ${getProjectDefinition(project.id).name}` : "Livre";
  const names = members.length ? members.map((member) => member.name).join(", ") : "Sem membros";
  card.querySelector("strong").textContent = `${team.name} · ${members.length} membro${members.length === 1 ? "" : "s"}`;
  card.querySelector("small").textContent = `${names} · ${formatNumber(getTeamRateFor(team.id))} linhas/s · ${status}`;
  card.querySelector("button").disabled = Boolean(project);
}

function buildServerCard(server) {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <span class="card__icon">${server.icon}</span>
    <span>
      <strong></strong>
      <small>${server.effect}</small>
    </span>
    <button class="card__button" type="button"></button>
  `;
  card.querySelector("button").addEventListener("click", () => {
    const level = getServerLevel(server.id);
    const cost = getUpgradeCost(server);
    if (state.money < cost) return;
    state.money -= cost;
    state.servers[server.id] = level + 1;
    addLog(`${server.name} foi atualizado.`);
    render();
  });
  return card;
}

function updateServerCard(server, card) {
  const level = getServerLevel(server.id);
  const cost = getUpgradeCost(server);
  card.querySelector("strong").textContent = `${server.name} · Nv. ${level}`;
  const button = card.querySelector("button");
  button.textContent = moneyText(cost);
  button.disabled = state.money < cost;
}

function renderServers() {
  INFRAESTRUTURA.forEach((server) => {
    if (!serverCards.has(server.id)) {
      const card = buildServerCard(server);
      serverCards.set(server.id, card);
      elements.serverList.append(card);
    }
    updateServerCard(server, serverCards.get(server.id));
  });
}

function getAchievementValue(metric) {
  switch (metric) {
    case "empresa_criada": return state.company ? 1 : 0;
    case "projetos_concluidos": return state.completedProjects;
    case "contratacoes": return state.totalHires;
    case "linhas": return state.lines;
    case "promocoes": return state.totalPromotions;
    case "nivel_empresa": return state.companyTier;
    default: return 0;
  }
}

function checkAchievements() {
  Object.values(CONQUISTAS).forEach((achievement) => {
    if (state.achievements[achievement.id]) return;
    if (getAchievementValue(achievement.metric) < achievement.target) return;
    state.achievements[achievement.id] = Date.now();
    addLog(`Conquista desbloqueada: ${achievement.name}.`);
    showToast(`Conquista: ${achievement.name}`);
  });
}

function renderAchievements() {
  const all = Object.values(CONQUISTAS);
  const unlocked = all.filter((achievement) => state.achievements[achievement.id]).length;
  elements.achievementCount.textContent = `${unlocked} de ${all.length} desbloqueadas`;
  elements.achievementList.replaceChildren();
  all.forEach((achievement) => {
    const done = Boolean(state.achievements[achievement.id]);
    const value = Math.min(getAchievementValue(achievement.metric), achievement.target);
    const card = document.createElement("article");
    card.className = `card${done ? "" : " is-locked"}`;
    card.innerHTML = `
      <span class="card__icon">${done ? "★" : "☆"}</span>
      <span>
        <strong>${achievement.name}</strong>
        <small>${achievement.description} ${done ? "Desbloqueada." : `Progresso: ${formatNumber(value)}/${formatNumber(achievement.target)}`}</small>
      </span>
    `;
    elements.achievementList.append(card);
  });
}

// Para projetos de equipe, assigneeId é a equipe; para individuais, o funcionário delegado (ou null para só cliques).
function startProject(project, assigneeId = null) {
  if (!project || state.money < project.cost) return;

  if (project.scope === "team") {
    const team = getTeam(assigneeId);
    if (!state.company || !isTeamAvailable(team)) return;
    state.activeProjects.push({ id: project.id, teamId: assigneeId, employeeId: null, lines: 0, contributions: {}, deadlineDay: state.dayIndex + project.deadline });
    addLog(`Contrato de equipe iniciado: ${project.name} (${team.name}).`);
  } else if (assigneeId === null) {
    if (isFounderBusy()) {
      showToast("Você já está em um projeto individual");
      return;
    }
    state.activeProjects.push({ id: project.id, teamId: null, employeeId: null, lines: 0, contributions: {}, deadlineDay: state.dayIndex + project.deadline });
    addLog(`Contrato iniciado: ${project.name}.`);
  } else {
    const employee = state.employees.find((item) => item.id === assigneeId);
    if (!employee || isEmployeeBusy(employee)) return;
    // Quem vai trabalhar sozinho sai da equipe.
    employee.teamId = null;
    state.activeProjects.push({ id: project.id, teamId: null, employeeId: assigneeId, lines: 0, contributions: {}, deadlineDay: state.dayIndex + project.deadline });
    addLog(`${employee.name} assumiu ${project.name} sozinho.`);
  }

  state.money -= project.cost;
  showToast(`Projeto iniciado: ${project.name}`);
  render();
}

function addProjectLines(active, lines, employeeId = null) {
  // Um projeto concluído nesta mesma passada não pode receber mais linhas.
  if (!state.activeProjects.includes(active)) return;
  const project = getProjectDefinition(active.id);
  const gained = lines * (0.45 + getQuality() / 200);
  active.lines += gained;
  if (employeeId !== null) {
    active.contributions[employeeId] = (active.contributions[employeeId] || 0) + gained;
  }
  if (active.lines >= project.lines) completeProject(active);
}

// Cliques do jogador alimentam só o projeto individual que ele mesmo está fazendo.
function applyIndividualProgress(lines) {
  state.activeProjects
    .filter((item) => item.teamId === null && item.employeeId === null)
    .forEach((item) => addProjectLines(item, lines));
}

// Projetos de equipe recebem a produção de cada membro, para registrar a participação.
function applyTeamProgress(seconds) {
  state.activeProjects
    .filter((item) => item.teamId !== null)
    .forEach((item) => {
      getTeamMembers(item.teamId).forEach((member) => {
        addProjectLines(item, getEmployeeRate(member) * seconds, member.id);
      });
    });
}

// Funcionário delegado produz sozinho no ritmo dele.
function applyEmployeeProgress(seconds) {
  state.activeProjects
    .filter((item) => item.employeeId !== null)
    .forEach((item) => {
      const employee = state.employees.find((candidate) => candidate.id === item.employeeId);
      if (employee) addProjectLines(item, getEmployeeRate(employee) * seconds, employee.id);
    });
}

// Registra uma participação por funcionário que contribuiu com linhas no projeto.
function recordParticipations(active, project, team) {
  const completedAt = new Date().toISOString();
  Object.entries(active.contributions).forEach(([employeeId, lines]) => {
    const id = Number(employeeId);
    const employee = state.employees.find((item) => item.id === id);
    state.history.push({
      employeeId: id,
      employeeName: employee ? employee.name : "Funcionário removido",
      projectId: project.id,
      projectName: project.name,
      scope: project.scope,
      teamName: team ? team.name : null,
      lines: Math.round(lines),
      completedAt,
    });
  });
  state.history = state.history.slice(-MAX_HISTORY_ENTRIES);
}

function completeProject(active) {
  const project = getProjectDefinition(active.id);
  const team = active.teamId === null ? null : getTeam(active.teamId);
  const employee = active.employeeId === null ? null : state.employees.find((item) => item.id === active.employeeId);
  state.activeProjects = state.activeProjects.filter((item) => item !== active);
  recordParticipations(active, project, team);
  const revenue = project.reward * (getQuality() / 100);
  earn(revenue);
  payInvestorShares(revenue);
  state.deliveries[project.id] = (state.deliveries[project.id] || 0) + 1;
  state.completedProjects += 1;
  state.reputation += project.reputation;
  const by = team ? ` pela equipe ${team.name}` : employee ? ` por ${employee.name}` : "";
  addLog(`Contrato concluído: ${project.name}${by}.`);
  showToast(`Projeto entregue: ${project.name}`);
}

function render() {
  updateCompanyTier();
  const levelProgress = getCompanyProgress();
  elements.money.textContent = moneyText(state.money);
  elements.reputation.textContent = formatNumber(state.reputation);
  elements.levelName.textContent = state.company
    ? `${state.company.name} · ${companyTiers[state.companyTier].name}`
    : companyTiers[0].name;
  elements.linesPerSecond.textContent = formatNumber(getTeamRate());
  elements.quality.textContent = `${getQuality()}%`;
  elements.activeContracts.textContent = state.activeProjects.length;
  elements.payrollAmount.textContent = moneyText(getPayrollCost());
  elements.payrollCountdown.textContent = `${getDaysUntilNextMonth()} dias`;
  elements.gameDate.textContent = formatGameDate(state.dayIndex);
  elements.gameOver.hidden = !state.gameOver;
  elements.levelProgress.textContent = `${levelProgress}%`;
  elements.levelBar.style.width = `${levelProgress}%`;
  elements.levelRequirements.textContent = getNextTierText();
  elements.buildValue.textContent = `+${formatNumber(getClickLines())} linhas`;
  renderHiring();
  renderServers();
  renderEmployees();
  renderProjects();
  renderActiveProjects();
  renderTeams();
  renderInvestments();
  checkAchievements();
  renderAchievements();
  saveState();
}

elements.build.addEventListener("click", () => {
  const lines = getClickLines();
  state.lines += lines;
  const revenue = lines * getQuality() / 100;
  earn(revenue);
  applyIndividualProgress(lines);
  elements.build.classList.add("is-active");
  elements.buildOutput.textContent =
    `compiled ${formatNumber(state.lines)} lines · +${moneyText(revenue * getMoneyMultiplier())}`;
  window.setTimeout(() => elements.build.classList.remove("is-active"), 90);
  render();
});

elements.foundingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = elements.foundingForm.elements.namedItem("name").value.trim();
  if (foundCompany(name)) elements.foundingForm.reset();
});

function setTeamFormOpen(isOpen) {
  elements.teamForm.hidden = !isOpen;
  elements.teamToggle.hidden = isOpen;
  if (isOpen) elements.teamForm.elements.namedItem("name").focus();
  else elements.teamForm.reset();
}

elements.teamToggle.addEventListener("click", () => setTeamFormOpen(true));
elements.teamCancel.addEventListener("click", () => setTeamFormOpen(false));

elements.teamForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = elements.teamForm.elements.namedItem("name").value.trim();
  if (createTeam(name)) setTeamFormOpen(false);
});

elements.reset.addEventListener("click", () => {
  if (!window.confirm("Resetar todo o progresso de DevCorp?")) return;
  resetGame();
});

elements.gameOverReset.addEventListener("click", resetGame);

function resetGame() {
  state = defaultState();
  elements.log.replaceChildren();
  addLog("Progresso resetado.");
  render();
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.remove("is-active"));
    document.querySelectorAll(".page").forEach((page) => page.classList.remove("is-active"));
    tab.classList.add("is-active");
    document.querySelector(`#${tab.dataset.tab}`).classList.add("is-active");
  });
});

elements.projectsSignToggle.addEventListener("click", () => setProjectsView("sign"));
elements.projectsProgressToggle.addEventListener("click", () => setProjectsView("progress"));

window.setInterval(() => {
  const now = Date.now();
  const elapsed = Math.min((now - lastTick) / 1000, 5);
  lastTick = now;
  // Com o jogo encerrado, o tempo para: a tela de fim de jogo fica até o reset.
  if (state.gameOver) return;

  const lines = getTeamRate() * elapsed;
  state.lines += lines;
  applyTeamProgress(elapsed);
  applyEmployeeProgress(elapsed);
  earn(lines * getQuality() / 100);
  progressEmployees(elapsed);

  // O tempo só avança com o jogo aberto: não há progresso offline.
  state.dayProgress += elapsed;
  while (!state.gameOver && state.dayProgress >= DAY_SECONDS) {
    state.dayProgress -= DAY_SECONDS;
    advanceDay();
  }
  render();
}, 250);

addLog("Ambiente de desenvolvimento iniciado.");
render();
