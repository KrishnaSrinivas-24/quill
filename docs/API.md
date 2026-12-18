# Quill API reference

Base path: `/api`. All bodies are JSON. Every route except `/health`, `/auth/register` and `/auth/login`
needs `Authorization: Bearer <token>`.

## Error format

Every error, from validation to a crash, has the same shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": [ { "location": "body", "path": "password", "message": "Password must be at least 8 characters" } ] } }
```

| Status | Code | When |
|---|---|---|
| 400 | `INVALID_ID` | An id in the URL is not a valid ObjectId |
| 400 | `INVALID_JSON` | The body is not valid JSON |
| 401 | `UNAUTHORIZED` | Missing, malformed, tampered or expired token |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password (same message for both) |
| 404 | `NOT_FOUND` | Unknown route, or a page that does not exist, is trashed, or belongs to another user |
| 409 | `EMAIL_TAKEN` | Registering an email that already has an account |
| 409 | `INVALID_MOVE` | Moving a page inside itself or one of its sub-pages |
| 409 | `NOT_IN_TRASH` | Restoring or permanently deleting a page that is not trashed |
| 409 | `NOT_A_TRASH_ENTRY` | Restoring or deleting a page that was trashed along with its parent |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 1 MB |
| 422 | `VALIDATION_ERROR` | Body or query failed validation; `details` lists each field |
| 429 | `RATE_LIMITED` | More than 20 auth attempts in 15 minutes from one IP |
| 500 | `INTERNAL_ERROR` | Unexpected failure (details are logged, never returned) |

## Auth

| Method | Path | Body | Success |
|---|---|---|---|
| POST | `/auth/register` | `{ name (1–80), email, password (8–128) }` | 201 `{ token, user: { id, name, email } }` |
| POST | `/auth/login` | `{ email, password }` | 200 `{ token, user }` |
| GET | `/auth/me` | — | 200 `{ user }` |

Tokens are JWTs signed with `JWT_SECRET`, valid for `JWT_EXPIRES_IN` (default 7 days).

## Pages

A page: `{ id, parentId, title, icon, blocks: [{ id, type, text, checked }], trashedAt, createdAt, updatedAt }`.
Block `type` is one of `paragraph`, `heading1`, `heading2`, `todo`, `bullet`, `divider`. A page holds at most 500 blocks; block text is at most 5000 characters.

| Method | Path | Body / query | Success |
|---|---|---|---|
| GET | `/pages` | — | 200 `{ tree: [{ id, parentId, title, icon, children: [...] }] }` (live pages only, no blocks) |
| POST | `/pages` | `{ title?, icon?, parentId? }` | 201 `{ page }` |
| GET | `/pages/:id` | — | 200 `{ page }` |
| PATCH | `/pages/:id` | at least one of `{ title, icon, blocks }`; `blocks` replaces the whole list | 200 `{ page }` |
| PATCH | `/pages/:id/move` | `{ parentId: id \| null }` | 200 `{ page }` |
| DELETE | `/pages/:id` | — | 204; the page and its live sub-pages go to the trash |
| GET | `/pages/trash` | — | 200 `{ pages: [{ id, title, icon, trashedAt }] }` (one entry per delete) |
| POST | `/pages/:id/restore` | — | 200 `{ page }`; restores everything that delete removed. If the old parent is gone or trashed, the page moves to the top level |
| DELETE | `/pages/:id/permanent` | — | 204; deletes the trashed page and every page below it |
| GET | `/pages/search` | `?q=` (1–100 chars) | 200 `{ results: [{ id, title, icon, snippet }] }` up to 20, case-insensitive, matches title or block text |

Unknown body fields (for example `owner`) are stripped by validation and never applied.
