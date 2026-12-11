"""Enforce the project's rules on a range of commits.

- Questions (questions/) are written by the site owner and never changed:
  existing files may not be modified, renamed or deleted.
- Corrections (corrections/<id>.md) fix only spelling, grammar and
  punctuation of a question. They are added once, never changed, must match
  an existing question, and must keep at least MIN_SIMILARITY of its characters.
- Notes (notes/<id>.md, and chain notes chains/<id>.md) are living documents. They may be revised, but never
  deleted, and every revision must say what changed (a new `change` line and
  an `updated` date), name its author and give a valid stance.

Usage: python scripts/check_append_only.py <base-sha> <head-sha>
"""
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from build import STANCES, parse, similarity, split  # noqa: E402

QUESTION_AUTHOR = "Francesco Turci"
NOTE = re.compile(r"^(notes|chains)/\d+\.md$")
CORRECTION = re.compile(r"^corrections/(\d+)\.md$")
MIN_SIMILARITY = 0.93


def old_meta(base, path):
    r = subprocess.run(["git", "show", f"{base}:{path}"], capture_output=True, text=True)
    return split(r.stdout, path)[0] if r.returncode == 0 else {}


def main(base, head):
    diff = subprocess.run(
        ["git", "diff", "--name-status", "--no-renames", base, head],
        capture_output=True, text=True, check=True,
    ).stdout.splitlines()
    errors = []
    for line in diff:
        status, path = line.split("\t", 1)
        if path.startswith("questions/"):
            if status != "A":
                errors.append(f"{path}: questions can't be changed or deleted once published")
                continue
            if parse(path)[0].get("author") != QUESTION_AUTHOR:
                errors.append(f"{path}: questions must be authored by {QUESTION_AUTHOR}")
        elif CORRECTION.match(path):
            if status != "A":
                errors.append(f"{path}: corrections are added once and never changed or deleted")
                continue
            qid = CORRECTION.match(path).group(1)
            qs = [q for q in Path("questions").glob("*.md") if parse(q)[0].get("id") == qid]
            if not qs:
                errors.append(f"{path}: no question with id {qid}")
                continue
            meta, body = parse(path)
            for field in ("date", "author", "change"):
                if not meta.get(field):
                    errors.append(f"{path}: missing '{field}'")
            ratio = similarity(parse(qs[0])[1], body)
            if ratio < MIN_SIMILARITY:
                errors.append(f"{path}: changes too much of the question ({ratio:.0%} similar, minimum {MIN_SIMILARITY:.0%}); corrections may only fix spelling, grammar and punctuation")
        elif NOTE.match(path):
            if status == "D":
                errors.append(f"{path}: notes can be revised but not deleted")
                continue
            meta = parse(path)[0]
            fields = ("updated", "author", "change") + (("thoughts",) if path.startswith("chains/") else ())
            for field in fields:
                if not meta.get(field):
                    errors.append(f"{path}: missing '{field}'")
            if meta.get("stance") not in STANCES:
                errors.append(f"{path}: stance must be one of {sorted(STANCES)}")
            if status == "M":
                old = old_meta(base, path)
                if meta.get("change") == old.get("change"):
                    errors.append(f"{path}: revised without a new 'change' line describing the revision")
                if meta.get("updated", "") < old.get("updated", ""):
                    errors.append(f"{path}: 'updated' date went backwards")
    for e in errors:
        print("::error::" + e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
