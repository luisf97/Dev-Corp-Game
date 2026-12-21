// Protótipo visual do menu Administrativo: os cadastros ficam só em memória e não afetam o jogo.
const adminSections = [
  {
    formId: "admin-project-form",
    listId: "admin-project-list",
    empty: "Nenhum projeto cadastrado.",
    title: (item) => item.name,
    detail: (item) => `${item.scope === "team" ? "Equipe" : "Individual"} · custo ${formatBrl(item.cost)} · ${formatCount(item.lines)} linhas · recompensa ${formatBrl(item.reward)} · +${item.reputation} REP`,
  },
  {
    formId: "admin-role-form",
    listId: "admin-role-list",
    empty: "Nenhum tipo de funcionário cadastrado.",
    title: (item) => `${item.name} (${item.icon})`,
    detail: (item) => `custo fixo ${formatBrl(item.baseCost)} · ${item.rate} linhas/s · salário mínimo ${formatBrl(item.salary)}`,
  },
  {
    formId: "admin-achievement-form",
    listId: "admin-achievement-list",
    empty: "Nenhuma conquista cadastrada.",
    title: (item) => item.name,
    detail: (item) => `${item.description} · ${item.reputation} de reputação`,
  },
];

const adminData = new Map();

function formatBrl(value) {
  return Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

function formatCount(value) {
  return Number(value).toLocaleString("pt-BR");
}

function renderAdminList(section) {
  const list = document.getElementById(section.listId);
  const items = adminData.get(section.formId);
  list.replaceChildren();

  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "requirements";
    empty.textContent = section.empty;
    list.append(empty);
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "card";
    const body = document.createElement("span");
    body.className = "card__body";
    const title = document.createElement("strong");
    title.textContent = section.title(item);
    const detail = document.createElement("small");
    detail.textContent = section.detail(item);
    body.append(title, detail);
    card.append(body);
    list.append(card);
  });
}

adminSections.forEach((section) => {
  const form = document.getElementById(section.formId);
  adminData.set(section.formId, []);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const item = {};
    Object.entries(data).forEach(([key, value]) => {
      const isNumeric = form.elements.namedItem(key).type === "number";
      item[key] = isNumeric ? Number(value) : value.trim();
    });
    adminData.get(section.formId).push(item);
    renderAdminList(section);
    form.reset();
  });

  renderAdminList(section);
});

const adminToggle = document.querySelector(".tab-group__toggle");
const adminItems = document.getElementById("admin-items");

adminToggle.addEventListener("click", () => {
  const open = adminItems.hidden;
  adminItems.hidden = !open;
  adminToggle.setAttribute("aria-expanded", String(open));
});
