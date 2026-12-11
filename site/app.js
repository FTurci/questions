const REPO = "https://github.com/FTurci/questions";
const STANCE_LABEL = {
  supportive: "Supportive",
  critical: "Critical",
  mixed: "Mixed",
  contextual: "Contextual",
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

function authorEl(name, session) {
  return session
    ? el("a", { href: session, title: "Session that wrote this version" }, name)
    : el("span", {}, name);
}

function chip(stance) {
  return el("span", { class: `chip ${stance}` }, STANCE_LABEL[stance] || stance);
}

function renderList() {
  questions.forEach((q) => {
    const li = el("li", { class: "q", tabindex: "0", role: "button", "data-id": q.id });
    const versions = q.note ? q.note.history.length : 0;
    const meta = q.note
      ? `${q.author} · ${q.date} · note updated ${q.note.updated}${versions > 1 ? ` (${versions} versions)` : ""}`
      : `${q.author} · ${q.date} · no note yet`;
    li.append(
      el("div", { class: "q-num" }, `No. ${q.id}`),
      el("div", { class: "q-text" }, q.html),
      el("div", { class: "q-meta" }, meta)
    );
    if (q.correction) {
      const c = q.correction;
      const t = el("button", { class: "corr-toggle", type: "button", "aria-expanded": "false" }, "Corrected · show original");
      const d = el("div", { class: "corr", hidden: "" });
      d.append(
        el("div", { class: "diff" }, c.diff),
        el("p", { class: "corr-meta" }, `Spelling, grammar and punctuation corrected on ${c.date} by `)
      );
      d.lastChild.append(authorEl(c.author, c.session), document.createTextNode(`: ${c.change} The original wording is kept unchanged in the record.`));
      t.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = d.hasAttribute("hidden");
        d.toggleAttribute("hidden", !open);
        t.textContent = open ? "Corrected · hide original" : "Corrected · show original";
        t.setAttribute("aria-expanded", open);
      });
      d.addEventListener("click", (e) => e.stopPropagation());
      li.append(t, d);
    }
    li.addEventListener("click", () => select(q.id));
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(q.id); }
    });
    list.append(li);
  });
}

function renderHistory(h) {
  const wrap = el("section", { class: "history" });
  wrap.append(el("h3", {}, "Change history"));

  // Stance over time, oldest to newest.
  const track = el("div", { class: "track", "aria-label": "Stance over time" });
  [...h].reverse().forEach((v, i) => {
    if (i) track.append(el("span", { class: "arrow", "aria-hidden": "true" }, "→"));
    track.append(chip(v.stance));
  });
  if (h.length > 1) wrap.append(track);

  const tl = el("ol", { class: "timeline" });
  h.forEach((v, i) => {
    const prev = h[i + 1];
    const li = el("li", { class: `entry ${v.stance}` });
    const head = el("div", { class: "entry-head" });
    head.append(
      el("span", { class: "ver" }, `v${v.version}`),
      el("span", {}, v.updated),
      el("span", {}, "·"),
      authorEl(v.author, v.session)
    );
    if (prev && prev.stance !== v.stance) {
      head.append(chip(prev.stance), el("span", { "aria-label": "changed to" }, "→"), chip(v.stance));
    } else if (!prev) {
      head.append(chip(v.stance));
    }
    li.append(head, el("p", { class: "change" }, v.change || "No description."));
    if (v.diff) {
      li.append(el("p", { class: "counts" }, `+${v.added} / −${v.removed} words`));
      const t = el("button", { class: "toggle", type: "button", "aria-expanded": "false" }, "Show changes");
      const d = el("div", { class: "diff", hidden: "" }, v.diff);
      t.addEventListener("click", () => {
        const open = d.hasAttribute("hidden");
        d.toggleAttribute("hidden", !open);
        t.textContent = open ? "Hide changes" : "Show changes";
        t.setAttribute("aria-expanded", open);
      });
      li.append(t, d);
    }
    tl.append(li);
  });
  wrap.append(tl);
  return wrap;
}

function select(id, push = true) {
  const q = questions.find((x) => x.id === id);
  if (!q) return;
  list.querySelectorAll(".q").forEach((li) => li.setAttribute("aria-current", li.dataset.id === id));
  if (push) history.replaceState(null, "", `#q${id}`);

  panel.innerHTML = "";
  panel.append(el("h2", {}, `Note on No. ${q.id}`));
  const n = q.note;
  if (!n) {
    panel.append(el("p", { class: "placeholder" }, "No note yet."));
    return;
  }

  const meta = el("div", { class: "note-meta" });
  meta.append(
    chip(n.stance),
    el("span", {}, `Updated ${n.updated} by`),
    authorEl(n.author, n.session),
    el("span", {}, `· version ${n.history.length}`)
  );
  panel.append(meta);
  if (n.summary) panel.append(el("p", { class: "summary" }, n.summary));
  panel.append(el("div", { class: "note-body" }, n.html));

  const h = renderHistory(n.history);
  h.append(el("a", { class: "src", href: `${REPO}/commits/main/${n.file}` }, "Full record on GitHub"));
  panel.append(h);

  if (window.matchMedia("(max-width: 820px)").matches && push) panel.scrollIntoView({ behavior: "smooth" });
}

fetch("data.json", { cache: "no-cache" })
  .then((r) => r.json())
  .then((data) => {
    questions = data.questions;
    renderList();
    const m = location.hash.match(/^#q(\w+)/);
    if (m) select(m[1], false);
  })
  .catch(() => (panel.innerHTML = '<p class="placeholder">Could not load the questions.</p>'));
