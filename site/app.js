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
  const label = STANCE_LABEL[stance] || stance;
  return el("span", { class: `mark ${stance}`, title: label, role: "img", "aria-label": `Stance: ${label}` });
}

function renderList() {
  let group = null, groupId = null;
  order.forEach(({ id }) => {
    const q = questions.find((x) => x.id === id);
    const gid = q.chain || q.id;
    if (gid !== groupId) {
      group = el("li", { class: q.chain ? "group chain" : "group" });
      list.append(group);
      groupId = gid;
    }
    const part = el("div", { class: "q", tabindex: "0", role: "button", "data-id": q.id, "aria-label": `No. ${q.id}` });
    part.append(el("span", { class: "q-num", "aria-hidden": "true" }, q.id), el("div", { class: "q-text" }, q.html));
    part.addEventListener("click", () => select(q.id));
    part.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(q.id); }
    });
    group.append(part);
  });
}

function renderHistory(h) {
  const wrap = el("section", { class: "history" });
  wrap.append(el("h3", {}, "Change history"));

  // Stance over time, oldest to newest, as a strip of colours.
  if (h.length > 1) {
    const strip = el("div", { class: "strip", role: "img", "aria-label": "Stance over time: " + [...h].reverse().map((v) => STANCE_LABEL[v.stance]).join(", ") });
    [...h].reverse().forEach((v) => strip.append(el("span", { class: v.stance, title: `v${v.version} · ${v.updated} · ${STANCE_LABEL[v.stance]}` })));
    wrap.append(strip);
  }

  const tl = el("ol", { class: "timeline" });
  h.forEach((v, i) => {
    const li = el("li", { class: `entry ${v.stance}` });
    const head = el("div", { class: "entry-head" });
    head.append(
      el("span", { class: "ver" }, `v${v.version}`),
      el("span", {}, v.updated),
      el("span", {}, "·"),
      authorEl(v.author, v.session)
    );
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

function renderThoughtMeta(q) {
  const wrap = el("div", { class: "thought-meta" });
  const line = el("p", {}, `No. ${q.id} · ${q.author} · ${q.date}${q.edited ? ` · edited ${q.edited}` : ""}`);
  line.append(document.createTextNode(" · "), el("a", { href: `write.html?edit=${q.id}` }, "Edit"));
  wrap.append(line);
  if (q.versions.length > 1) {
    const t = el("button", { class: "toggle", type: "button", "aria-expanded": "false" }, `Earlier versions (${q.versions.length - 1})`);
    const box = el("ol", { class: "versions", hidden: "" });
    q.versions.forEach((v) => {
      const li = el("li");
      li.append(el("div", { class: "entry-head" }, `v${v.version} · ${v.updated}`), el("p", { class: "change" }, v.change));
      if (v.links_changed) li.append(el("p", { class: "counts" }, v.links ? `Links: ${v.links}` : "Links removed"));
      if (v.diff) li.append(el("div", { class: "diff" }, v.diff));
      box.append(li);
    });
    t.addEventListener("click", () => {
      const open = box.hasAttribute("hidden");
      box.toggleAttribute("hidden", !open);
      t.textContent = `${open ? "Hide" : "Earlier"} versions (${q.versions.length - 1})`;
      t.setAttribute("aria-expanded", open);
    });
    wrap.append(t, box);
  }
  return wrap;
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
  if (q.binned) {
    panel.innerHTML = "";
    panel.append(el("p", { class: "placeholder" }, `No. ${q.id} is in the bin (since ${q.binned}). `));
    panel.lastChild.append(el("a", { href: "bin.html" }, "Open the bin"));
    return;
  }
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
    panel.append(renderThoughtMeta(q));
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
