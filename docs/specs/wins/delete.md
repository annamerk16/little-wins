---
type: feature
---
# Delete a win

## Why

Let users remove a win they no longer want while preventing them from learning
about or changing another user's data.

## Where it lives

- `apps/web/app/api/wins/[id]/route.ts` — HTTP handler.
- `packages/domain/src/index.ts` — owner-scoped deletion (`deleteWin`).
- `tests/integration/wins-delete.test.ts` — database behavior and ownership tests.
- `tests/integration/wins-delete-route.test.ts` — HTTP response and error tests.

## Behavior

`DELETE /api/wins/:id` derives the current user with the existing authentication
helper and deletes the matching win only when that user owns it. The request does
not accept a user id in its body, query string, or route parameters.

A successful deletion permanently removes the `Win` row and returns `204 No
Content` with an empty response body. The deletion is hard rather than soft
because the `Win` model has no `deletedAt` field.

If the id is unknown or belongs to another user, the endpoint returns 404 with
`{ error: { code: "NOT_FOUND", message: "Win not found" } }`; callers cannot
distinguish those cases. An unresolved user returns 401 with the shared error
shape. Auth storage/configuration unavailability returns 503 `AUTH_UNAVAILABLE`.
Authenticated writes require a matching Origin header; rejected origins return
403 `BAD_ORIGIN`. Unexpected win-query/database failures return a safe 500.

## Examples

| State / input | Behavior |
|---|---|
| The current user owns the requested win | 204, empty body; the row no longer exists |
| The requested win belongs to another user | 404, `NOT_FOUND`; the row remains unchanged |
| The requested id does not exist | 404, `NOT_FOUND` |
| The same deletion is requested a second time | 404, `NOT_FOUND` |
| No user id is resolved | 401, `UNAUTHENTICATED` |
| Auth storage/configuration unavailable | 503, `AUTH_UNAVAILABLE` |
| Win query/database access fails | 500, `INTERNAL_ERROR`; details are logged only on the server |

## Verify

Run:

```bash
pnpm exec vitest run tests/integration/wins-delete.test.ts tests/integration/wins-delete-route.test.ts
pnpm test
pnpm typecheck
pnpm build
```

With the local app running and a known win owned by a signed-in user, send
`curl.exe -i -X DELETE http://localhost:3000/api/wins/<id> -b <cookie-jar> -H "Origin: http://localhost:3000"`
using that user's real session cookie jar.
Confirm the first request returns 204 with no body, the win disappears from
`GET /api/wins`, and repeating the DELETE returns 404. Send the same request
for a win owned by a different test user and confirm it returns 404 without
deleting that row. Send a request without a valid session cookie and confirm
the structured 401 response without deletion. Never use identity headers to
authenticate the drill; see [the auth contract](../auth.md).

## Constraints & decisions

- One owner-scoped database operation performs the delete and reports whether a
  row matched; this avoids a separate ownership check and a check-then-delete
  race.
- The route treats the win id as an opaque string. Any value that does not match
  an owned row follows the same 404 path.
- Deletion removes only the database row. Removing a resource referenced by
  `photoUrl` is not part of this endpoint because the current Win model does not
  define attachment ownership or cleanup behavior.
- There is no Win history model, so this operation does not create a history
  event or require a schema migration.

## Confirm dialog

`apps/web/components/DeleteWinDialog.tsx` is the confirmation step before a win is deleted. It uses the native `<dialog>` element opened with `showModal()` (APG Dialog (Modal) pattern). Each timeline card renders its own instance (see [timeline](timeline.md)), so the dialog's heading and description IDs come from `useId()` and stay unique on the page. Escape is ignored while a delete is in flight. A standalone demo lives at `/sandbox/delete-confirm`.

| Key / action | Result |
|---|---|
| Enter on "Delete" | Dialog opens, focus moves to "Cancel" |
| Tab / Shift+Tab | Focus cycles inside the dialog only |
| Escape or "Cancel" | Dialog closes, focus returns to the "Delete" trigger |
| Confirm | Both buttons disable and show "Deleting…"; on success the dialog closes |
| Confirm fails | Dialog stays open with an error (`role="alert"`) and the buttons re-enable |

The dialog is named by its heading (`aria-labelledby`) and described by its message (`aria-describedby`). The trigger carries visually hidden text so its accessible name says which win it deletes.

Verify: open `/sandbox/delete-confirm` and walk the table above using only the keyboard, then repeat the open and Escape rows with a screen reader.

## Out of scope

Undo or recovery, bulk deletion, deleting photo storage, editing wins, and user
account deletion are separate behaviors and are not specified here.
