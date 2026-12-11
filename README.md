# Questions

Open questions by **Francesco Turci**, each with a note by **Claude** that grows over time.

- **Thoughts** (`questions/`) are written only by Francesco Turci. They can be refined and re-linked at any time; every version is kept, and the site shows earlier versions with a word-by-word comparison.
- **Corrections** (`corrections/<id>.md`): spelling, grammar and punctuation fixes to a thought, added by Claude as a separate layer tied to one version of the text (`of`). Claude never changes the thought itself. The site shows the corrected text; when the thought is edited, the old correction is dropped and the new text is checked again.
- **Notes** (`notes/<id>.md`) are living documents: one per question, revised in place so they always give the current picture. Each version records its date, author, a `change` line saying what changed, and a *stance* towards the question: `supportive`, `critical`, `mixed` or `contextual`.
- **Chain notes** (`chains/<id>.md`): once three or more thoughts are linked into a chain, the chain gets a note of its own on how the thoughts connect, with the same tracked history. It shows in a **Whole chain** tab.
- **Change history:** the site rebuilds every committed version of each note from git and shows the history: dates, authors, what changed, how the stance moved, and a word-by-word diff.
- CI (`.github/workflows/check.yml`, `scripts/check_rules.py`) checks that every commit changing thoughts is authored by Francesco Turci and that a thought's id never changes. It also checks that corrections match the current text and fix only small things, and that notes are never deleted and every revision says what changed.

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

## Editing a thought

Select it on the site and click **Edit** (next to its date). The writing page opens with your text and its links ("Follows", "Leads to"), which you can change to move the thought within or between chains. **Save** copies the revised file and opens GitHub's editor for it: select all, paste, and commit. The earlier version stays in the history.

## Binning a thought

In edit mode, **Bin this thought** adds a `binned: <date>` line to its file (the same copy, paste and commit). The thought and its note leave the site and appear on the **Bin** page (`bin.html`, linked in the footer). Thoughts that followed it are unlinked from it, and a chain note whose chain has come apart is hidden. Nothing is deleted: **Restore** on the Bin page removes the line again, and the thought comes back with its note and links.

## Building locally

```bash
pip install markdown
python scripts/build.py          # writes _site/
python -m http.server -d _site   # open http://localhost:8000
```

Pushes to `main` deploy to GitHub Pages (Settings → Pages → Source: GitHub Actions).
