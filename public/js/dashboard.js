requireAuthPage();

const MONTH_NAMES = [
  "Janeiro","Fevereiro","Março","Abril","Maio","Junho",
  "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"
];

const state = {
  categories: [],
  currentView: "dashboard",
  txEditingId: null,
  charts: {}
};

// ---------- Sidebar / nav ----------
const user = getUser();
if (user) document.getElementById("sidebarUser").textContent = user.name;

document.getElementById("logoutBtn").addEventListener("click", () => {
  clearSession();
  window.location.href = "login.html";
});

document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", () => switchView(item.dataset.view));
});

function switchView(view) {
  state.currentView = view;
  document.querySelectorAll(".nav-item").forEach((i) => i.classList.toggle("active", i.dataset.view === view));
  document.querySelectorAll(".view").forEach((v) => v.classList.add("hidden"));
  document.getElementById(`view-${view}`).classList.remove("hidden");

  if (view === "dashboard") loadDashboard();
  if (view === "transactions") loadTransactions();
  if (view === "categories") loadCategories();
  if (view === "reports") loadReports();
}

// ---------- Month/Year selects ----------
function populateMonthYear(monthSelectId, yearSelectId) {
  const monthSel = document.getElementById(monthSelectId);
  const yearSel = document.getElementById(yearSelectId);
  const now = new Date();

  monthSel.innerHTML = MONTH_NAMES.map((m, i) =>
    `<option value="${i + 1}" ${i + 1 === now.getMonth() + 1 ? "selected" : ""}>${m}</option>`
  ).join("");

  const years = [];
  for (let y = now.getFullYear() - 3; y <= now.getFullYear() + 1; y++) years.push(y);
  yearSel.innerHTML = years.map((y) =>
    `<option value="${y}" ${y === now.getFullYear() ? "selected" : ""}>${y}</option>`
  ).join("");
}

populateMonthYear("dashMonth", "dashYear");
populateMonthYear("txMonth", "txYear");
populateMonthYear("repMonth", "repYear");

document.getElementById("dashMonth").addEventListener("change", loadDashboard);
document.getElementById("dashYear").addEventListener("change", loadDashboard);
document.getElementById("repMonth").addEventListener("change", loadReports);
document.getElementById("repYear").addEventListener("change", loadReports);

["txMonth", "txYear", "txType", "txCategory", "txSearch"].forEach((id) => {
  const el = document.getElementById(id);
  el.addEventListener(id === "txSearch" ? "input" : "change", debounce(loadTransactions, 250));
});

function debounce(fn, delay) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}

// ---------- Categories cache ----------
async function loadCategoriesCache() {
  const data = await api("/categories");
  state.categories = data.categories;

  const txCatFilter = document.getElementById("txCategory");
  txCatFilter.innerHTML = `<option value="">Todas categorias</option>` +
    state.categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
}

function categoryDot(color) {
  return `<span class="cat-dot" style="background:${color || "#8B93A0"}"></span>`;
}

// ---------- Ledger row rendering ----------
function renderLedgerRows(container, transactions, { editable = true, empty = "Nenhum lançamento encontrado." } = {}) {
  if (!transactions.length) {
    container.innerHTML = `<div class="empty-state"><div class="em-title">Nada por aqui ainda</div><p>${empty}</p></div>`;
    return;
  }

  const rows = transactions.map((t) => `
    <div class="ledger-row" data-id="${t.id}">
      <div class="ledger-date">${formatDate(t.date)}</div>
      <div class="ledger-desc">${escapeHtml(t.description || "(sem descrição)")}</div>
      <div class="ledger-cat">${categoryDot(t.category_color)} ${escapeHtml(t.category_name || "Sem categoria")}</div>
      <div class="ledger-amount ${t.type}">${t.type === "expense" ? "-" : "+"} ${formatCurrency(t.amount)}</div>
      ${editable ? `
      <div class="ledger-actions">
        <button class="icon-btn edit-tx" title="Editar">✎</button>
        <button class="icon-btn del-tx" title="Excluir">✕</button>
      </div>` : `<div></div>`}
    </div>
  `).join("");

  container.innerHTML = `
    <div class="ledger-row head">
      <div>Data</div><div>Descrição</div><div>Categoria</div><div style="text-align:right">Valor</div><div></div>
    </div>
    ${rows}
  `;

  if (editable) {
    container.querySelectorAll(".edit-tx").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const id = e.target.closest(".ledger-row").dataset.id;
        const tx = transactions.find((t) => String(t.id) === id);
        openTxModal(tx);
      });
    });
    container.querySelectorAll(".del-tx").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const id = e.target.closest(".ledger-row").dataset.id;
        if (!confirm("Excluir este lançamento?")) return;
        await api(`/transactions/${id}`, { method: "DELETE" });
        if (state.currentView === "dashboard") loadDashboard();
        if (state.currentView === "transactions") loadTransactions();
      });
    });
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Dashboard ----------
async function loadDashboard() {
  await loadCategoriesCache();
  const month = document.getElementById("dashMonth").value;
  const year = document.getElementById("dashYear").value;

  const [summary, trend, byCategory, recent] = await Promise.all([
    api(`/reports/summary?month=${month}&year=${year}`),
    api(`/reports/trend?months=6`),
    api(`/reports/by-category?month=${month}&year=${year}&type=expense`),
    api(`/transactions?month=${month}&year=${year}`)
  ]);

  document.getElementById("sumIncome").textContent = formatCurrency(summary.income);
  document.getElementById("sumExpense").textContent = formatCurrency(summary.expense);
  const balanceEl = document.getElementById("sumBalance");
  balanceEl.textContent = formatCurrency(summary.balance);
  balanceEl.className = "summary-value num " + (summary.balance >= 0 ? "pos" : "neg");

  renderTrendChart(trend.trend);
  renderPieChart(byCategory.categories);

  renderLedgerRows(document.getElementById("recentLedger"), recent.transactions.slice(0, 6));
}

function renderTrendChart(trend) {
  const ctx = document.getElementById("trendChart");
  const labels = trend.map((t) => {
    const [y, m] = t.period.split("-");
    return `${MONTH_NAMES[parseInt(m, 10) - 1].slice(0, 3)}/${y.slice(2)}`;
  });

  if (state.charts.trend) state.charts.trend.destroy();
  state.charts.trend = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "Receitas", data: trend.map((t) => t.income), backgroundColor: "#1F9D6E", borderRadius: 4 },
        { label: "Despesas", data: trend.map((t) => t.expense), backgroundColor: "#A8442E", borderRadius: 4 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { family: "Inter", size: 12 } } } },
      scales: {
        y: { ticks: { callback: (v) => "R$ " + v }, grid: { color: "#E3E3DD" } },
        x: { grid: { display: false } }
      }
    }
  });
}

function renderPieChart(categories) {
  const ctx = document.getElementById("pieChart");
  const filtered = categories.filter((c) => c.total > 0);

  if (state.charts.pie) state.charts.pie.destroy();

  if (!filtered.length) {
    ctx.getContext("2d").clearRect(0, 0, ctx.width, ctx.height);
    return;
  }

  state.charts.pie = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: filtered.map((c) => c.name || "Sem categoria"),
      datasets: [{ data: filtered.map((c) => c.total), backgroundColor: filtered.map((c) => c.color || "#8B93A0") }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { family: "Inter", size: 11 } } } }
    }
  });
}

// ---------- Transactions ----------
async function loadTransactions() {
  if (!state.categories.length) await loadCategoriesCache();

  const params = new URLSearchParams();
  const month = document.getElementById("txMonth").value;
  const year = document.getElementById("txYear").value;
  const type = document.getElementById("txType").value;
  const categoryId = document.getElementById("txCategory").value;
  const search = document.getElementById("txSearch").value.trim();

  if (month) params.set("month", month);
  if (year) params.set("year", year);
  if (type) params.set("type", type);
  if (categoryId) params.set("categoryId", categoryId);
  if (search) params.set("search", search);

  const data = await api(`/transactions?${params.toString()}`);
  renderLedgerRows(document.getElementById("txLedger"), data.transactions);
}

// ---------- Transaction modal ----------
const txModalOverlay = document.getElementById("txModalOverlay");
const txForm = document.getElementById("txForm");
let currentTxType = "expense";

document.getElementById("fabAdd").addEventListener("click", () => openTxModal());
document.getElementById("txCancelBtn").addEventListener("click", closeTxModal);

document.getElementById("txTypeToggle").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  currentTxType = btn.dataset.type;
  document.querySelectorAll("#txTypeToggle button").forEach((b) => b.classList.toggle("active", b === btn));
  populateTxCategorySelect();
});

function populateTxCategorySelect(selectedId) {
  const sel = document.getElementById("txCategorySelect");
  const filtered = state.categories.filter((c) => c.type === currentTxType);
  sel.innerHTML = filtered.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  if (selectedId) sel.value = selectedId;
}

async function openTxModal(tx) {
  if (!state.categories.length) await loadCategoriesCache();

  state.txEditingId = tx ? tx.id : null;
  document.getElementById("txModalTitle").textContent = tx ? "Editar lançamento" : "Novo lançamento";
  document.getElementById("txDescription").value = tx ? tx.description : "";
  document.getElementById("txAmount").value = tx ? tx.amount : "";
  document.getElementById("txDate").value = tx ? tx.date : new Date().toISOString().slice(0, 10);

  currentTxType = tx ? tx.type : "expense";
  document.querySelectorAll("#txTypeToggle button").forEach((b) => b.classList.toggle("active", b.dataset.type === currentTxType));
  populateTxCategorySelect(tx ? tx.category_id : null);

  txModalOverlay.classList.add("show");
}

function closeTxModal() {
  txModalOverlay.classList.remove("show");
  txForm.reset();
  state.txEditingId = null;
}

txForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    type: currentTxType,
    description: document.getElementById("txDescription").value.trim(),
    amount: parseFloat(document.getElementById("txAmount").value),
    date: document.getElementById("txDate").value,
    categoryId: document.getElementById("txCategorySelect").value || null
  };

  if (state.txEditingId) {
    await api(`/transactions/${state.txEditingId}`, { method: "PUT", body: JSON.stringify(payload) });
  } else {
    await api("/transactions", { method: "POST", body: JSON.stringify(payload) });
  }

  closeTxModal();
  if (state.currentView === "dashboard") loadDashboard();
  if (state.currentView === "transactions") loadTransactions();
});

// ---------- Categories view ----------
async function loadCategories() {
  await loadCategoriesCache();
  const grid = document.getElementById("catGrid");

  if (!state.categories.length) {
    grid.innerHTML = `<div class="empty-state"><div class="em-title">Nenhuma categoria</div><p>Crie sua primeira categoria.</p></div>`;
    return;
  }

  grid.innerHTML = state.categories.map((c) => `
    <div class="cat-card" data-id="${c.id}">
      <span class="cat-swatch" style="background:${c.color}"></span>
      <div class="cat-info">
        <div class="cat-name">${escapeHtml(c.name)}</div>
        <div class="cat-type">${c.type === "income" ? "Receita" : "Despesa"}</div>
      </div>
      <button class="icon-btn del-cat" title="Excluir">✕</button>
    </div>
  `).join("");

  grid.querySelectorAll(".del-cat").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.target.closest(".cat-card").dataset.id;
      if (!confirm("Excluir esta categoria? Lançamentos vinculados ficarão sem categoria.")) return;
      await api(`/categories/${id}`, { method: "DELETE" });
      loadCategories();
    });
  });
}

// ---------- Category modal ----------
const catModalOverlay = document.getElementById("catModalOverlay");
const catForm = document.getElementById("catForm");
let currentCatType = "expense";

document.getElementById("newCategoryBtn").addEventListener("click", () => {
  catForm.reset();
  document.getElementById("catColor").value = "#5B6472";
  currentCatType = "expense";
  document.querySelectorAll("#catTypeToggle button").forEach((b) => b.classList.toggle("active", b.dataset.type === "expense"));
  catModalOverlay.classList.add("show");
});
document.getElementById("catCancelBtn").addEventListener("click", () => catModalOverlay.classList.remove("show"));

document.getElementById("catTypeToggle").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  currentCatType = btn.dataset.type;
  document.querySelectorAll("#catTypeToggle button").forEach((b) => b.classList.toggle("active", b === btn));
});

catForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    name: document.getElementById("catName").value.trim(),
    type: currentCatType,
    color: document.getElementById("catColor").value
  };
  await api("/categories", { method: "POST", body: JSON.stringify(payload) });
  catModalOverlay.classList.remove("show");
  catForm.reset();
  loadCategories();
});

// ---------- Reports ----------
async function loadReports() {
  if (!state.categories.length) await loadCategoriesCache();

  const month = document.getElementById("repMonth").value;
  const year = document.getElementById("repYear").value;

  const [income, expense] = await Promise.all([
    api(`/reports/by-category?month=${month}&year=${year}&type=income`),
    api(`/reports/by-category?month=${month}&year=${year}&type=expense`)
  ]);

  renderReportChart("repIncomeChart", "repChartIncome", income.categories);
  renderReportChart("repExpenseChart", "repChartExpense", expense.categories);

  const combined = [...income.categories, ...expense.categories].filter((c) => c.total > 0);
  const table = document.getElementById("repTable");

  if (!combined.length) {
    table.innerHTML = `<div class="empty-state"><div class="em-title">Sem dados no período</div><p>Selecione outro mês/ano.</p></div>`;
    return;
  }

  table.innerHTML = `
    <div class="ledger-row head">
      <div>Tipo</div><div>Categoria</div><div></div><div style="text-align:right">Total</div><div></div>
    </div>
    ${combined.map((c) => `
      <div class="ledger-row">
        <div class="ledger-date">${c.type === "income" ? "Receita" : "Despesa"}</div>
        <div class="ledger-desc">${categoryDot(c.color)} ${escapeHtml(c.name || "Sem categoria")}</div>
        <div></div>
        <div class="ledger-amount ${c.type}">${formatCurrency(c.total)}</div>
        <div></div>
      </div>
    `).join("")}
  `;
}

function renderReportChart(canvasId, chartKey, categories) {
  const ctx = document.getElementById(canvasId);
  const filtered = categories.filter((c) => c.total > 0);

  if (state.charts[chartKey]) state.charts[chartKey].destroy();
  if (!filtered.length) {
    ctx.getContext("2d").clearRect(0, 0, ctx.width, ctx.height);
    return;
  }

  state.charts[chartKey] = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: filtered.map((c) => c.name || "Sem categoria"),
      datasets: [{ data: filtered.map((c) => c.total), backgroundColor: filtered.map((c) => c.color || "#8B93A0") }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { family: "Inter", size: 11 } } } }
    }
  });
}

// ---------- Init ----------
loadDashboard();
