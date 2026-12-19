# Code0 usage log

A running record of every Code0 (`frigga.code0`) interaction while building Quill. The README's
"AI development experience" section is drawn from these entries. Each entry records what was actually
asked and returned, what was independently checked, and the outcome, including where Code0 was wrong.

<!-- Entry template
## N. <short title> (<time>)
- **Goal:**
- **What I asked Code0:**
- **What Code0 returned:**
- **What I verified independently:**
- **Outcome / change made:**
- **Friction noticed:**
-->

## 1. Codebase briefing and review of Quill (2026-12-19, ~13:30 IST)
- **Goal:** get an independent read of the finished codebase before submission: does the architecture hang together, and what would a reviewer flag?
- **What I asked Code0:** "Understand the quill project" (no folder open in the Code0 window, no repositories indexed).
- **What Code0 did:** listed repositories (none indexed), then ran PowerShell to find the project on disk, read the README and five core files (11 tool calls, ~47 s, ~3.5k tokens). It returned a briefing (features, request flow, data model, trash design, autosave, how to run) and a "what needs attention" list.
- **What Code0 returned that I checked:**

  | Code0 claim | My check | Verdict |
  |---|---|---|
  | The README's Code0 section is still a TODO and this log is empty | Opened both files | Correct |
  | "A failed save loses the edit": `useDebouncedSave.js` clears the pending value before the request and never restores it | Read the code; then blocked one PATCH in the browser test. The status went to "error" and no save ever followed without another keystroke; leaving the page lost the edit | **Partly right, real bug.** The text stays on screen (so it isn't lost immediately), but it is never retried and is lost on navigation |
  | Node version mismatch (spec says 24, README says 20+) | `package.json` engines `>=20`, Dockerfiles use 22, developed on 24 | Correct, documentation only |
  | A sub-page restored while its parent is trashed stays at the top level even after the parent is restored | Read `pageService.restorePage` | Correct; it was only partly documented |
  | "15 commits, conventional-commit style" | `git log --oneline` | Correct |
  | "README says 47 tests; I have not run them" | Ran `npm test`: 47/47 | Correct, and it was honest about not running them |

- **Outcome / changes made:**
  - Autosave queue moved out of the React hook into `client/src/lib/autosaver.js` (plain JS) with 6 unit tests (`npm test` in `client/`). Failed saves are re-queued and retried with back-off (2 s doubling to 30 s); a newer edit always wins over a failed older one; no retries after the page unmounts. A new browser check (offline PATCH → automatic retry → text persists after reload) **fails on the old code and passes on the new**.
  - README: Node requirement clarified; the restore-detaches-sub-page behaviour added to known limitations.
- **Friction noticed (for the PM report):**
  - With no folder open, Code0 searched `D:\Projects` and my home directory and offered to read unrelated private repositories (my capstone and personal notes). There was no prompt asking which folder it may read. A workspace boundary / permission prompt would build trust.
  - The first message failed with "Fable 5.2 requires usage credits"; the model had to be switched manually.
  - It greeted me with the persona from my own global agent instructions ("Sir") and knew my other project paths, so it appears to load agent configuration from my home directory. I did not expect that from a VS Code extension, and nothing told me it was happening.
  - Its review was strongest where it read code closely (autosave) and weakest on things it could only infer (it did not run the tests).
