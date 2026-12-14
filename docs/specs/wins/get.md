---
type: feature
---
# Get a win by id

## Why

Let users open a single win's detail — the map pin or list item they tapped —
without refetching or filtering the full list.

## Where it lives

- `apps/web/app/api/wins/[id]/route.ts` — HTTP handler.
- `packages/domain/src/index.ts` — user-scoped query (`getWin`).

## Behavior

`GET /api/wins/:id` returns `{ win }` for a win the current user posted or
accepted a [collaboration](collaboration.md) on. A win that doesn't exist, or
that they can't see, returns 404 — the two
cases are indistinguishable to the caller (see [web.md](../web.md)).
Errors use `{ error: { code, message } }`.

## Examples

| Request or condition | Result |
|---|---|
| id belongs to the current user | 200, `{ win }` |
| id doesn't exist | 404, `NOT_FOUND` |
| id belongs to another user | 404, `NOT_FOUND` |
| No resolved user ID | 401, `UNAUTHENTICATED` |
| Auth storage/configuration unavailable | 503, `AUTH_UNAVAILABLE` |
| Win query/database failure | 500, `INTERNAL_ERROR`; details logged on the server |

## Verify

Run `pnpm test`, `pnpm test:integration`, `pnpm typecheck`, and `pnpm build`.
Check the cases above against the handler, including that another user's win
404s rather than 403s.

## Constraints & decisions

The [auth subsystem](../auth.md) derives identity only from a verified
database session. Foreign and absent ids are deliberately indistinguishable, per
[web.md](../web.md).

## Out of scope

Reading the image bytes belongs to the [win photo endpoint](create.md#photo-endpoints).
