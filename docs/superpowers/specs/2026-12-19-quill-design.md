# Quill — Design (short)

**Date:** 2026-12-19 · **Deadline:** submit by ~13:00 IST (hard limit ~18:35 IST)

## Intent
A minimal, self-hosted workspace for nested notes and documents (Notion-style genre, original name and look), built on the MERN stack for the Frigga Cloud SDE Intern assessment. It must show full-stack structure, real data modelling, validation, error handling, tests and genuine Code0 usage.

**Problem:** individuals and small teams scatter notes across files and chat; flat note apps can't express hierarchy (project → spec → meeting notes). Quill gives a nested page tree with structured block content.

## Goals
- Auth (register / login, JWT), per-user workspace isolation.
- Page tree: nested pages, emoji icon + title, create sub-page, expand/collapse, move (re-parent).
- Block editor: paragraph, heading 1/2, to-do, bulleted item, divider. `/` menu, Enter = new block, Backspace on empty = delete. Debounced autosave.
- Trash: soft delete cascades to descendants; restore; permanent delete.
- Search pages by title or block text.
- Server-enforced invariants: no cycles on move, ownership on every query, validated input, one error shape `{ error: { code, message, details } }`.

## Non-goals (README "Future work")
Real-time collaboration, sharing, databases/tables, drag-and-drop reorder, rich inline formatting, file uploads.

## Anti-goals
- Code the author cannot explain line by line.
- One giant commit; placeholder Code0 documentation.
- Copying code from other candidates' submissions.

## Approaches considered
1. **Blocks embedded in the Page document (chosen).** One read/write per page, autosave is a single PUT of the block array. Simple to explain; 16 MB doc limit is irrelevant at this scale.
2. Blocks as a separate collection. Finer-grained updates, but many writes per keystroke burst and ordering logic — overkill for the scope.
3. Rich-text library (TipTap/Slate) storing JSON. Faster editor polish, but hides the interesting logic inside a dependency and is harder to defend.

Tree storage: `parentId` reference on each page (adjacency list). Descendants via a pure in-memory traversal of the user's pages (`pageTree` service) — unit-testable without a DB, and user page counts are small.

## Stack (author's call)
- `server/`: Node 24, Express, Mongoose, zod, jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit. Layers: routes → controllers → services → models. Jest + Supertest + mongodb-memory-server.
- `client/`: React (Vite), React Router, plain fetch wrapper, hand-written CSS (dark, restrained).
- Root: `docker-compose.yml` (mongo + server + client), `.env.example`s, README, `CODE0_LOG.md`, `docs/API.md`, `docs/TESTING.md`.

## Left to the builder
Exact CSS, component split, debounce interval (~600 ms), pagination (not needed at this scale).
