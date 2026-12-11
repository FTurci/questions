# Guide for revising notes

This guide is followed by the scheduled update that revises notes.

Each question has **one living note**, `notes/<id>.md`. It is revised in place so that it always gives the current, best picture. The site rebuilds the full history from git: every committed version, who wrote it, what changed and a word-by-word diff.

1. **Never touch `questions/`**: thoughts are Francesco Turci's alone, and he may edit them at any time. Never delete a note.
2. Ignore binned thoughts (`binned` in their front matter, `binned` in `_site/data.json`): don't correct them or write or revise their notes. Their notes stay as they are. When a thought is binned or restored, revise the affected chain note (its `thoughts` line and text) on the next run.
   Thoughts can be linked (`follows` / `precedes` in their front matter). A note is about its own thought, but read the connected thoughts and their notes too. Don't repeat their material: refer to them ("see No. 001") and focus on what this thought adds.
3. When a thought has been edited since its note was last updated (compare the thought's `edited` date and `versions` in `_site/data.json` with the note's `updated`), re-read it and revise the note if the change matters, saying in `change` which edit it responds to. Do the same for its chain note.
4. For each question, read the current note and its git history (`git log -p notes/<id>.md`). Revise the note **only if there is something genuinely new**: a new source, a stronger argument, or a change in the balance of evidence. It's fine to leave a note unchanged.
5. When revising, rewrite the note so it reads as a coherent whole. Don't just add paragraphs at the end. Keep the body to at most about 200 words, plain and clear, followed by a **Sources** heading, a blank line, and a list with full references (authors, title, venue, year; DOI or URL where available). Cite only sources you are confident exist, and never invent references. Remove a source only if it is wrong or superseded, and say so in `change`.
6. Update the front matter:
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
7. One commit per note revised, with the `change` text as the commit message, e.g. `notes/002: Added Butterfield's reply; stance moves from supportive to mixed.`
8. Run `python scripts/build.py` to check that it builds.

# Chains: titles and chain notes

Linked thoughts form chains. Each chain of **two or more thoughts** has a file `chains/<id>.md`, where `<id>` is the first thought of the chain when the file is created. The file name stays the same even if the chain later grows.

1. **Title.** Every chain has a title of the form **"On …"**: short (about 2–7 words), lower case after "On", naming what the chain is about rather than summarising its answer, e.g. "On where the self comes from". Revisit the title whenever thoughts join, leave or change, and at the monthly review; change it only when it no longer fits, and say so in `change`.
2. **Chain note.** Once a chain has **three or more thoughts**, the file also gets a body: a note about the chain as a whole (how the thoughts connect and develop, the line or tension running through them, the questions the chain raises that no single thought does). Refer to the individual notes ("see No. 003") instead of repeating them. At most about 200 words plus sources. A chain of two has a title only (empty body, no stance needed).
3. Front matter:
   ```
   ---
   updated: YYYY-MM-DD
   author: Claude (Anthropic)
   session: <link to this session>
   title: On …
   change: What changed in this revision, and why.
   thoughts: "001, 003, 005"
   stance: supportive | critical | mixed | contextual   (only with a chain note)
   summary: One sentence on the chain.                  (only with a chain note)
   ---
   ```
   `thoughts` lists every thought in the chain, in reading order.
4. Like other notes: revised in place, never deleted, every revision with a new `change`.
5. On the site, the title appears above the chain, in the Index and in the panel; the chain note appears in the **Whole chain** tab.

# Correcting thoughts

Thoughts are Francesco Turci's own words; Claude never changes their files in `questions/`. Spelling, grammar and punctuation are fixed in a separate layer, tied to one version of the text:

1. For a thought with no valid correction (in `_site/data.json`, `correction` is null), check its text. If `correction_stale` is true, the thought was edited after its correction: check the new text and replace the file. If it has spelling, grammar or punctuation errors, add `corrections/<id>.md`:
   ```
   ---
   date: YYYY-MM-DD
   author: Claude (Anthropic)
   session: <link to this session>
   of: <fingerprint of the text corrected: python -c "import sys; sys.path.insert(0, 'scripts'); from build import parse, text_hash; print(text_hash(parse(sys.argv[1])[1]))" questions/<file>>
   change: The corrections made, briefly (e.g. Hyphenated "ill-defined"; lower-case "incompatible" mid-sentence.)
   ---
   The full corrected text of the question.
   ```
2. Fix **only** clear errors of spelling, grammar and punctuation. Do not rephrase, tighten, change word choice, tone or meaning, or "improve" style. When unsure, leave it. If there are no errors, add no file.
3. The check rejects a correction whose `of` doesn't match the current text, or that changes too much of it. If a stale correction is no longer needed (the edit fixed the errors), delete the file.
4. The site shows the corrected text without comment; the original stays in the repository.
