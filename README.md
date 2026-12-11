# Questions

Open questions by **Francesco Turci**, each with a note by **Claude** that grows over time.

- **Questions** (`questions/`) are written only by Francesco Turci and are never edited after they are added.
- **Notes** (`notes/<id>/`) are made of dated entries. Each entry names its author, gives a short summary and sources, and has a *stance* towards the question: `supports`, `challenges`, `complicates` or `context`. New entries are added; old ones are never rewritten. The site shows the latest entry first, with the earlier ones kept as a timeline.
- CI (`.github/workflows/check.yml`) blocks any change that modifies or deletes an existing question or note. It also blocks questions not authored by Francesco Turci.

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

## Adding a note entry

See [NOTES_GUIDE.md](NOTES_GUIDE.md). Entries are written by the scheduled update.

## Building locally

```bash
pip install markdown
python scripts/build.py          # writes _site/
python -m http.server -d _site   # open http://localhost:8000
```

Pushes to `main` deploy to GitHub Pages (Settings → Pages → Source: GitHub Actions).
