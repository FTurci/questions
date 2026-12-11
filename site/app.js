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
let order = [];
let chains = [];
let view = "thought";

function excerpt(q, n = 9) {
  const words = q.html.replace(/<[^>]+>/g, "").trim().split(/\s+/);
  return words.slice(0, n).join(" ") + (words.length > n ? "…" : "");
}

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
  order.forEach(({ id, depth }) => {
    const q = questions.find((x) => x.id === id);
    const li = el("li", { class: `q${depth ? " reply" : ""}`, tabindex: "0", role: "button", "data-id": q.id });
    li.style.setProperty("--depth", Math.min(depth, 4));
    const versions = q.note ? q.note.history.length : 0;
    const meta = q.note
      ? `${q.author} · ${q.date} · note updated ${q.note.updated}${versions > 1 ? ` (${versions} versions)` : ""}`
      : `${q.author} · ${q.date} · no note yet`;
    li.append(
      el("div", { class: "q-num" }, `No. ${q.id}`),
      el("div", { class: "q-text" }, q.html),
      el("div", { class: "q-meta" }, meta)
    );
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

function threadLink(id) {
  const t = questions.find((x) => x.id === id);
  const a = el("a", { href: `#q${id}`, class: "thread-link" });
  a.append(el("span", { class: "thread-num" }, `No. ${id}`), document.createTextNode(" " + excerpt(t)));
  a.addEventListener("click", (e) => { e.preventDefault(); select(id); });
  return a;
}

function renderThread(q) {
  const box = el("nav", { class: "thread", "aria-label": "Connected thoughts" });
  if (q.follows.length) {
    box.append(el("div", { class: "thread-label" }, "Follows"));
    q.follows.forEach((id) => box.append(threadLink(id)));
  }
  if (q.followed_by.length) {
    box.append(el("div", { class: "thread-label" }, "Followed by"));
    q.followed_by.forEach((id) => box.append(threadLink(id)));
  }
  const add = el("div", { class: "thread-add" });
  add.append(
    el("a", { href: `write.html?follows=${q.id}` }, "Add a follow-up"),
    el("span", { "aria-hidden": "true" }, " · "),
    el("a", { href: `write.html?precedes=${q.id}` }, "Add an antecedent")
  );
  box.append(add);
  return box;
}

function renderNote(n) {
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
}

function select(id, push = true) {
  const q = questions.find((x) => x.id === id);
  if (!q) return;
  list.querySelectorAll(".q").forEach((li) => li.setAttribute("aria-current", li.dataset.id === id));
  if (push) history.replaceState(null, "", `#q${id}`);

  panel.innerHTML = "";
  const chain = chains.find((c) => c.id === q.chain);
  if (chain && chain.note) {
    const tabs = el("div", { class: "tabs", role: "tablist" });
    [["thought", "This thought"], ["chain", `Whole chain (${chain.thoughts.length})`]].forEach(([v, label]) => {
      const b = el("button", { type: "button", role: "tab", class: "tab", "aria-selected": String(view === v) }, label);
      b.addEventListener("click", () => { view = v; select(id, false); });
      tabs.append(b);
    });
    panel.append(tabs);
  }
  if (chain && chain.note && view === "chain") {
    const box = el("nav", { class: "thread", "aria-label": "Thoughts in this chain" });
    box.append(el("div", { class: "thread-label" }, "Thoughts in this chain"));
    chain.thoughts.forEach((t) => box.append(threadLink(t)));
    panel.append(box, el("h2", {}, "Note on the chain"));
    renderNote(chain.note);
  } else {
    panel.append(renderThread(q));
    panel.append(el("h2", {}, `Note on No. ${q.id}`));
    if (!q.note) panel.append(el("p", { class: "placeholder" }, "No note yet."));
    else renderNote(q.note);
  }

  if (window.matchMedia("(max-width: 820px)").matches && push) panel.scrollIntoView({ behavior: "smooth" });
}

fetch("data.json", { cache: "no-cache" })
  .then((r) => r.json())
  .then((data) => {
    questions = data.questions;
    order = data.order;
    chains = data.chains || [];
    renderList();
    const m = location.hash.match(/^#q(\w+)/);
    if (m) select(m[1], false);
  })
  .catch(() => (panel.innerHTML = '<p class="placeholder">Could not load the questions.</p>'));
