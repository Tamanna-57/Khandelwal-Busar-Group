import "./admin.css";

const form = document.getElementById("login");
const input = document.getElementById("password");
const button = document.getElementById("submit");
const error = document.getElementById("error");
const params = new URLSearchParams(location.search);
const wanted = params.get("next") || "/admin";
const next = wanted.startsWith("/") && !wanted.startsWith("//") ? wanted : "/admin";

function showError(text) {
  error.textContent = text;
  error.hidden = !text;
}

fetch("/api/admin/session")
  .then((r) => r.json())
  .then(({ configured }) => {
    if (configured) return;
    document.getElementById("notConfigured").hidden = false;
    input.disabled = true;
    button.disabled = true;
  })
  .catch(() => {});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  showError("");
  button.disabled = true;
  button.textContent = "Signing in…";
  try {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: input.value }),
    });
    if (res.ok) {
      location.replace(next);
      return;
    }
    const data = await res.json().catch(() => ({}));
    showError(data.error || "Incorrect password.");
    input.select();
  } catch {
    showError("Could not reach the server.");
  }
  button.disabled = false;
  button.textContent = "Sign in";
});
