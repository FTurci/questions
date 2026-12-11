const REPO = "https://github.com/FTurci/questions";
const STANCE_LABEL = {
  supports: "Supports",
  challenges: "Challenges",
  complicates: "Complicates",
  context: "Context",
};

const list = document.getElementById("question-list");
const panel = document.getElementById("notes");
let questions = [];

function el(tag, attrs = {}, html = "") {
  const e = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  if (html) e.innerHTML = html;
  return e;
}

function renderList() {
  questions.forEach((q) => {
    const li = el("li", { class: "q", tabindex: "0", role: "button", "data-id": q.id });
    li.append(
      el("div", { class: "q-num" }, `No. ${q.id}`),
      el("div", { class: "q-text" }, q.html),
      el("div", { class: "q-meta" }, `${q.author} · ${q.date} · ${q.notes.length} note${q.notes.length === 1 ? "" : "s"}`)
    );
    li.addEventListener("click", () => select(q.id));
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(q.id); }
    });
    list.append(li);
  });
}

function select(id, push = true) {
  const q = questions.find((x) => x.id === id);
  if (!q) return;
  list.querySelectorAll(".q").forEach((li) => li.setAttribute("aria-current", li.dataset.id === id));
  if (push) history.replaceState(null, "", `#q${id}`);

  panel.innerHTML = "";
  panel.append(el("h2", {}, `Notes on No. ${q.id}`));

  if (!q.notes.length) {
    panel.append(el("p", { class: "placeholder" }, "No notes yet."));
    return;
  }

  const counts = {};
  q.notes.forEach((n) => (counts[n.stance] = (counts[n.stance] || 0) + 1));
  const balance = el("div", { class: "balance" });
  Object.keys(STANCE_LABEL).forEach((s) => {
    if (counts[s]) balance.append(el("span", { class: `chip ${s}` }, `${STANCE_LABEL[s]} · ${counts[s]}`));
  });
  panel.append(balance);

  const tl = el("ol", { class: "timeline" });
  q.notes.forEach((n, i) => {
    const li = el("li", { class: `entry ${n.stance}${i > 0 ? " older" : ""}` });
    const head = el("div", { class: "entry-head" });
    if (i === 0) head.append(el("span", { class: "latest" }, "Latest"));
    head.append(
      el("span", {}, n.date),
      el("span", {}, "·"),
      n.session ? el("a", { href: n.session, title: "Session that wrote this entry" }, n.author) : el("span", {}, n.author),
      el("span", { class: `chip ${n.stance}` }, STANCE_LABEL[n.stance])
    );
    li.append(head, el("p", { class: "entry-summary" }, n.summary));
    const body = el("div", { class: "entry-body" }, n.html);
    body.append(el("a", { class: "src", href: `${REPO}/commits/main/${n.file}` }, "Source file and history"));
    li.append(body);
    if (i > 0) {
      const t = el("button", { class: "toggle", type: "button", "aria-expanded": "false" }, "Show entry");
      t.addEventListener("click", () => {
        const open = li.classList.toggle("open");
        t.textContent = open ? "Hide entry" : "Show entry";
        t.setAttribute("aria-expanded", open);
      });
      li.append(t);
    }
    tl.append(li);
  });
  panel.append(tl);
  if (window.matchMedia("(max-width: 820px)").matches && push) panel.scrollIntoView({ behavior: "smooth" });
}

fetch("data.json")
  .then((r) => r.json())
  .then((data) => {
    questions = data.questions;
    renderList();
    const m = location.hash.match(/^#q(\w+)/);
    if (m) select(m[1], false);
  })
  .catch(() => (panel.innerHTML = '<p class="placeholder">Could not load the questions.</p>'));
