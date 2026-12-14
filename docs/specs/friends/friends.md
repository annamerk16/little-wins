---
type: feature
---
# Users add friends by email, and both sides must accept

## Why
Wins are often shared: a study group, a gym partner, a team project.
Friends are the people a user can tag on a win, so friendship needs both
people's consent before either can tag the other.

## Where it lives
- `apps/web/app/(private)/(app)/friends/page.tsx` — the protected `/friends`
  route, linked from the [sidebar](../navigation/sidebar.md).
- `apps/web/components/FriendsScreen.tsx` — add-by-email form, friend
  list, and the Requests inbox (friend requests and
  [collaboration invites](../wins/collaboration.md)).
- `apps/web/app/api/friends/` — friend list, requests, respond, and remove.
- `apps/web/app/api/inbox/count/route.ts` — pending-item count for the
  sidebar badge.
- `packages/domain/src/friends.ts` — validation and user-scoped queries.
- `packages/db/prisma/` — `FriendRequest` model and its migration.

## Behavior
- **Add by email.** A signed-in user enters an email and sends a friend
  request. The response is the same whether or not that email belongs to a
  Little Wins account: "If that email has a Little Wins account, they'll get
  your request." No request is stored for an email with no account, and the
  sender never learns which case happened.
- **Requests.** The recipient sees the request in their Requests inbox on
  `/friends`, showing the sender's name and email, with Accept and Decline.
  Accepting makes both users friends. Declining removes the request; the
  sender is not told and still sees nothing in their friend list.
- **Duplicates.** Sending to yourself is rejected ("You can't add yourself").
  Sending to someone who is already a friend, or who already has a pending
  request from you, changes nothing and returns the same neutral message. If
  that person has already sent *you* a pending request, sending one back
  accepts theirs.
- **Friend list.** `/friends` lists the user's friends (name, email, and
  name initial), alphabetically by name. Each has Remove, which asks for
  confirmation. Removing ends the friendship for both users and cancels any
  pending collaboration invites between them; wins they already collaborated
  on stay collaborative.
- **Sidebar badge.** The sidebar's Friends link shows the number of pending
  items in the user's inbox (friend requests plus collaboration invites),
  refreshed on each page navigation. Its accessible name includes the count,
  e.g. "Friends, 2 pending".
- **Access.** Every route requires a verified session; signed-out API calls
  get 401. Mutations check the request origin. A request id that isn't
  addressed to the current user returns 404. Errors use the shared
  `{ error: { code, message } }` shape ([web.md](../web.md)).
- **Async honesty.** The friend list and inbox each have a skeleton, an
  empty state, and an error card with Retry.

## Examples
| State / input | Behavior |
|---|---|
| Ana adds `ben@example.com`, who has an account | Neutral message; Ben's inbox shows Ana's request; badge shows 1 |
| Ana adds `nobody@example.com` | Same neutral message; nothing stored |
| Ana adds her own email | 400, "You can't add yourself" |
| Ben accepts | Ana and Ben appear in each other's friend lists |
| Ben declines | Request disappears; Ana's list unchanged; Ana not told |
| Ana adds Ben again while her request is pending | Same neutral message; still one request |
| Ben adds Ana while Ana's request to Ben is pending | They become friends |
| Cara tries to accept Ana's request to Ben (by id) | 404 |
| Ana removes Ben while she has a pending invite to him on a win | Friendship ends for both; the invite is cancelled |
| Signed out | `/friends` redirects to `/login?returnTo=/friends`; APIs return 401 |

## Verify
- `pnpm test`, `pnpm typecheck`, and `pnpm build` pass. Integration tests
  cover the examples above, including the identical response for
  existing and non-existing emails and the 404 for someone else's request.
- With two accounts in two browsers (one private window): send, accept,
  decline, and remove; check the badge count after each step.
- Keyboard-only pass over the form, inbox buttons, and Remove confirmation.

## Constraints & decisions
- Requests need acceptance so nobody can be tagged by a stranger.
- The neutral add-by-email response keeps the form from revealing which
  emails have accounts.
- No invitation emails are sent; the app has no email delivery. A person
  without an account has to sign up and be added again.
- The badge updates on navigation, not live. Live push
  ([ADR-0007](../../adr/0007-pg-notify-sse.md)) can come later if needed.

## Out of scope
- Searching for users by name, friend suggestions, or blocking.
- Showing friends' profile pictures.
- Email or push notifications.
- Collaboration on wins — see [collaboration](../wins/collaboration.md).
