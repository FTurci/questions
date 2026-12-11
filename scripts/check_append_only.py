"""Enforce the project's rules on a range of commits.

- questions/ and notes/ are append-only: existing files may not be modified,
  renamed or deleted.
- Every question must be authored by the site owner (QUESTION_AUTHOR).
- Every note entry must name an author and a valid stance.

Usage: python scripts/check_append_only.py <base-sha> <head-sha>
"""
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from build import STANCES, parse  # noqa: E402

QUESTION_AUTHOR = "Francesco Turci"
PROTECTED = ("questions/", "notes/")


def main(base, head):
    diff = subprocess.run(
        ["git", "diff", "--name-status", "--no-renames", base, head],
        capture_output=True, text=True, check=True,
    ).stdout.splitlines()
    errors = []
    for line in diff:
        status, path = line.split("\t", 1)
        if not path.startswith(PROTECTED):
            continue
        if status != "A":
            errors.append(f"{path}: status {status} — questions and notes are append-only")
            continue
        meta, _ = parse(Path(path))
        if path.startswith("questions/") and meta.get("author") != QUESTION_AUTHOR:
            errors.append(f"{path}: questions must be authored by {QUESTION_AUTHOR}")
        if path.startswith("notes/"):
            if not meta.get("author"):
                errors.append(f"{path}: note entry has no author")
            if meta.get("stance") not in STANCES:
                errors.append(f"{path}: stance must be one of {sorted(STANCES)}")
    for e in errors:
        print("::error::" + e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
