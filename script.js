const $ = (selector) => document.querySelector(selector);

const elements = {
  money: $("#money"),
  reputation: $("#reputation"),
  tech: $("#tech"),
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
  serverList: $("#server-list"),
  exitPreview: $("#exit-preview"),
  prestige: $("#prestige"),
  reset: $("#reset"),
  toast: $("#toast"),
};

const roleDefinitions = [
  { id: "intern", name: "Estagiário", icon: "I", baseCost: 120, scaling: 1.35, rate: 2, salary: 25, clickBonus: 0.1, nextRole: "junior", unlock: 0 },
  { id: "junior", name: "Dev Junior", icon: "J", baseCost: 650, scaling: 1.4, rate: 12, salary: 110, clickBonus: 0.5, nextRole: "pleno", unlock: 0 },
  { id: "pleno", name: "Dev Pleno", icon: "P", baseCost: 1800, scaling: 1.42, rate: 30, salary: 220, clickBonus: 1, nextRole: "senior", unlock: 1 },
  { id: "senior", name: "Dev Senior", icon: "S", baseCost: 2800, scaling: 1.45, rate: 55, salary: 420, clickBonus: 2, unlock: 2 },
  { id: "designer", name: "Designer", icon: "D", baseCost: 2200, scaling: 1.4, salary: 260, moneyBonus: 0.05, unlock: 1 },
  { id: "techlead", name: "Tech Lead", icon: "TL", baseCost: 7000, scaling: 1.5, rate: 40, salary: 700, teamBonus: 0.1, unlock: 3 },
];

const companyTiers = [
  { name: "Freelancer", reputation: 0, completedProjects: 0, employees: 0, totalEarned: 0 },
  { name: "Indie Studio", reputation: 30, completedProjects: 1, employees: 2, totalEarned: 300 },
  { name: "Startup", reputation: 100, completedProjects: 3, employees: 5, totalEarned: 3000 },
  { name: "Software House", reputation: 300, completedProjects: 6, employees: 10, totalEarned: 15000 },
  { name: "Empresa Consolidada", reputation: 800, completedProjects: 12, employees: 18, totalEarned: 80000 },
];

const GAME_MONTH_SECONDS = 60;
const XP_PER_SECOND = 1;
const XP_PER_LEVEL = 30;
const PROMOTION_LEVEL = 10;

const projectDefinitions = [
  { id: "landing", name: "Landing page", icon: "LP", cost: 80, lines: 250, reward: 180, reputation: 8, duration: 12 },
  { id: "api", name: "API REST", icon: "API", cost: 500, lines: 1800, reward: 900, reputation: 25, duration: 24 },
  { id: "app", name: "Aplicativo web", icon: "APP", cost: 2200, lines: 8500, reward: 4200, reputation: 90, duration: 42 },
  { id: "saas", name: "Plataforma SaaS", icon: "SaaS", cost: 9000, lines: 35000, reward: 18000, reputation: 320, duration: 75 },
];

const serverDefinitions = [
  { id: "ci", name: "CI/CD Pipeline", icon: "CI", effect: "+1 qualidade", baseCost: 350, scaling: 1.9, quality: 1 },
  { id: "server", name: "Servidores cloud", icon: "VM", effect: "+20% linhas/s", baseCost: 1400, scaling: 2, production: 0.2 },
  { id: "tests", name: "Suite de testes", icon: "TS", effect: "+3 qualidade", baseCost: 3200, scaling: 2.1, quality: 3 },
];

function defaultState() {
  return {
    money: 40,
    reputation: 0,
    tech: 0,
    lines: 0,
    employees: [],
    nextEmployeeId: 1,
    companyTier: 0,
    completedProjects: 0,
    totalEarned: 0,
    servers: {},
    projects: {},
    activeProjects: [],
    payrollElapsed: 0,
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
        salary: Number.isFinite(employee.salary) ? employee.salary : role.salary,
      };
    });
    loaded.nextEmployeeId = loaded.employees.reduce((max, employee) => Math.max(max, employee.id), 0) + 1;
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
  return `$${formatNumber(value)}`;
}

function saveState() {
  localStorage.setItem("dev-tycoon-state", JSON.stringify(state));
}

function getRole(id) {
  return roleDefinitions.find((role) => role.id === id);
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

function getRateMultiplier() {
  return (1 + getServerLevel("server") * 0.2 + sumRoleBonus("teamBonus")) * getPrestigeMultiplier();
}

function getEmployeeRate(employee) {
  const role = getRole(employee.role);
  return (role.rate || 0) * (1 + (employee.level - 1) * 0.1) * getRateMultiplier();
}

function getTeamRate() {
  return state.employees.reduce((total, employee) => total + getEmployeeRate(employee), 0);
}

function getClickLines() {
  return (1 + sumRoleBonus("clickBonus")) * getPrestigeMultiplier();
}

function getMoneyMultiplier() {
  return 1 + sumRoleBonus("moneyBonus");
}

function earn(amount) {
  const gain = amount * getMoneyMultiplier();
  state.money += gain;
  state.totalEarned += gain;
}

function getQuality() {
  const ci = getServerLevel("ci");
  const tests = getServerLevel("tests");
  return Math.min(100, 100 + ci + tests * 3);
}

function getPrestigeMultiplier() {
  return 1 + state.tech * 0.5;
}

function getUpgradeCost(definition) {
  return Math.floor(definition.baseCost * definition.scaling ** getServerLevel(definition.id));
}

function getHiringCost(role) {
  return Math.floor(role.baseCost * role.scaling ** getEmployeesByRole(role.id));
}

function getPayrollCost() {
  return state.employees.reduce((total, employee) => total + employee.salary, 0);
}

function getNextTier() {
  return companyTiers[state.companyTier + 1];
}

function meetsTier(tier) {
  return state.reputation >= tier.reputation
    && state.completedProjects >= tier.completedProjects
    && state.employees.length >= tier.employees
    && state.totalEarned >= tier.totalEarned;
}

function updateCompanyTier() {
  let reached = state.companyTier;
  while (companyTiers[reached + 1] && meetsTier(companyTiers[reached + 1])) reached += 1;
  if (reached === state.companyTier) return;

  state.companyTier = reached;
  addLog(`Empresa evoluiu para ${companyTiers[reached].name}.`);
  showToast(`Nova fase: ${companyTiers[reached].name}`);
}

function getCompanyProgress() {
  const next = getNextTier();
  if (!next) return 100;
  const ratios = [
    state.reputation / next.reputation,
    state.completedProjects / next.completedProjects,
    state.employees.length / next.employees,
    state.totalEarned / next.totalEarned,
  ];
  return Math.floor(Math.min(1, ...ratios) * 100);
}

function getNextTierText() {
  const next = getNextTier();
  if (!next) return "Nível máximo da empresa alcançado";
  return `Próximo: ${next.name} · ${next.reputation} REP · ${next.completedProjects} projetos · ${next.employees} funcionários · ${moneyText(next.totalEarned)} ganhos`;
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

function buildHiringCard(role) {
  const form = document.createElement("form");
  form.className = "card";
  form.innerHTML = `
    <span class="card__icon">${role.icon}</span>
    <span class="card__body">
      <strong></strong>
      <small></small>
      <span class="hire-fields">
        <input name="name" type="text" maxlength="24" placeholder="Nome" required>
        <input name="salary" type="number" min="${role.salary}" step="1" value="${role.salary}" aria-label="Salário mensal" required>
      </span>
    </span>
    <button class="card__button" type="submit"></button>
  `;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = form.elements.namedItem("name").value.trim();
    const salary = Number(form.elements.namedItem("salary").value);
    if (hireEmployee(role, name, salary)) form.reset();
  });
  return form;
}

function updateHiringCard(role, form) {
  const unlocked = state.companyTier >= role.unlock;
  const cost = getHiringCost(role);
  form.querySelector("strong").textContent = `${role.name} · ${getEmployeesByRole(role.id)} na equipe`;
  form.querySelector("small").textContent = unlocked
    ? describeRole(role)
    : `Desbloqueia em ${companyTiers[role.unlock].name}`;
  form.querySelectorAll("input").forEach((input) => {
    input.disabled = !unlocked;
  });
  const button = form.querySelector("button");
  button.textContent = `Contratar · ${moneyText(cost)}`;
  button.disabled = !unlocked || state.money < cost;
}

function renderHiring() {
  roleDefinitions.forEach((role) => {
    if (!hiringCards.has(role.id)) {
      const form = buildHiringCard(role);
      hiringCards.set(role.id, form);
      elements.hiringList.append(form);
    }
    updateHiringCard(role, hiringCards.get(role.id));
  });
}

function renderEmployees() {
  elements.employeeList.replaceChildren();
  if (state.employees.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Nenhum funcionário contratado.";
    elements.employeeList.append(empty);
    return;
  }

  state.employees.forEach((employee) => {
    const role = getRole(employee.role);
    const nextRole = role.nextRole ? getRole(role.nextRole) : null;
    const rate = role.rate ? `${formatNumber(getEmployeeRate(employee))} linhas/s · ` : "";
    const card = document.createElement("article");
    card.className = "card";
    const levelText = nextRole ? `Nível ${employee.level}/${PROMOTION_LEVEL}` : `Nível ${employee.level}`;
    card.innerHTML = `
      <span class="card__icon">${role.icon}</span>
      <span>
        <strong>${getEmployeeName(employee)} · ${levelText}</strong>
        <small>${rate}${moneyText(employee.salary)}/mês${nextRole ? ` · vira ${nextRole.name} no nível ${PROMOTION_LEVEL}` : ""}</small>
        <div class="progress__track"><i style="width:${(employee.xp / XP_PER_LEVEL) * 100}%"></i></div>
      </span>
      <button class="card__button card__button--danger" type="button">Demitir</button>
    `;
    card.querySelector("button").addEventListener("click", () => dismissEmployee(employee.id));
    elements.employeeList.append(card);
  });
}

function hireEmployee(role, name, salary) {
  const cost = getHiringCost(role);
  if (state.companyTier < role.unlock || state.money < cost) return false;
  if (!name || !Number.isInteger(salary) || salary < role.salary) return false;

  state.money -= cost;
  state.employees.push({ id: state.nextEmployeeId, name, role: role.id, level: 1, xp: 0, salary });
  state.nextEmployeeId += 1;
  addLog(`${name} contratado como ${role.name}. Equipe: ${state.employees.length}.`);
  showToast(`${name} contratado · folha +${moneyText(salary)}`);
  render();
  return true;
}

function dismissEmployee(id) {
  const employee = state.employees.find((item) => item.id === id);
  if (!employee) return;

  state.employees = state.employees.filter((item) => item.id !== id);
  addLog(`${getEmployeeName(employee)} demitido. Equipe: ${state.employees.length}.`);
  showToast(`${employee.name} demitido · folha -${moneyText(employee.salary)}`);
  render();
}

function promoteEmployee(employee) {
  const previous = getRole(employee.role);
  const next = getRole(previous.nextRole);
  employee.role = next.id;
  employee.salary = Math.max(employee.salary, next.salary);
  employee.level = 1;
  employee.xp = 0;
  addLog(`${getEmployeeName(employee)} foi promovido.`);
  showToast(`Promoção: ${next.name}`);
}

function progressEmployees(seconds) {
  state.employees.forEach((employee) => {
    employee.xp += seconds * XP_PER_SECOND;
    while (employee.xp >= XP_PER_LEVEL) {
      employee.xp -= XP_PER_LEVEL;
      employee.level += 1;
      if (employee.level >= PROMOTION_LEVEL && getRole(employee.role).nextRole) {
        promoteEmployee(employee);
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

function renderProjects() {
  elements.projectList.replaceChildren();
  projectDefinitions.forEach((project) => {
    const active = state.activeProjects.find((item) => item.id === project.id);
    const card = document.createElement("article");
    card.className = `card project-card${active ? " is-active" : ""}`;
    const progress = active
      ? Math.min(100, (active.lines / project.lines) * 100)
      : 0;

    card.innerHTML = `
      <span class="card__icon">${project.icon}</span>
      <span>
        <strong>${project.name}</strong>
        <small>${formatNumber(project.lines)} linhas · ${moneyText(project.reward)} · +${project.reputation} REP</small>
      </span>
      ${active
        ? `<div class="project-progress"><i style="width:${progress}%"></i></div>`
        : `<button class="card__button project-card__buy" type="button" ${state.money < project.cost ? "disabled" : ""}>Iniciar · ${moneyText(project.cost)}</button>`}
    `;

    if (!active) {
      card.querySelector("button").addEventListener("click", () => startProject(project));
    }
    elements.projectList.append(card);
  });
}

function renderServers() {
  elements.serverList.replaceChildren();
  serverDefinitions.forEach((server) => {
    const level = getServerLevel(server.id);
    const cost = getUpgradeCost(server);
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <span class="card__icon">${server.icon}</span>
      <span>
        <strong>${server.name} · Nv. ${level}</strong>
        <small>${server.effect}</small>
      </span>
      <button class="card__button" type="button" ${state.money < cost ? "disabled" : ""}>${moneyText(cost)}</button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      if (state.money < cost) return;
      state.money -= cost;
      state.servers[server.id] = level + 1;
      addLog(`${server.name} foi atualizado.`);
      render();
    });
    elements.serverList.append(card);
  });

  const reward = getPrestigeReward();
  elements.exitPreview.textContent = reward > 0
    ? `Fundar uma startup com ${reward} crédito${reward === 1 ? "" : "s"} técnico${reward === 1 ? "" : "s"}`
    : "Consiga 500 reputação para fundar uma startup";
  elements.prestige.disabled = reward <= 0;
}

function getPrestigeReward() {
  return Math.floor(Math.sqrt(state.reputation / 500));
}

function startProject(project) {
  if (state.money < project.cost) return;
  if (state.activeProjects.some((item) => item.id === project.id)) return;
  state.money -= project.cost;
  state.activeProjects.push({ id: project.id, lines: 0, elapsed: 0 });
  addLog(`Contrato iniciado: ${project.name}.`);
  showToast(`Projeto iniciado: ${project.name}`);
  render();
}

function applyProjectProgress(lines) {
  const activeIds = [...state.activeProjects.map((item) => item.id)];
  activeIds.forEach((id) => {
    const active = state.activeProjects.find((item) => item.id === id);
    const project = projectDefinitions.find((item) => item.id === id);
    active.lines += lines * (0.45 + getQuality() / 200);
    if (active.lines >= project.lines) completeProject(project);
  });
}

function completeProject(project) {
  state.activeProjects = state.activeProjects.filter((item) => item.id !== project.id);
  earn(project.reward * (getQuality() / 100));
  state.completedProjects += 1;
  state.reputation += project.reputation;
  addLog(`Contrato concluído: ${project.name}.`);
  showToast(`Projeto entregue: ${project.name}`);
}

function render() {
  updateCompanyTier();
  const levelProgress = getCompanyProgress();
  elements.money.textContent = moneyText(state.money);
  elements.reputation.textContent = formatNumber(state.reputation);
  elements.tech.textContent = state.tech;
  elements.levelName.textContent = companyTiers[state.companyTier].name;
  elements.linesPerSecond.textContent = formatNumber(getTeamRate());
  elements.quality.textContent = `${getQuality()}%`;
  elements.activeContracts.textContent = state.activeProjects.length;
  elements.payrollAmount.textContent = moneyText(getPayrollCost());
  elements.payrollCountdown.textContent = `${Math.ceil(GAME_MONTH_SECONDS - state.payrollElapsed)}s`;
  elements.levelProgress.textContent = `${levelProgress}%`;
  elements.levelBar.style.width = `${levelProgress}%`;
  elements.levelRequirements.textContent = getNextTierText();
  elements.buildValue.textContent = `+${formatNumber(getClickLines())} linhas`;
  renderHiring();
  renderEmployees();
  renderProjects();
  renderServers();
  saveState();
}

elements.build.addEventListener("click", () => {
  const lines = getClickLines();
  state.lines += lines;
  const revenue = lines * getQuality() / 100;
  earn(revenue);
  applyProjectProgress(lines);
  elements.build.classList.add("is-active");
  elements.buildOutput.textContent =
    `compiled ${formatNumber(state.lines)} lines · +${moneyText(revenue * getMoneyMultiplier())}`;
  window.setTimeout(() => elements.build.classList.remove("is-active"), 90);
  render();
});

elements.prestige.addEventListener("click", () => {
  const reward = getPrestigeReward();
  if (reward <= 0) return;
  state.tech += reward;
  state = { ...defaultState(), tech: state.tech };
  addLog(`Nova startup fundada: +${reward} crédito técnico.`);
  showToast("Nova empresa fundada");
  render();
});

elements.reset.addEventListener("click", () => {
  if (!window.confirm("Resetar todo o progresso de DevCorp?")) return;
  state = defaultState();
  elements.log.replaceChildren();
  addLog("Progresso resetado.");
  render();
});

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.remove("is-active"));
    document.querySelectorAll(".page").forEach((page) => page.classList.remove("is-active"));
    tab.classList.add("is-active");
    document.querySelector(`#${tab.dataset.tab}`).classList.add("is-active");
  });
});

window.setInterval(() => {
  const now = Date.now();
  const elapsed = Math.min((now - lastTick) / 1000, 5);
  lastTick = now;

  const lines = getTeamRate() * elapsed;
  state.lines += lines;
  applyProjectProgress(lines);
  earn(lines * getQuality() / 100);
  progressEmployees(elapsed);

  state.payrollElapsed += elapsed;
  while (state.payrollElapsed >= GAME_MONTH_SECONDS) {
    processPayroll();
    state.payrollElapsed -= GAME_MONTH_SECONDS;
  }
  render();
}, 250);

addLog("Ambiente de desenvolvimento iniciado.");
render();
