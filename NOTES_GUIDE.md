# Guide for revising notes

This guide is followed by the scheduled update that revises notes.

Each question has **one living note**, `notes/<id>.md`. It is revised in place so that it always gives the current, best picture. The site rebuilds the full history from git: every committed version, who wrote it, what changed and a word-by-word diff.

1. **Never touch `questions/`.** Never delete a note.
2. Thoughts can be linked (`follows` / `precedes` in their front matter). A note is about its own thought, but read the connected thoughts and their notes too. Don't repeat their material: refer to them ("see No. 001") and focus on what this thought adds.
3. For each question, read the current note and its git history (`git log -p notes/<id>.md`). Revise the note **only if there is something genuinely new**: a new source, a stronger argument, or a change in the balance of evidence. It's fine to leave a note unchanged.
4. When revising, rewrite the note so it reads as a coherent whole. Don't just add paragraphs at the end. Keep the body to at most about 200 words, plain and clear, followed by a **Sources** heading, a blank line, and a list with full references (authors, title, venue, year; DOI or URL where available). Cite only sources you are confident exist, and never invent references. Remove a source only if it is wrong or superseded, and say so in `change`.
5. Update the front matter:
   ```
   ---
   updated: YYYY-MM-DD
   author: Claude (Anthropic)
   session: <link to the session making this revision>
   change: One or two sentences: what changed in this revision, and why.
   stance: supportive | critical | mixed | contextual
   summary: One sentence giving the current state of the evidence.
   ---
   ```
   `change` must be new for every revision; the check rejects a revision without one. `stance` is the note's *current* overall bearing on the question. When it changes, explain why in `change`.
6. One commit per note revised, with the `change` text as the commit message, e.g. `notes/002: Added Butterfield's reply; stance moves from supportive to mixed.`
7. Run `python scripts/build.py` to check that it builds.

# Correcting questions

Questions are Francesco Turci's own words; their files in `questions/` are never changed. Spelling, grammar and punctuation are fixed in a separate, tracked layer:

1. For a question without a file in `corrections/`, check its text. If it has spelling, grammar or punctuation errors, add `corrections/<id>.md`:
   ```
   ---
   date: YYYY-MM-DD
   author: Claude (Anthropic)
   session: <link to this session>
   change: The corrections made, briefly (e.g. Hyphenated "ill-defined"; lower-case "incompatible" mid-sentence.)
   ---
   The full corrected text of the question.
   ```
2. Fix **only** clear errors of spelling, grammar and punctuation. Do not rephrase, tighten, change word choice, tone or meaning, or "improve" style. When unsure, leave it. If there are no errors, add no file.
3. A correction is written once and never changed. The check rejects one that changes too much of the text.
4. The site shows the corrected text without comment; the original stays in the repository.
