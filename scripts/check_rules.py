"""Enforce the project's rules on a range of commits.

- Thoughts (questions/) are written and edited only by the site owner. They
  may be refined and re-linked; every version is kept in git. Every commit that
  touches questions/ must be authored by the owner, and a thought's id never
  changes. (This guards against mistakes; commit author names can be set by
  anyone with push access.)
- Corrections (corrections/<id>.md) fix only spelling, grammar and
  punctuation of a thought. Each names the version it corrects (`of`, a
  fingerprint of the text), must match the current text, and must keep at
  least MIN_SIMILARITY of its characters.
- Notes (notes/<id>.md, and chain notes chains/<id>.md) are living documents. They may be revised, but never
  deleted, and every revision must say what changed (a new `change` line and
  an `updated` date), name its author and give a valid stance.

Usage: python scripts/check_rules.py <base-sha> <head-sha>
"""
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from build import STANCES, parse, similarity, split, text_hash  # noqa: E402

QUESTION_AUTHOR = "Francesco Turci"
OWNER_NAMES = {"Francesco Turci", "FTurci"}
NOTE = re.compile(r"^(notes|chains)/\d+\.md$")
CORRECTION = re.compile(r"^corrections/(\d+)\.md$")
MIN_SIMILARITY = 0.93
EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"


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
            if status == "D":
                continue  # removing a thought is allowed; the build rejects dangling links
            meta = parse(path)[0]
            if meta.get("author") != QUESTION_AUTHOR:
                errors.append(f"{path}: thoughts must be authored by {QUESTION_AUTHOR}")
            if status == "M" and meta.get("id") != old_meta(base, path).get("id"):
                errors.append(f"{path}: a thought's id can't change")
        elif CORRECTION.match(path):
            if status == "D":
                continue
            qid = CORRECTION.match(path).group(1)
            qs = [q for q in Path("questions").glob("*.md") if parse(q)[0].get("id") == qid]
            if not qs:
                errors.append(f"{path}: no question with id {qid}")
                continue
            meta, body = parse(path)
            for field in ("date", "author", "change", "of"):
                if not meta.get(field):
                    errors.append(f"{path}: missing '{field}'")
            if meta.get("of") and meta["of"] != text_hash(parse(qs[0])[1]):
                errors.append(f"{path}: 'of' doesn't match the thought's current text")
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
            body = parse(path)[1]
            if path.startswith("chains/"):
                title = meta.get("title", "")
                if not title.startswith("On "):
                    errors.append(f"{path}: chains need a title of the form 'On ...'")
            if body or path.startswith("notes/"):
                if meta.get("stance") not in STANCES:
                    errors.append(f"{path}: stance must be one of {sorted(STANCES)}")
            if status == "M":
                old = old_meta(base, path)
                if meta.get("change") == old.get("change"):
                    errors.append(f"{path}: revised without a new 'change' line describing the revision")
                if meta.get("updated", "") < old.get("updated", ""):
                    errors.append(f"{path}: 'updated' date went backwards")
    # Commits that touch thoughts must be the owner's.
    rng = head if base == EMPTY_TREE else f"{base}..{head}"
    log = subprocess.run(["git", "log", "--format=%h%x09%an", rng, "--", "questions/"],
                         capture_output=True, text=True).stdout
    for line in log.splitlines():
        sha, name = line.split("\t", 1)
        if name not in OWNER_NAMES:
            errors.append(f"commit {sha} changes thoughts but is authored by {name}; only {QUESTION_AUTHOR} edits thoughts")

    for e in errors:
        print("::error::" + e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
