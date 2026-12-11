"""Build the static site: read questions/ and notes/, write _site/.

Usage: python scripts/build.py [--out _site]
"""
import json
import re
import shutil
import sys
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent.parent
STANCES = {"supports", "challenges", "complicates", "context"}


def parse(path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        sys.exit(f"{path}: missing front matter")
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip().strip('"')
    return meta, m.group(2).strip()


def build(out):
    questions = []
    for qf in sorted((ROOT / "questions").glob("*.md")):
        meta, body = parse(qf)
        qid = meta["id"]
        if any(q["id"] == qid for q in questions):
            sys.exit(f"{qf}: duplicate question id {qid}")
        notes = []
        for nf in sorted((ROOT / "notes" / qid).glob("*.md")):
            nmeta, nbody = parse(nf)
            stance = nmeta.get("stance", "context")
            if stance not in STANCES:
                sys.exit(f"{nf}: unknown stance '{stance}'")
            notes.append({
                "date": nmeta["date"],
                "author": nmeta["author"],
                "session": nmeta.get("session", ""),
                "stance": stance,
                "summary": nmeta.get("summary", ""),
                "html": markdown.markdown(nbody),
                "file": str(nf.relative_to(ROOT)),
            })
        notes.sort(key=lambda n: n["date"], reverse=True)
        questions.append({
            "id": qid,
            "author": meta["author"],
            "date": meta["date"],
            "html": markdown.markdown(body),
            "file": str(qf.relative_to(ROOT)),
            "notes": notes,
        })

    out.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "site").iterdir():
        shutil.copy(f, out / f.name)
    (out / "data.json").write_text(json.dumps({"questions": questions}, indent=1), encoding="utf-8")
    print(f"Built {len(questions)} questions into {out}")


if __name__ == "__main__":
    out = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else ROOT / "_site"
    build(out)
