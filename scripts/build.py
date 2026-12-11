"""Build the static site: read questions/ and notes/, write _site/.

Each question has one living note, notes/<id>.md, revised in place.
Its history is read from git: every committed version becomes an entry in
the tracker, with what changed (the `change` field) and a word-level diff.

Usage: python scripts/build.py [--out _site]
"""
import difflib
import hashlib
import html
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent.parent
STANCES = {"supportive", "critical", "mixed", "contextual"}
# Labels used in early versions, mapped to the current ones.
LEGACY = {"supports": "supportive", "challenges": "critical", "complicates": "mixed", "context": "contextual"}


def split(text, where="text"):
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        sys.exit(f"{where}: missing front matter")
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip().strip('"')
    return meta, m.group(2).strip()


def parse(path):
    return split(Path(path).read_text(encoding="utf-8"), str(path))


def git(*args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else ""


def word_diff(old, new):
    """HTML diff: unchanged paragraphs collapse to '…', changed ones show word-level edits."""
    pa, pb = old.split("\n\n"), new.split("\n\n")
    parts, added, removed = [], 0, 0
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, pa, pb, autojunk=False).get_opcodes():
        if op == "equal":
            if not parts or parts[-1] != '<span class="skip">…</span>':
                parts.append('<span class="skip">…</span>')
            continue
        d, ad, rm = _words("\n\n".join(pa[i1:i2]), "\n\n".join(pb[j1:j2]))
        parts.append(d)
        added, removed = added + ad, removed + rm
    return "\n\n".join(parts), added, removed


def _words(old, new):
    a, b = re.split(r"(\s+)", old), re.split(r"(\s+)", new)
    out, added, removed = [], 0, 0
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            out.append(html.escape("".join(a[i1:i2])))
            continue
        if op in ("delete", "replace"):
            out.append(f"<del>{html.escape(''.join(a[i1:i2]))}</del>")
            removed += sum(1 for w in a[i1:i2] if w.strip())
        if op in ("insert", "replace"):
            out.append(f"<ins>{html.escape(''.join(b[j1:j2]))}</ins>")
            added += sum(1 for w in b[j1:j2] if w.strip())
    return "".join(out), added, removed


def text_hash(body):
    """Short fingerprint of a thought's text, used to tie a correction to one version."""
    return hashlib.sha1(body.strip().encode("utf-8")).hexdigest()[:10]


def history(rel, current_text):
    """All versions of a file, oldest first: committed ones, plus the working copy if it differs.

    Works for notes (which carry `updated` and `change`) and for thoughts (where
    the commit date and commit message stand in for them).
    """
    texts = []
    for line in git("log", "--reverse", "--format=%H%x09%cs%x09%s", "--", rel).splitlines():
        sha, date, subject = line.split("\t", 2)
        t = git("show", f"{sha}:{rel}")
        if t:
            texts.append((sha[:7], date, subject, t))
    if not texts or texts[-1][3] != current_text:
        texts.append(("working copy", "", "Not yet committed", current_text))
    versions, prev, prev_links = [], "", None
    for n, (sha, date, subject, text) in enumerate(texts, 1):
        meta, body = split(text, f"{rel}@{sha}")
        links = ", ".join(f"{k} {meta[k]}" for k in ("follows", "precedes") if meta.get(k))
        diff, added, removed = word_diff(prev, body) if prev else ("", 0, 0)
        if not (added or removed):
            diff = ""  # only the front matter changed (e.g. stance)
        versions.append({
            "version": n,
            "commit": sha,
            "updated": meta.get("updated") or date,
            "author": meta.get("author", ""),
            "session": meta.get("session", ""),
            "stance": LEGACY.get(meta.get("stance"), meta.get("stance", "contextual")),
            "change": meta.get("change") or subject,
            "links": links,
            "links_changed": prev_links is not None and links != prev_links,
            "added": added,
            "removed": removed,
            "diff": diff,
        })
        prev, prev_links = body, links
    return versions


def load_note(nf):
    """A living note (per thought in notes/, per chain in chains/) with its history."""
    if not nf.exists():
        return None
    text = nf.read_text(encoding="utf-8")
    meta, body = split(text, str(nf))
    title_only = nf.parent.name == "chains" and not body
    if meta.get("stance") not in STANCES and not title_only:
        sys.exit(f"{nf}: stance must be one of {sorted(STANCES)}")
    rel = str(nf.relative_to(ROOT))
    return {
        "updated": meta["updated"],
        "author": meta["author"],
        "session": meta.get("session", ""),
        "title": meta.get("title", ""),
        "has_body": bool(body),
        "stance": meta.get("stance", "contextual"),
        "summary": meta.get("summary", ""),
        "thoughts": ids(meta.get("thoughts", "")),
        "html": markdown.markdown(body),
        "file": rel,
        "history": list(reversed(history(rel, text))),
    }


def chains(questions, order, all_ids=frozenset()):
    """Group linked thoughts into chains and attach chain notes from chains/."""
    by_id = {q["id"]: q for q in questions}
    group = {i: i for i in by_id}
    def find(i):
        while group[i] != i:
            group[i] = group[group[i]]
            i = group[i]
        return i
    for q in questions:
        for p in q["follows"]:
            group[find(q["id"])] = find(p)
    members = {}
    for o in order:  # reading order
        members.setdefault(find(o["id"]), []).append(o["id"])

    result = []
    for root, ms in members.items():
        if len(ms) < 2:
            continue
        result.append({"id": ms[0], "thoughts": ms, "note": None, "title": "", "_latest": ""})
    for cf in sorted((ROOT / "chains").glob("*.md")):
        note = load_note(cf)
        unknown = [t for t in note["thoughts"] if t not in by_id and t not in all_ids]
        if unknown or not note["thoughts"]:
            sys.exit(f"{cf}: 'thoughts' must list existing thoughts (unknown: {unknown})")
        chain = next((c for c in result if set(note["thoughts"]) & set(c["thoughts"])), None)
        if chain is None:
            continue  # the chain came apart (e.g. thoughts were binned); the note stays in the record
        if note["updated"] >= chain["_latest"]:
            chain["_latest"] = note["updated"]
            chain["title"] = note["title"]
            chain["note"] = note if note["has_body"] else None
    for c in result:
        c.pop("_latest")
        for t in c["thoughts"]:
            by_id[t]["chain"] = c["id"]
    return result


def similarity(a, b):
    """Character-level similarity of two texts (1.0 = identical)."""
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()


def correction(qid, original):
    """Spelling/grammar/punctuation correction for a question, if any."""
    cf = ROOT / "corrections" / f"{qid}.md"
    if not cf.exists():
        return None
    meta, body = parse(cf)
    if meta.get("of") != text_hash(original):
        return "stale"  # the thought was edited after this correction
    diff, _, _ = _words(original, body)
    return {
        "html": markdown.markdown(body),
        "date": meta.get("date", ""),
        "author": meta.get("author", ""),
        "session": meta.get("session", ""),
        "change": meta.get("change", ""),
        "diff": diff,
        "file": str(cf.relative_to(ROOT)),
    }


def ids(value):
    """Parse a front-matter list of question ids: '001, 004' -> ['001', '004']."""
    return [v.strip().strip('"') for v in value.strip("[]").split(",") if v.strip()]


def link(questions, binned=frozenset()):
    """Turn `follows`/`precedes` fields into a graph and a threaded reading order.

    `follows: 001` means this thought builds on 001; `precedes: 002` means it is
    an antecedent of 002. Both are written in the newer file, since published
    questions never change.
    """
    by_id = {q["id"]: q for q in questions}
    parents = {q["id"]: set() for q in questions}
    for q in questions:
        for p in q.pop("_follows"):
            if p in binned:
                continue  # links to binned thoughts are dropped
            if p not in by_id:
                sys.exit(f"{q['file']}: follows unknown question {p}")
            parents[q["id"]].add(p)
        for c in q.pop("_precedes"):
            if c in binned:
                continue
            if c not in by_id:
                sys.exit(f"{q['file']}: precedes unknown question {c}")
            parents[c].add(q["id"])
    children = {i: set() for i in by_id}
    for c, ps in parents.items():
        for p in ps:
            children[p].add(c)

    state = {}
    def visit(i, path):
        if state.get(i) == "open":
            sys.exit(f"links form a loop: {' -> '.join(path + [i])}")
        if state.get(i) != "done":
            state[i] = "open"
            for c in children[i]:
                visit(c, path + [i])
            state[i] = "done"
    for i in by_id:
        visit(i, [])

    # Reading order: each thought appears once, under its earliest parent.
    order, placed = [], set()
    def place(i, depth):
        placed.add(i)
        order.append({"id": i, "depth": depth})
        for c in sorted(children[i]):
            if c not in placed and min(parents[c]) == i:
                place(c, depth + 1)
    for i in sorted(by_id):
        if not parents[i]:
            place(i, 0)
    for q in questions:
        q["follows"] = sorted(parents[q["id"]])
        q["followed_by"] = sorted(children[q["id"]])
    return order


def build(out):
    questions = []
    for qf in sorted((ROOT / "questions").glob("*.md")):
        meta, body = parse(qf)
        qid = meta["id"]
        if any(q["id"] == qid for q in questions):
            sys.exit(f"{qf}: duplicate question id {qid}")
        note = load_note(ROOT / "notes" / f"{qid}.md")
        corr = correction(qid, body)
        stale = corr == "stale"
        if stale:
            corr = None
        versions = list(reversed(history(str(qf.relative_to(ROOT)), qf.read_text(encoding="utf-8"))))
        questions.append({
            "id": qid,
            "author": meta["author"],
            "date": meta["date"],
            "html": corr["html"] if corr else markdown.markdown(body),
            "original_html": markdown.markdown(body),
            "correction": corr,
            "correction_stale": stale,
            "source": body,
            "source_follows": meta.get("follows", ""),
            "source_precedes": meta.get("precedes", ""),
            "binned": meta.get("binned", ""),
            "edited": versions[0]["updated"] if len(versions) > 1 else "",
            "versions": versions,
            "file": str(qf.relative_to(ROOT)),
            "note": note,
            "_follows": ids(meta.get("follows", "")),
            "_precedes": ids(meta.get("precedes", "")),
        })
    active = [q for q in questions if not q["binned"]]
    binned = {q["id"] for q in questions if q["binned"]}
    for q in questions:
        if q["binned"]:
            q.pop("_follows"); q.pop("_precedes")
            q["follows"], q["followed_by"] = [], []
    order = link(active, binned)
    chain_list = chains(active, order, {q["id"] for q in questions})

    out.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "site").iterdir():
        shutil.copy(f, out / f.name)
    # Stamp asset URLs with a content hash so browsers never mix old and new files.
    stamp = {}
    for name in ("app.js", "style.css"):
        stamp[name] = hashlib.sha1((out / name).read_bytes()).hexdigest()[:10]
    for page in out.glob("*.html"):
        text = page.read_text(encoding="utf-8")
        for name, h in stamp.items():
            text = text.replace(f'"{name}"', f'"{name}?v={h}"')
        page.write_text(text, encoding="utf-8")
    (out / "data.json").write_text(json.dumps({"questions": questions, "order": order, "chains": chain_list}, indent=1), encoding="utf-8")
    print(f"Built {len(questions)} questions into {out}")


if __name__ == "__main__":
    out = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else ROOT / "_site"
    build(out)
