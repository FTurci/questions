# Guide for note entries

This guide is followed by the scheduled update that adds notes.

1. **Never edit or delete** anything in `questions/` or an existing file in `notes/`. Only add new files.
2. For each question, read all of its existing entries first. Add a new entry **only if there is something genuinely new**: a new source, a stronger argument, or a change in the balance of evidence. It's fine to add nothing.
3. File name: `notes/<id>/<YYYY-MM-DD>-claude.md`.
4. Front matter:
   ```
   ---
   date: YYYY-MM-DD
   author: Claude (Anthropic)
   session: <link to the session that wrote it>
   stance: supports | challenges | complicates | context
   summary: One sentence saying what this entry adds.
   ---
   ```
   `stance` describes how the new material bears on the question's premise or on the direction it leans.
5. Body: at most about 150 words, plain and clear, followed by a **Sources** heading, a blank line, and a list with full references (authors, title, venue, year; DOI or URL where available). Cite only sources you are confident exist. Do not invent references.
6. Say what changed since the previous entry when it matters, such as "this weakens the 2026-12-11 claim that…".
7. Run `python scripts/build.py` to check that it builds. Commit with a message like `notes: add entry for 001 (2026-12-11)`.
