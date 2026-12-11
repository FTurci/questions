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
let mode = "read";
const indexList = document.getElementById("index-list");
const searchBox = document.getElementById("search");
const searchEmpty = document.getElementById("search-empty");

// Small per-viewer preferences (which chains are open, whether notes start open).
function pref(key, fallback) {
  try { const v = localStorage.getItem("q-" + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
}
function setPref(key, value) {
  try { localStorage.setItem("q-" + key, JSON.stringify(value)); } catch (e) {}
}
const openChains = new Set(pref("open-chains", []));
let noteOpen = pref("note-open", false);
let historyOpen = pref("history-open", false);
let solo = null; // the one chain (group id) shown on its own, if any
const soloBar = document.getElementById("solo-bar");

function plain(html) { return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); }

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

function chainTitle(gid) {
  const c = chains.find((x) => x.id === gid);
  return c && c.title ? c.title : "";
}

function groups() {
  const out = [];
  order.forEach(({ id }) => {
    const q = questions.find((x) => x.id === id);
    const gid = q.chain || q.id;
    if (!out.length || out[out.length - 1].gid !== gid) out.push({ gid, ids: [] });
    out[out.length - 1].ids.push(id);
  });
  return out;
}

function showOnly(gid) {
  solo = gid;
  if (gid) {
    openChains.add(gid);
    setPref("open-chains", [...openChains]);
  }
  mode = "read";
  searchBox.value = "";
  renderList();
  showMode();
  if (gid) {
    const n = list.querySelectorAll(".group:not([hidden]) .q").length;
    const t = chainTitle(gid);
    document.getElementById("solo-label").textContent = n > 1 ? (t ? `${t} · ${n} thoughts` : `Showing one chain (${n} thoughts)`) : "Showing one thought";
    window.scrollTo({ top: list.getBoundingClientRect().top + scrollY - 120, behavior: "smooth" });
  }
  soloBar.hidden = !gid;
}

function renderList() {
  list.innerHTML = "";
  let group = null, groupId = null, parts = [];
  const finish = () => {
    if (!group || parts.length < 2) return;
    const cid = groupId, g = group, n = parts.length;
    const more = el("button", { type: "button", class: "chain-toggle" });
    const sync = () => {
      const open = openChains.has(cid);
      g.classList.toggle("collapsed", !open);
      more.textContent = open ? "Collapse chain" : `+ ${n - 1} more in this chain`;
      more.setAttribute("aria-expanded", open);
    };
    more.addEventListener("click", () => {
      openChains.has(cid) ? openChains.delete(cid) : openChains.add(cid);
      setPref("open-chains", [...openChains]);
      sync();
    });
    g.sync = sync;
    const only = el("button", { type: "button", class: "chain-toggle only" }, "Only this chain");
    only.addEventListener("click", () => showOnly(cid));
    const row = el("div", { class: "chain-actions" });
    row.append(more);
    if (solo !== cid) row.append(only);
    g.append(row);
    sync();
  };
  order.forEach(({ id }) => {
    const q = questions.find((x) => x.id === id);
    const gid = q.chain || q.id;
    if (gid !== groupId) {
      finish();
      group = el("li", { class: q.chain ? "group chain" : "group", "data-group": gid });
      if (solo && solo !== gid) group.hidden = true;
      if (q.chain && chainTitle(gid)) group.append(el("h3", { class: "chain-title" }, chainTitle(gid)));
      list.append(group);
      groupId = gid;
      parts = [];
    }
    const part = el("div", { class: `q${parts.length ? " rest" : ""}`, tabindex: "0", role: "button", "data-id": q.id, "aria-label": `No. ${q.id}` });
    part.append(el("span", { class: "q-num", "aria-hidden": "true" }, q.id), el("div", { class: "q-text" }, q.html));
    part.addEventListener("click", () => select(q.id));
    part.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(q.id); }
    });
    group.append(part);
    parts.push(q.id);
  });
  finish();
}

// Index: one line per thought, grouped by chain. Also used for search results.
function indexRow(q, extra) {
  const row = el("li", { class: "index-row", tabindex: "0", role: "button", "data-id": q.id });
  row.append(
    el("span", { class: "q-num" }, q.id),
    el("span", { class: "index-text" }, excerpt(q, 14)),
    q.note ? chip(q.note.stance) : el("span", { class: "mark none", title: "No note yet" })
  );
  if (extra) row.append(el("span", { class: "index-extra" }, extra));
  row.addEventListener("click", () => select(q.id));
  row.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(q.id); }
  });
  return row;
}

function renderIndex(matches) {
  indexList.innerHTML = "";
  if (matches) {
    order.forEach(({ id }) => {
      if (matches.has(id)) indexList.append(indexRow(questions.find((x) => x.id === id), matches.get(id)));
    });
    markCurrent();
    return;
  }
  groups().forEach(({ gid, ids }) => {
    const first = questions.find((x) => x.id === ids[0]);
    const chain = chains.find((c) => c.id === gid);
    const row = el("li", { class: "index-row chain-row", tabindex: "0", role: "button", "data-group": gid, "data-id": ids[0] });
    const dots = el("span", { class: "dots" });
    ids.forEach((i) => {
      const t = questions.find((x) => x.id === i);
      dots.append(t.note ? chip(t.note.stance) : el("span", { class: "mark none", title: `No. ${i}: no note yet` }));
    });
    row.append(
      el("span", { class: "q-num" }, ids.length > 3 ? `${ids[0]} +${ids.length - 1}` : ids.join(" · ")),
      el("span", { class: `index-text${chainTitle(gid) ? " titled" : ""}` }, chainTitle(gid) || excerpt(first, 14)),
      dots,
      el("span", { class: "index-extra" }, ids.length > 1 ? `${ids.length} thoughts${chain && chain.note ? " · chain note" : ""}` : "1 thought")
    );
    const open = () => { showOnly(gid); select(ids[0]); };
    row.addEventListener("click", open);
    row.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    indexList.append(row);
  });
  markCurrent();
}

function search(query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return null;
  const hits = new Map();
  order.forEach(({ id }) => {
    const q = questions.find((x) => x.id === id);
    const chain = chains.find((c) => c.id === q.chain);
    const fields = [
      ["", plain(q.html)],
      ["in its note", q.note ? plain(q.note.summary + " " + q.note.html) : ""],
      ["in the chain note", chain && chain.note ? plain(chain.note.summary + " " + chain.note.html) : ""],
    ];
    const all = fields.map((f) => f[1].toLowerCase()).join(" ");
    if (!terms.every((t) => all.includes(t))) return;
    const where = fields.filter((f) => terms.some((t) => f[1].toLowerCase().includes(t))).map((f) => f[0]).filter(Boolean);
    hits.set(id, plain(q.html).toLowerCase().includes(terms[0]) ? "" : where.length ? `found ${where[0]}` : "");
  });
  return hits;
}

function showMode() {
  const q = searchBox.value.trim();
  const hits = search(q);
  document.querySelectorAll(".mode").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === mode && !hits)));
  if (hits) {
    list.hidden = true;
    indexList.hidden = !hits.size;
    searchEmpty.hidden = !!hits.size;
    renderIndex(hits);
    return;
  }
  searchEmpty.hidden = true;
  list.hidden = mode !== "read";
  indexList.hidden = mode !== "index";
  if (mode === "index") renderIndex(null);
}

function markCurrent() {
  const id = (location.hash.match(/^#q(\w+)/) || [])[1];
  document.querySelectorAll(".q, .index-row").forEach((e) => e.setAttribute("aria-current", String(e.dataset.id === id)));
  // Fade everything outside the selected thought's chain.
  const q = id && questions.find((x) => x.id === id);
  const gid = q ? q.chain || q.id : null;
  list.classList.toggle("has-focus", !!gid);
  list.querySelectorAll(".group").forEach((g) => g.classList.toggle("focus", g.dataset.group === gid));
  indexList.classList.toggle("has-focus", !!gid);
  indexList.querySelectorAll(".index-row").forEach((r) => {
    const rq = questions.find((x) => x.id === r.dataset.id);
    const rg = r.dataset.group || (rq && (rq.chain || rq.id));
    r.classList.toggle("focus", rg === gid);
    if (r.dataset.group) r.setAttribute("aria-current", String(rg === gid));
  });
}

function clearFocus() {
  history.replaceState(null, "", location.pathname + location.search);
  markCurrent();
  panel.innerHTML = '<p class="placeholder">Select a question to see its note.</p>';
}

// Hide the notes panel to read the thoughts on their own.
const notesToggle = document.getElementById("notes-toggle");
function setReading(on) {
  document.body.classList.toggle("reading", on);
  notesToggle.textContent = on ? "Show notes" : "Hide notes";
  notesToggle.setAttribute("aria-pressed", String(on));
  setPref("reading", on);
}
notesToggle.addEventListener("click", () => setReading(!document.body.classList.contains("reading")));
setReading(pref("reading", false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.querySelector("dialog[open]") && document.activeElement !== searchBox) clearFocus();
});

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
  if (q.chain) {
    const t = chainTitle(q.chain);
    const line = el("p", { class: "in-chain" });
    line.append(document.createTextNode("In the chain "), el(t ? "em" : "span", {}, t || `starting at No. ${q.chain}`), document.createTextNode(" · "));
    const only = el("button", { type: "button", class: "linklike" }, "Only this chain");
    only.addEventListener("click", () => showOnly(q.chain));
    line.append(only);
    box.append(line);
  }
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

function collapsible(label, openLabel, isOpen, onToggle, body) {
  const t = el("button", { class: "toggle", type: "button", "aria-expanded": String(isOpen) }, isOpen ? openLabel : label);
  body.hidden = !isOpen;
  t.addEventListener("click", () => {
    const open = body.hidden;
    body.hidden = !open;
    t.textContent = open ? openLabel : label;
    t.setAttribute("aria-expanded", open);
    onToggle(open);
  });
  return t;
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

  const body = el("div", { class: "note-body" }, n.html);
  panel.append(collapsible("Read the note", "Hide the note", noteOpen, (o) => setPref("note-open", (noteOpen = o)), body), body);

  const h = renderHistory(n.history);
  h.append(el("a", { class: "src", href: `${REPO}/commits/main/${n.file}` }, "Full record on GitHub"));
  const head = el("div", { class: "history-head" });
  const strip = h.querySelector(".strip");
  const label = `Change history · ${n.history.length} version${n.history.length === 1 ? "" : "s"}`;
  head.append(collapsible(label, label, historyOpen, (o) => setPref("history-open", (historyOpen = o)), h));
  if (strip) head.append(strip);
  h.querySelector("h3").remove();
  const wrap = el("section", { class: "history" });
  wrap.append(head, h);
  h.className = "history-body";
  panel.append(wrap);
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
  if (solo && (q.chain || q.id) !== solo) showOnly(null);
  if (push) history.replaceState(null, "", `#q${id}`);
  else if (location.hash !== `#q${id}`) history.replaceState(null, "", `#q${id}`);
  markCurrent();
  if (q.chain && !openChains.has(q.chain) && list.querySelector(`[data-id="${id}"]`).classList.contains("rest")) {
    openChains.add(q.chain);
    setPref("open-chains", [...openChains]);
    const g = list.querySelector(`[data-group="${q.chain}"]`);
    if (g && g.sync) g.sync();
  }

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
    panel.append(box, el("h2", {}, chain.title || "Note on the chain"));
    renderNote(chain.note);
  } else {
    panel.append(renderThoughtMeta(q));
    panel.append(renderThread(q));
    panel.append(el("h2", {}, `Note on No. ${q.id}`));
    if (!q.note) panel.append(el("p", { class: "placeholder" }, "No note yet."));
    else renderNote(q.note);
  }

  if (window.matchMedia("(max-width: 820px)").matches && push && !document.body.classList.contains("reading")) panel.scrollIntoView({ behavior: "smooth" });
}

fetch("data.json", { cache: "no-cache" })
  .then((r) => r.json())
  .then((data) => {
    questions = data.questions;
    order = data.order;
    chains = data.chains || [];
    renderList();
    showMode();
    const m = location.hash.match(/^#q(\w+)/);
    if (m) select(m[1], false);
  })
  .catch(() => (panel.innerHTML = '<p class="placeholder">Could not load the questions.</p>'));

document.getElementById("solo-clear").addEventListener("click", () => showOnly(null));
document.querySelectorAll(".mode").forEach((b) => b.addEventListener("click", () => {
  if (b.dataset.mode === "index" && solo) { solo = null; soloBar.hidden = true; renderList(); }
  mode = b.dataset.mode;
  searchBox.value = "";
  setPref("mode", mode);
  showMode();
}));
mode = pref("mode", "read");
let searchTimer;
searchBox.addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(showMode, 120); });
