const $ = (id) => document.getElementById(id);
let token = localStorage.getItem("animalwiki_token");
let authMode = "login";
let animals = [];

function message(id, text, success = false) {
  $(id).textContent = text;
  $(id).className = success ? "message success" : "message";
}
function safe(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
async function api(url, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function showMain(user) {
  $("authPanel").classList.add("hidden");
  $("mainPanel").classList.remove("hidden");
  $("logout").classList.remove("hidden");
  $("welcome").textContent = `Welcome, ${user.username}`;
  loadAnimals();
}
function showAuth() {
  $("authPanel").classList.remove("hidden");
  $("mainPanel").classList.add("hidden");
  $("logout").classList.add("hidden");
  $("welcome").textContent = "";
}
function setMode(mode) {
  authMode = mode;
  $("loginTab").classList.toggle("active", mode === "login");
  $("registerTab").classList.toggle("active", mode === "register");
  $("authSubmit").textContent = mode === "login" ? "Log in" : "Create account";
  message("authMessage", "");
}
$("loginTab").addEventListener("click", () => setMode("login"));
$("registerTab").addEventListener("click", () => setMode("register"));

$("authForm").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const result = await api(`/api/auth/${authMode}`, {
      method: "POST",
      body: JSON.stringify({ username: $("username").value.trim(), password: $("password").value })
    });
    token = result.token;
    localStorage.setItem("animalwiki_token", token);
    $("password").value = "";
    showMain(result.user);
  } catch (error) { message("authMessage", error.message); }
});
$("logout").addEventListener("click", () => {
  token = null;
  localStorage.removeItem("animalwiki_token");
  showAuth();
});

async function loadAnimals() {
  try {
    animals = await api("/api/animals");
    $("animalCount").textContent = `${animals.length} animal${animals.length === 1 ? "" : "s"}`;
    renderAnimals();
  } catch (error) { $("animalList").innerHTML = `<p class="muted">${safe(error.message)}</p>`; }
}
const emojiFor = name => {
  const n = name.toLowerCase();
  if (n.includes("lion")) return "🦁";
  if (n.includes("elephant")) return "🐘";
  if (n.includes("panda")) return "🐼";
  if (n.includes("fox")) return "🦊";
  if (n.includes("wolf")) return "🐺";
  if (n.includes("tiger")) return "🐯";
  if (n.includes("bear")) return "🐻";
  if (n.includes("dolphin")) return "🐬";
  if (n.includes("eagle")) return "🦅";
  if (n.includes("turtle")) return "🐢";
  return "🐾";
};
function renderAnimals() {
  if (!animals.length) {
    $("animalList").innerHTML = '<p class="muted">Your encyclopedia is empty. Add your first animal using the form.</p>';
    return;
  }
  $("animalList").innerHTML = animals.map(a => `
    <article class="animal-card">
      <div class="animal-emoji">${emojiFor(a.name)}</div>
      <h3>${safe(a.name)}</h3>
      <div class="species">${safe(a.species)}</div>
      <p>${safe(a.description)}</p>
      <div class="animal-meta">Habitat: ${safe(a.habitat)}<br>Diet: ${safe(a.diet)}</div>
      <div class="card-actions">
        <button class="quiet" data-edit="${a.id}">Edit</button>
        <button class="quiet" data-delete="${a.id}">Delete</button>
      </div>
    </article>`).join("");
}
$("animalList").addEventListener("click", async event => {
  const id = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;
  if (id) {
    const a = animals.find(item => item.id === Number(id));
    $("editId").value = a.id;
    $("animalName").value = a.name;
    $("species").value = a.species;
    $("habitat").value = a.habitat;
    $("diet").value = a.diet;
    $("description").value = a.description;
    $("formTitle").textContent = "Edit animal";
    $("saveButton").textContent = "Save changes";
    $("cancelEdit").classList.remove("hidden");
    $("animalName").focus();
  }
  if (deleteId && confirm("Delete this animal entry?")) {
    try {
      await api(`/api/animals/${deleteId}`, { method: "DELETE" });
      message("formMessage", "Animal deleted.", true);
      await loadAnimals();
    } catch (error) { message("formMessage", error.message); }
  }
});
function resetForm() {
  $("animalForm").reset();
  $("editId").value = "";
  $("formTitle").textContent = "Add an animal";
  $("saveButton").textContent = "Add to encyclopedia";
  $("cancelEdit").classList.add("hidden");
}
$("animalForm").addEventListener("submit", async event => {
  event.preventDefault();
  const id = $("editId").value;
  const body = {
    name: $("animalName").value,
    species: $("species").value,
    habitat: $("habitat").value,
    diet: $("diet").value,
    description: $("description").value
  };
  try {
    await api(id ? `/api/animals/${id}` : "/api/animals", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body)
    });
    resetForm();
    message("formMessage", id ? "Animal updated." : "Animal added to your encyclopedia.", true);
    await loadAnimals();
  } catch (error) { message("formMessage", error.message); }
});
$("cancelEdit").addEventListener("click", resetForm);

$("searchForm").addEventListener("submit", async event => {
  event.preventDefault();
  const name = $("searchInput").value.trim();
  $("lookupResult").innerHTML = '<p class="muted">Searching Wikipedia...</p>';
  try {
    const result = await api(`/api/wiki/${encodeURIComponent(name)}`);
    $("lookupResult").innerHTML = `
      <article class="lookup-card">
        ${result.image ? `<img src="${safe(result.image)}" alt="${safe(result.title)}">` : ""}
        <div><div class="eyebrow">WIKIPEDIA RESULT</div><h3>${safe(result.title)}</h3>
          <p>${safe(result.description)} ${safe(result.extract)}</p>
          ${result.article ? `<a href="${safe(result.article)}" target="_blank" rel="noopener noreferrer">Read full Wikipedia article ↗</a>` : ""}
        </div>
      </article>`;
  } catch (error) { $("lookupResult").innerHTML = `<p class="message">${safe(error.message)}</p>`; }
});

async function initialize() {
  if (!token) return showAuth();
  try {
    const result = await api("/api/auth/me");
    showMain(result.user);
  } catch {
    token = null;
    localStorage.removeItem("animalwiki_token");
    showAuth();
  }
}
initialize();
