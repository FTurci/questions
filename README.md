# Questions

Open questions by **Francesco Turci**, each with a note by **Claude** that grows over time.

- **Questions** (`questions/`) are written only by Francesco Turci and are never edited after they are added.
- **Corrections** (`corrections/<id>.md`): spelling, grammar and punctuation fixes to a question, added by Claude as a separate, tracked layer. The original wording is never changed. The site shows the corrected text; the original stays in the repository.
- **Notes** (`notes/<id>.md`) are living documents: one per question, revised in place so they always give the current picture. Each version records its date, author, a `change` line saying what changed, and a *stance* towards the question: `supportive`, `critical`, `mixed` or `contextual`.
- **Chain notes** (`chains/<id>.md`): once three or more thoughts are linked into a chain, the chain gets a note of its own on how the thoughts connect, with the same tracked history. It shows in a **Whole chain** tab.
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

### Follow-ups and antecedents

A thought can build on earlier ones. Add `follows: "001"` to the front matter to make it a follow-up of No. 001, or `precedes: "002"` to make it an antecedent of No. 002 (several ids can be listed, separated by commas). Links live in the newer file, since published thoughts never change. The site nests follow-ups under the thought they extend and shows the connections both ways. On the site, select a thought and use **Add a follow-up** or **Add an antecedent**: the writing page then shows the thought you are extending and adds the link for you.

## Revising notes

See [NOTES_GUIDE.md](NOTES_GUIDE.md). A scheduled task checks every morning: it corrects new thoughts and writes their first notes (and chain notes), and on the first Monday of each month it revises existing notes.

## Building locally

```bash
pip install markdown
python scripts/build.py          # writes _site/
python -m http.server -d _site   # open http://localhost:8000
```

Pushes to `main` deploy to GitHub Pages (Settings → Pages → Source: GitHub Actions).
