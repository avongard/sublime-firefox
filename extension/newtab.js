const $ = (id) => document.getElementById(id);
const status = $("status");

function showStatus(message) {
  status.textContent = message;
}

async function call(endpoint, payload = {}, onError = showStatus) {
  try {
    const res = await fetch(CONFIG.BASE + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Token": CONFIG.TOKEN },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError("Error: " + (data.error || res.status));
      return null;
    }
    return data;
  } catch (e) {
    onError("Can't reach Sublime. Is it running?");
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

// ---- File preview ----
let previewRequest = 0;
async function showPreview(path) {
  const request = ++previewRequest;
  $("preview").hidden = !path;
  $("preview-path").textContent = path;
  $("preview-text").textContent = "";
  $("preview-note").textContent = path ? "Loading…" : "";
  if (!path) return;

  let error = "";
  const r = await call("/read", { path }, (message) => { error = message; });
  if (request !== previewRequest) return; // a newer preview has replaced this one
  $("preview-text").textContent = r ? r.text : "";
  $("preview-note").textContent = r ? (r.text ? "" : "This file is empty.") : error;
}

// ---- File target (starts empty in every new tab) ----
// Versions before 1.1 saved the last path; clear it.
try { localStorage.removeItem("target"); } catch (e) {}
function setTarget(path) {
  $("target").value = path;
  showPreview(path);
}
$("target").addEventListener("change", () => showPreview($("target").value.trim()));
$("preview-refresh").addEventListener("click", () => showPreview($("preview-path").textContent));

// Read only: shows the file without making it the append target.
$("read").addEventListener("click", async () => {
  const path = await pick("open");
  if (path) showPreview(path);
});

// ---- Scratchpad ----
// Grow the box with its text; CSS sets the smallest and largest height.
function fitText() {
  const box = $("text");
  box.style.height = "auto";
  const borders = box.offsetHeight - box.clientHeight;
  box.style.height = box.scrollHeight + borders + "px";
}
$("text").addEventListener("input", fitText);
window.addEventListener("resize", fitText);
fitText();

$("browse-target").addEventListener("click", async () => {
  const p = await pick("open");
  if (p) setTarget(p);
});

$("append").addEventListener("click", async () => {
  let path = $("target").value.trim();
  if (!path) path = await pick("open");
  if (!path) return;
  $("target").value = path;
  const r = await call("/write", { path, text: $("text").value, mode: "append" });
  if (r) {
    setTarget(path);
    status.textContent = "Appended to " + path;
  }
});

$("saveas").addEventListener("click", async () => {
  const path = await pick("save");
  if (!path) return;
  const r = await call("/write", { path, text: $("text").value, mode: "overwrite" });
  if (r) {
    setTarget(path);
    status.textContent = "Saved to " + path;
  }
});