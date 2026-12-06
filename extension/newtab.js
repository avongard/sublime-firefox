const $ = (id) => document.getElementById(id);
const status = $("status");

async function call(endpoint, payload = {}) {
  try {
    const res = await fetch(CONFIG.BASE + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Token": CONFIG.TOKEN },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      status.textContent = "Error: " + (data.error || res.status);
      return null;
    }
    return data;
  } catch (e) {
    status.textContent = "Can't reach Sublime. Is it running?";
    return null;
  }
}

async function pick(kind) {
  status.textContent = "Waiting for the file dialog (check Sublime's window)…";
  const r = await call("/pick", { kind });
  if (r && r.path) {
    status.textContent = "";
    return r.path;
  }
  if (r) status.textContent = "Cancelled.";
  return null;
}

// ---- Theme: auto -> light -> dark ----
const root = document.documentElement;
function currentTheme() {
  return root.dataset.theme || "auto";
}
function renderThemeButton() {
  const labels = { auto: "Theme: auto", light: "Theme: light", dark: "Theme: dark" };
  $("theme").textContent = labels[currentTheme()];
}
$("theme").addEventListener("click", () => {
  const next = { auto: "light", light: "dark", dark: "auto" }[currentTheme()];
  if (next === "auto") delete root.dataset.theme;
  else root.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
  renderThemeButton();
});
renderThemeButton();

// ---- Remember the append target ----
try { $("target").value = localStorage.getItem("target") || ""; } catch (e) {}
function rememberTarget(p) {
  $("target").value = p;
  try { localStorage.setItem("target", p); } catch (e) {}
}

// ---- Scratchpad ----
$("send").addEventListener("click", async () => {
  const r = await call("/scratch", { text: $("text").value });
  if (r) status.textContent = "Sent.";
});

$("browse-target").addEventListener("click", async () => {
  const p = await pick("open");
  if (p) rememberTarget(p);
});

$("append").addEventListener("click", async () => {
  let path = $("target").value.trim();
  if (!path) path = await pick("open");
  if (!path) return;
  rememberTarget(path);
  const r = await call("/write", { path, text: $("text").value, mode: "append" });
  if (r) status.textContent = "Appended to " + path;
});

$("saveas").addEventListener("click", async () => {
  const path = await pick("save");
  if (!path) return;
  const r = await call("/write", { path, text: $("text").value, mode: "overwrite" });
  if (r) {
    rememberTarget(path);
    status.textContent = "Saved to " + path;
  }
});