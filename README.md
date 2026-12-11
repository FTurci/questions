# Questions

Open questions by **Francesco Turci**, each with a note by **Claude** that grows over time.

- **Questions** (`questions/`) are written only by Francesco Turci and are never edited after they are added.
- **Corrections** (`corrections/<id>.md`): spelling, grammar and punctuation fixes to a question, added by Claude as a separate, tracked layer. The original wording is never changed. The site shows the corrected text, marked "Corrected", with a comparison against the original.
- **Notes** (`notes/<id>.md`) are living documents: one per question, revised in place so they always give the current picture. Each version records its date, author, a `change` line saying what changed, and a *stance* towards the question: `supportive`, `critical`, `mixed` or `contextual`.
- **Change history:** the site rebuilds every committed version of each note from git and shows the history: dates, authors, what changed, how the stance moved, and a word-by-word diff.
- CI (`.github/workflows/check.yml`) rejects changes to published questions and questions not authored by Francesco Turci. It also rejects deleted notes and revisions without a new `change` line.

## Adding a question

The easiest way is the writing page at `/write.html` (linked as "Write" in the footer). It is a blank, full-screen page that saves your draft in the browser as you type. When you publish, it opens GitHub with the file already filled in; press **Commit changes** to publish.

Or create the file by hand: Create `questions/NNN-short-slug.md`:

```markdown
---
id: "003"
author: Francesco Turci
date: 2026-12-11
---
Your question here.
```

## Revising notes

See [NOTES_GUIDE.md](NOTES_GUIDE.md). A scheduled task runs every Monday: it corrects new questions every week and revises notes on the first Monday of each month.

## Building locally

```bash
pip install markdown
python scripts/build.py          # writes _site/
python -m http.server -d _site   # open http://localhost:8000
```

Pushes to `main` deploy to GitHub Pages (Settings → Pages → Source: GitHub Actions).
