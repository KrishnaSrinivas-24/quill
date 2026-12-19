# Quill

**A quiet workspace for nested notes and documents, built on the MERN stack.**

Quill lets you keep notes the way projects are actually shaped: a roadmap page holds a spec page, which holds
the meeting notes for that spec. Each page is written in blocks (headings, paragraphs, to-dos, bullets, dividers),
saves itself as you type, and can be found again with search. Deleted pages go to a trash you can restore from.

![Editor](docs/screenshots/02-editor.png)

## The problem

Notes for a piece of work end up scattered across chat threads, local files and flat note apps. Flat lists
can't express that a spec belongs to a project, and plain text files have no structure (to-dos, headings)
you can act on. Quill is a small, self-hostable answer: a page tree with structured block content, private to
each user.

## Features

| Area | What you can do |
|---|---|
| Accounts | Register and sign in (JWT). Each user sees only their own workspace. |
| Page tree | Create pages and sub-pages to any depth, expand and collapse them in the sidebar (remembered between visits), follow breadcrumbs, move a page anywhere with **Move to…** |
| Block editor | Type `/` for the block menu (text, heading 1/2, to-do, bulleted list, divider). Enter splits a block at the caret; Enter on an empty list item leaves the list; Backspace at the start of a block turns it back into text, then merges it into the block above. Arrow keys move between blocks. |
| Autosave | Changes save 600 ms after you stop typing, one request at a time, with a visible *Editing… / Saving… / Saved* state. A pending edit is saved even if you switch pages straight away, and a save that fails (for example, the network drops) is kept and retried automatically with back-off. |
| Trash | Deleting a page also hides its sub-pages. Restore brings back exactly what that delete removed; if the old parent is gone, the page comes back at the top level. Permanent delete removes the whole sub-tree. |
| Search | Search titles and block text; results show the matching line. |
| Page details | Pick an emoji icon for each page; the title and icon update the sidebar. |

## Technologies

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18, Vite, React Router 7, plain CSS | Small surface, fast dev server with an API proxy, no UI kit to hide behaviour behind |
| Backend | Node.js, Express 4 | Routes → controllers → services → models, one error format |
| Database | MongoDB with Mongoose 8 | Pages and their blocks are one document: one read to open a page, one write per save |
| Validation | zod | Parses and strips every request body, query and param before a controller sees it |
| Security | bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit | Hashed passwords, signed tokens, safe headers, one allowed origin, slowed-down login guessing |
| Testing | Jest, Supertest, mongodb-memory-server, Playwright | API and unit tests against a real (in-memory) MongoDB; a browser smoke test over the real UI |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>Sidebar · PageView · BlockEditor]
  end
  UI -- "fetch /api + Bearer JWT" --> R

  subgraph API[Express API]
    R[Routes<br/>auth · pages] --> M[Middleware<br/>requireAuth · validate · validateId]
    M --> C[Controllers]
    C --> S[Services<br/>authService · pageService]
    S --> T[pageTree<br/>pure tree logic]
    S --> Mo[Mongoose models<br/>User · Page]
    E[errorHandler<br/>one error shape]
  end
  Mo --> DB[(MongoDB)]
```

**Data model.** A `Page` has an `owner`, a `parentId` (null at the top level), a title, an icon, and an embedded
array of `blocks`. The tree is an *adjacency list*: each page points at its parent, so moving a page is one
field update. Tree questions ("what is below this page?", "would this move create a loop?") are answered by
`server/src/services/pageTree.js`, a set of pure functions tested without a database.

**Trash.** Deleting is a soft delete: the page and its live sub-pages get `trashedAt` and a `trashRoot` pointing
at the page the user deleted. Restore brings back the pages with that `trashRoot`, so a sub-page that was deleted
separately earlier stays in the trash as its own entry.

**Rules the server enforces** (the UI is never trusted):
- Every page query is scoped by `owner`. Another user's page answers **404**, not 403, so ids can't be probed.
- A page can't be moved inside itself or its sub-pages (**409 `INVALID_MOVE`**).
- Malformed ids answer **400 `INVALID_ID`** instead of crashing as a Mongoose cast error.
- Only known block types, at most 500 blocks a page and 5000 characters a block (**422**).
- Fields the client must not set, such as `owner`, are stripped by validation.

```
quill/
├── server/                 Express API
│   ├── src/
│   │   ├── app.js          builds the app (no listen) so tests can drive it
│   │   ├── server.js       config check, DB connect, listen
│   │   ├── config/         env + db
│   │   ├── routes/         URL → middleware → controller
│   │   ├── controllers/    HTTP in/out only
│   │   ├── services/       business rules (authService, pageService, pageTree)
│   │   ├── models/         User, Page
│   │   ├── validators/     zod schemas
│   │   ├── middleware/     auth, validate, validateId, errorHandler
│   │   └── utils/          AppError, asyncHandler
│   └── tests/              Jest + Supertest
├── client/                 React SPA
│   └── src/
│       ├── api/client.js   fetch wrapper → ApiError
│       ├── context/        AuthContext
│       ├── hooks/          useDebouncedSave
│       ├── components/     Sidebar, PageTreeItem, BlockEditor, Block, SlashMenu, SearchBox, MoveMenu, IconPicker
│       └── pages/          AuthPage, Workspace, PageView, TrashView
├── e2e/smoke.js            browser smoke test
├── docs/                   API reference, testing notes, screenshots
└── docker-compose.yml
```

## Setup and installation

Requirements: **Node.js 20 or newer** (developed and tested on Node 24; the Docker images use Node 22) and npm. MongoDB is optional (see option A).

```bash
git clone <this repository>
cd quill
cd server && npm install && cd ..
cd client && npm install && cd ..
```

## Running the application

### Option A: no database install (quickest)

```bash
# terminal 1
cd server
npm run dev:memory      # API on http://localhost:5000 with a throwaway in-memory MongoDB

# terminal 2
cd client
npm run dev             # app on http://localhost:5173
```

Open http://localhost:5173 and create an account. Data is lost when the API stops.

### Option B: your own MongoDB (local or Atlas)

```bash
cd server
cp .env.example .env    # set MONGO_URI and a long random JWT_SECRET
npm run dev             # restarts on file changes
```

Then start the client as above.

### Option C: Docker

```bash
docker compose up --build    # http://localhost:8080
```

This runs MongoDB, the API and the built client behind nginx (which proxies `/api`). Set `JWT_SECRET` in your
environment for anything beyond a local demo.

## Tests

```bash
cd server && npm test        # 47 API and unit tests, no database needed
cd client && npm test        # 6 unit tests for the autosave queue (node --test, no extra dependencies)
```

The browser smoke test (26 checks over the real UI) and the bugs found while testing are described in
[docs/TESTING.md](docs/TESTING.md). The full endpoint list and error codes are in [docs/API.md](docs/API.md).

## Screenshots

| | |
|---|---|
| ![Sign in](docs/screenshots/01-login.png) Sign in | ![Sub-page](docs/screenshots/03-subpage.png) Nested sub-page with breadcrumb |
| ![Slash menu](docs/screenshots/04-slash-menu.png) `/` block menu | ![Search](docs/screenshots/05-search.png) Search over block text |
| ![Trash](docs/screenshots/06-trash.png) Trash | ![Mobile](docs/screenshots/07-mobile.png) Narrow screen |

## AI development experience (Code0)

I used Code0 (`frigga.code0`) as an independent reviewer once Quill worked end to end. The full record is in
[`CODE0_LOG.md`](CODE0_LOG.md). It lists every claim Code0 made, how I checked it, and the verdict. The three
tasks below all came from one session, started with "Understand the quill project", with no folder open and
nothing indexed.

**1. Understanding the codebase.** In about 47 seconds Code0 found the project on disk and read the README and five
core files. It returned a briefing on features, request flow, data model, trash design and autosave.
*Verified:* I checked every architectural claim against the code, and all of them were correct.
*Outcome:* a second opinion that the structure hangs together the way the design doc intends.

**2. Debugging: an autosave bug my tests had missed.** Code0 flagged that `useDebouncedSave` cleared the pending
edit before sending it and never restored it if the save failed.
*Verified:* I blocked one save in a browser test. No retry ever followed, and leaving the page lost the edit, so
the bug was real. Code0 was partly right: the text stays on screen, so it isn't lost straight away. My 47 API
tests and 25 browser checks had all passed with this bug present.
*Outcome:* the save queue moved into `client/src/lib/autosaver.js`, with 6 unit tests. A failed save is now retried
with back-off (2 s doubling to 30 s), and a newer edit always replaces a failed older one. A new browser check
blocks a save and confirms it is retried and survives a reload. It **fails on the old code and passes on the
new**. The commit is marked "(found with Code0)".

**3. Checking the docs against the code.** Code0 pointed out three gaps:
- the Node version in the README didn't match the spec;
- a sub-page restored while its parent is still in the trash stays at the top level, and this was only partly
  documented;
- the README's Code0 section was still a TODO.

*Verified:* I checked each one against `package.json`, the Dockerfiles and `pageService.restorePage`. All three
were correct.
*Outcome:* the Node requirement is now clear, and the restore behaviour is listed under *Known limitations*.

**Where it fell short.** With no folder open, it searched my home directory and offered to read unrelated
private projects without asking. Its first message failed on model credits. It also wrote what it had checked
in code and what it had taken on trust (the test count) in the same confident voice, so I had to verify every
claim myself. I cover these, with proposed fixes, in my separate Code0 product assessment.

## Known limitations

- **Single user per workspace.** No sharing or real-time collaboration; two tabs editing the same page will
  overwrite each other (last save wins).
- **Restoring a sub-page on its own detaches it.** If a page is restored while its parent is still in the trash,
  it comes back at the top level and stays there when the parent is restored later; move it back with *Move to…*.
- **Whole-page saves.** Each autosave sends the full block list. Fine for pages of up to 500 blocks; a large
  multi-user editor would send per-block operations instead.
- **Plain text blocks.** No bold, links or inline formatting; no images or file uploads.
- **No drag-and-drop.** Pages are moved with *Move to…*; blocks are reordered by splitting and merging.
- **Token in `localStorage`.** Simple and survives reloads, but readable by any script on the page if an XSS bug
  existed. An httpOnly cookie would be safer. Tokens can't be revoked before they expire.
- **Search is a regular-expression scan** over the user's pages. Fine at this scale; a large workspace would
  use a MongoDB text or Atlas Search index.
- **Tree built in memory.** Trash and move load the user's page list (titles and ids only) to walk the tree.
  Fast for hundreds of pages; thousands would call for a materialised path or `$graphLookup`.
- **Dev-only audit notice.** `npm audit` in `server/` reports a moderate advisory in `glob`, pulled in by Jest
  (a test-only dependency). The production image installs without dev dependencies.

## Future work

Sharing and permissions, drag-and-drop for pages and blocks, inline formatting, page templates, version
history, and a text index for search.
