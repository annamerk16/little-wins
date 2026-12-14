---
type: feature
---
# The timeline screen shows, logs, filters, and deletes the user's wins along a vine

## Why
Users scroll back through their wins, newest first, to see progress over
time, and do everything about a win from that one screen: log a new one,
narrow to a category, or delete one. The screen never pretends: while data is
loading it says so, when there is nothing it offers a next step, and when the
server fails it says so and lets the user try again.

## Where it lives
- `apps/web/components/WinsScreen.tsx` — the `/timeline` screen: heading,
  [Log a Win dialog](create.md#log-a-win-dialog),
  [category filter](category-filter.md), and the timeline, wired together.
- `apps/web/components/Timeline.tsx` — client component; the vine list, its
  async states, and per-card [delete](delete.md).
- `apps/web/components/timeline-state.ts` — pure state transitions for the
  fetch lifecycle and removal (no React).
- `tests/unit/timeline-state.test.ts` — transition tests.
- `apps/web/app/(private)/(app)/timeline/page.tsx` — the protected `/timeline`
  route, reached from the [sidebar](../navigation/sidebar.md) and from `/`.
- `apps/web/app/(private)/sandbox/timeline/page.tsx` — sandbox route that
  mounts the bare component.
- Existing `GET /api/wins` ([list.md](list.md)) and `DELETE /api/wins/:id`
  ([delete.md](delete.md)).

## Behavior
- On mount the timeline requests `GET /api/wins`, adding
  `?category=CATEGORY` when a category is selected.
- **Loading:** a skeleton of three placeholder cards renders in place of the
  list, and the region has `aria-busy="true"` with a status message
  "Loading wins…". No full-page spinner.
- **Success:** wins render in the order the API returns (newest first) as an
  ordered list along a vertical vine. Each entry has a node on the vine, a
  short branch to its card, and a card with the category (icon and label), the
  photo when `photoUrl` is set (empty `alt`; the reflection carries the
  meaning), the reflection, a "with Name" line on
  [shared wins](collaboration.md), the created date in the viewer's locale,
  and a Delete button on wins the user posted (a friend's shared win has
  none).
  - From 1024px wide, cards alternate left and right of a central vine that
    sways toward each card, with the date as a pill on the opposite side.
    Below 1024px the vine runs down the left and every card sits to its right,
    with the date inside the card.
  - The vine shades from light sage at the newest win to deep green at the
    oldest. Vine, leaves, nodes, and date pills are decorative and hidden from
    assistive technology; the card's `<time>` is the accessible date.
- **Empty:** when the API returns no wins, the region shows "No wins yet"
  ("No wins in this category yet" when filtered) and a primary "Log your
  first win" button that opens the Log a Win dialog. The bare sandbox
  timeline, which has no dialog, links to `/timeline` instead.
- **Error:** when the request fails (network error or any non-2xx), the
  region shows an error card with role `alert`, the message "Couldn't load
  your wins.", and a Retry button. The raw error is never shown. Retry
  refetches.
- **Double-click safety:** at most one request is in flight. Clicking Retry
  replaces the error card with the skeleton, and any retry while a request is
  pending is ignored, so rapid clicks produce exactly one request.
- **Changing the query:** selecting a category, or logging a win, cancels any
  in-flight request and starts a new one. A response from a superseded or
  unmounted request never changes the screen.
- **Logging:** the screen's "Log a win" button and the empty state open the
  same dialog. When the dialog closes after a win was saved (with or without
  its photo), the timeline refetches with the current category kept.
- **Deleting:** each card's Delete opens the confirmation dialog. On a 204 —
  or a 404, meaning the win is already gone — the card is removed, "Win
  deleted." is announced, and focus moves to the timeline region. Any other
  failure keeps the card and shows the dialog's error so the user can retry.

## Examples
| State / input | Behavior |
|---|---|
| Response delayed 3 s | Skeleton and "Loading wins…" for 3 s, then the vine |
| API returns 2 wins, window 1280px | Two entries; newest card left, older card right; date pills opposite |
| Same, window 375px | Vine on the left, both cards on the right, dates inside cards |
| API returns `{ wins: [] }` | "No wins yet" with "Log your first win", which opens the dialog |
| Category Career selected, none match | "No wins in this category yet" |
| Category changed while a request is pending | Only the newest category's results appear |
| Win saved in the dialog, dialog closes | List refetches; new win appears at the top |
| Delete confirmed, server returns 204 | Card removed; "Win deleted." announced |
| Delete confirmed, server returns 500 | Card stays; dialog shows "Couldn't delete this win. Try again." |
| API returns 500 `INTERNAL_ERROR` | Error card with Retry; no code or stack shown |
| Retry clicked 5 times quickly after an error | Exactly one new request; skeleton until it settles |

## Verify
- `pnpm test`, `pnpm test:integration`, `pnpm typecheck`, and `pnpm build`
  pass; unit tests cover every transition in `timeline-state.ts`, including
  ignored duplicate retries, superseded and stale responses, and removal.
- With the local app running, sign in, open `/timeline`, and run:
  1. **Slow network:** DevTools → Network → "Slow 3G", reload: the skeleton
     is visible before the vine.
  2. **Server down:** stop the dev database and reload: the error card
     appears; restart it and click Retry: the entries return.
  3. **Double-click:** with the database stopped, double-click Retry and
     check the Network panel: one request per settled retry.
  4. **Log, filter, delete:** log a win (with and without a photo) and see it
     appear at the top; pick a category and see only its wins; delete one and
     hear "Win deleted.".
  5. **Layouts:** check the vine at 1280px (alternating) and 375px (single
     side) with no horizontal scrolling.
- Keyboard-only: Tab reaches Log a win, the filter, each card's Delete, Retry,
  and the empty-state button; Enter activates them.

## Constraints & decisions
- Client-side fetch against the existing API instead of a Server Component,
  so the async states and the proofs can be observed in the browser. No API
  or schema changes.
- Duplicate-request protection lives in the state machine, read through a
  ref, so it holds even if the button is clicked again before React
  re-renders. A changed query (category, refresh) is the only thing allowed to
  replace an in-flight request.
- Delete is confirmed, not optimistic: the card is removed only after the
  server confirms, so a failed delete never makes a win flicker away and back.
- The vine is drawn as one inline SVG segment per entry, stretched to the
  entry's height with a non-scaling stroke, so entries of any height join into
  one continuous vine without measuring the DOM. No new dependencies.
- The alternating layout starts at 1024px because the sidebar takes ~13rem;
  below that, two card columns would be too narrow to read.
- No pagination: the API returns all of the user's wins (see
  [list.md](list.md)).

## Out of scope
- Editing a win.
- Infinite scroll or pagination.
- [Map](../map/map.md) has its own spec.
- [Profile](../profile/profile.md) has its own spec.
