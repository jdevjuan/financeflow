const API_BASE = "/api";

function getToken() {
  return localStorage.getItem("ff_token");
}

function setSession(token, user) {
  localStorage.setItem("ff_token", token);
  localStorage.setItem("ff_user", JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem("ff_token");
  localStorage.removeItem("ff_user");
}

function getUser() {
  const raw = localStorage.getItem("ff_user");
  return raw ? JSON.parse(raw) : null;
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearSession();
    window.location.href = "login.html";
    throw new Error("Sessão expirada");
  }

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Erro na requisição");
  }
  return data;
}

function requireAuthPage() {
  if (!getToken()) {
    window.location.href = "login.html";
  }
}

function formatCurrency(value) {
  return (value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}
