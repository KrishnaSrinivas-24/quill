# Testing

## Automated API and unit tests

```bash
cd server
npm test
```

Jest and Supertest run the real Express app against a throwaway in-memory MongoDB
(`mongodb-memory-server`), so no database or `.env` is needed. Each test starts from empty collections.

| File | What it covers |
|---|---|
| `tests/pageTree.test.js` | Pure tree logic: nesting, hiding trashed sub-trees, orphan handling, descendant lookup, cycle detection. No database. |
| `tests/auth.test.js` | Register, login, token checks, duplicate email, validation errors, the standard error shape. |
| `tests/pages.test.js` | Page CRUD, ownership isolation, bad ids, block validation, moves, trash/restore/permanent delete, search. |

Result on the final commit:

```text
pages.test.js
  ✓ auth guard › rejects page requests without a token
  ✓ creating and reading pages › creates a page with defaults
  ✓ creating and reading pages › returns the nested tree for root > child > grandchild
  ✓ creating and reading pages › rejects a parentId that does not belong to the user with 404
  ✓ ownership and ids › hides another user's page behind 404, not 403
  ✓ ownership and ids › answers a malformed id with 400 INVALID_ID instead of a 500
  ✓ editing content › saves title, icon and blocks
  ✓ editing content › rejects an unknown block type with 422
  ✓ editing content › rejects more than 500 blocks with 422
  ✓ editing content › accepts the largest page the limits allow (500 blocks of 5000 characters)
  ✓ editing content › ignores fields the client must not set, such as owner
  ✓ moving pages › refuses to move a page under its own descendant with 409 INVALID_MOVE
  ✓ moving pages › moves a page to the top level
  ✓ trash › trashing a page hides it and its descendants and lists only the top trashed page
  ✓ trash › restoring brings the descendants back too
  ✓ trash › restoring a page whose parent is still trashed moves it to the top level
  ✓ trash › trashing a parent after a child was trashed separately keeps the child as its own trash entry
  ✓ trash › refuses to permanently delete a page that is not in the trash with 409 NOT_IN_TRASH
  ✓ trash › permanently deletes a trashed page and its descendants
  ✓ search › finds pages by block text with a snippet and ignores trashed pages
  ✓ search › treats regex characters in the query literally
  ✓ search › requires a query
  ✓ search › never returns another user's pages

auth.test.js
  ✓ health › reports ok
  ✓ POST /api/auth/register › creates a user and returns a token without the password hash
  ✓ POST /api/auth/register › rejects a duplicate email (case-insensitive) with 409 EMAIL_TAKEN
  ✓ POST /api/auth/register › rejects a short password with 422 VALIDATION_ERROR and field details
  ✓ POST /api/auth/login › returns a token for valid credentials
  ✓ POST /api/auth/login › rejects a wrong password with 401 INVALID_CREDENTIALS
  ✓ POST /api/auth/login › gives the same error for an unknown email (no account enumeration)
  ✓ GET /api/auth/me › rejects a missing token with 401 UNAUTHORIZED
  ✓ GET /api/auth/me › rejects a tampered token with 401
  ✓ GET /api/auth/me › returns the current user for a valid token
  ✓ unknown routes › return 404 NOT_FOUND in the standard error shape
  ✓ proxy awareness › does not trust X-Forwarded-For by default
  ✓ proxy awareness › trusts one proxy hop when configured, so rate limits key on the real client IP

pageTree.test.js
  ✓ buildTree › nests pages under their parents and keeps roots at the top level
  ✓ buildTree › hides a trashed page and everything under it
  ✓ buildTree › treats a page whose parent is missing as a root instead of dropping it
  ✓ descendantIds › returns every level below the page, excluding the page itself
  ✓ descendantIds › returns an empty list for a leaf
  ✓ wouldCreateCycle › is true when moving a page under itself
  ✓ wouldCreateCycle › is true when moving a page under its child
  ✓ wouldCreateCycle › is true when moving a page under its grandchild
  ✓ wouldCreateCycle › is false when moving a page under a sibling
  ✓ wouldCreateCycle › is false when moving a page under an unrelated root
  ✓ wouldCreateCycle › is false when moving a page under the top level (null)

Tests: 47 passed, 47 total
```

## Client unit tests

```bash
cd client
npm test
```

`src/lib/autosaver.test.js` tests the autosave queue on its own (Node's built-in test runner): debouncing,
one save at a time in order, a failed save being kept and retried, a newer edit winning over a failed one,
immediate flush, and no retries after unmount. 6 of 6 pass.

## Browser smoke test

`e2e/smoke.js` drives the real UI in Chrome (Playwright) and prints one line per check. It also regenerates
the screenshots in `docs/screenshots/`.

```bash
# terminal 1: cd server && npm run dev:memory
# terminal 2: cd client && npm run dev
cd e2e && npm install && npm run smoke
```

It uses the installed Google Chrome; set `CHROME_PATH` to use another Chromium build.

Checks: login redirect, server validation shown on the form, register, slash menu, Enter continuing a to-do list,
autosave reaching "Saved", content and checkbox state surviving a reload, Backspace merging blocks and Enter
splitting them again, sub-page creation with breadcrumb and nesting, search over block text, the move menu
hiding the page and its sub-pages, trashing the open page, trash listing, restore bringing sub-pages back,
the not-found state, a pending edit being saved when you switch pages mid-typing, a save that fails while offline being retried automatically and persisting, mobile layout, sign out, and no unexpected console errors. All 26 pass on the final commit. The first 25 were also run against the Docker Compose stack (`BASE_URL=http://localhost:8080`).

## Bugs found while testing

| Found by | Symptom | Cause | Fix |
|---|---|---|---|
| Browser smoke test | "Restore brings the sub-page back" failed | The test clicked the parent's expand arrow, but the parent was already expanded (expand state is remembered), so the click collapsed it | Test bug: it now reads `aria-expanded` first. App behaviour was correct. |
| `npm audit` | High-severity advisory in `react-router` 6 | Outdated major version | Upgraded to `react-router-dom` 7 (same APIs used) |
| Docker Compose run | API logged `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` behind nginx | Express did not trust the proxy, so every request looked like it came from nginx and all users shared one login rate-limit bucket | New `TRUST_PROXY` setting (1 in docker-compose); test `trusts one proxy hop when configured` |
| Code0 review | A save that failed was dropped from the queue: no retry until the next keystroke, and leaving the page lost the edit | The autosave cleared the pending value before sending it and never put it back on failure | Queue moved to `src/lib/autosaver.js` with unit tests; failed values are re-queued and retried with back-off. The browser check "a failed save is retried automatically" fails on the old code and passes on the new |
| Self-review | Saving a maximum-size page (500 blocks × 5000 characters) failed with 413 | The 1 MB JSON body limit was smaller than the largest page validation allows (~2.5 MB) | Limit raised to 4 MB in Express and nginx; test `accepts the largest page the limits allow` |
| Code review during build | Autosave was scheduled inside a React state updater | Updaters must be pure; Strict Mode runs them twice in development | Edits now build the next state from a ref and schedule the save outside the updater |
