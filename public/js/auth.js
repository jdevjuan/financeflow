// Redireciona para o dashboard se já estiver autenticado
if (getToken() && (location.pathname.endsWith("login.html") || location.pathname.endsWith("register.html"))) {
  window.location.href = "index.html";
}

function showError(message) {
  const el = document.getElementById("errorMsg");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
      const data = await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      setSession(data.token, data.user);
      window.location.href = "index.html";
    } catch (err) {
      showError(err.message);
    }
  });
}

const registerForm = document.getElementById("registerForm");
if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
      const data = await api("/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password })
      });
      setSession(data.token, data.user);
      window.location.href = "index.html";
    } catch (err) {
      showError(err.message);
    }
  });
}
