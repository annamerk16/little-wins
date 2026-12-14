---
type: feature
---
# A win can be shared with friends who accept a collaboration invite

## Why
Some wins belong to more than one person: finishing a group project or
running a race together. Tagging a friend lets both people keep the win,
and the profile shows how many wins were shared.

## Where it lives
- `apps/web/components/LogWinDialog.tsx` — optional "Tag friends" picker.
- `apps/web/components/Timeline.tsx` — "with Name" line on shared wins.
- `apps/web/components/FriendsScreen.tsx` — invites in the Requests inbox
  ([friends](../friends/friends.md)).
- `apps/web/components/ProfileScreen.tsx` — Individual and Collaborative
  stats ([profile](../profile/profile.md)).
- `apps/web/app/api/wins/` — create accepts tags; list, map, and photo
  include accepted collaborations.
- `apps/web/app/api/collaborations/` — list and respond to invites.
- `packages/domain/` — validation and queries.
- `packages/db/prisma/` — `WinCollaborator` model and its migration.

## Behavior
- **Tagging.** When logging a win, the user can tag up to 5 of their
  friends. Tags are optional. Tagging someone who isn't a friend returns 400
  ("You can only tag friends"). The win and its invites are written in one
  transaction.
- **Invites.** Each tagged friend gets a collaboration invite in their
  Requests inbox showing who posted it, the category, the reflection, and the
  date, with Accept and Decline. Invites count toward the sidebar badge.
- **Accept.** The win appears on the collaborator's timeline and map too,
  with its photo and location. On both people's timelines the card says
  "with Name" for each accepted collaborator (the poster sees collaborators;
  a collaborator sees the poster and any other accepted collaborators).
- **Decline.** The win stays only on the poster's timeline. The poster is not
  notified; the decliner is simply never listed on the win.
- **Pending.** Until a tagged friend responds, the win shows only on the
  poster's timeline, with no "with" line for that friend.
- **Ownership.** Only the poster can delete the win. Deleting it removes it
  from every collaborator's timeline and cancels pending invites. A
  collaborator can't edit or delete it.
- **Profile stats.** Each user's profile shows:
  - **Total wins:** wins they posted plus wins they accepted.
  - **Collaborative:** wins they posted with at least one accepted
    collaborator, plus wins they accepted.
  - **Individual:** wins they posted with no accepted collaborator. A win
    whose invites are all declined or still pending counts here.
  - Category breakdown and "this month" use Total wins.
- **Access.** Responding to an invite addressed to someone else, or to a win
  that doesn't exist, returns 404. A collaborator can read an accepted win and
  its photo; anyone else gets 404, as today. Invites cancelled by deletion or
  unfriending disappear from the inbox.

## Examples
| State / input | Behavior |
|---|---|
| Ana logs a Fitness win tagging Ben | Win on Ana's timeline; Ben's inbox shows the invite; Ben's badge +1 |
| Ben accepts | Win on both timelines, Ana's card says "with Ben", Ben's says "with Ana"; both have Collaborative +1 |
| Ben declines | Win only on Ana's timeline; it counts as Individual for Ana; Ben's stats unchanged |
| Ana tags Ben and Cara; Ben accepts, Cara declines | Ana's card says "with Ben"; Collaborative for Ana and Ben |
| Ana tags Dan, who isn't her friend | 400, "You can only tag friends"; no win created |
| Ana tags 6 friends | 400, "Tag up to 5 friends" |
| Ana deletes the shared win | Gone from Ana's and Ben's timelines; stats drop for both |
| Ben tries to delete Ana's win | 404 |
| Cara accepts Ben's invite by id | 404 |

## Verify
- `pnpm test`, `pnpm typecheck`, and `pnpm build` pass. Integration tests
  cover each example, the one-transaction write, and that a collaborator can
  read the photo of an accepted win but not a pending or declined one.
- With two friend accounts in two browsers: tag, accept on one win and
  decline on another; check both timelines, maps, profile stats, and the
  badge.

## Constraints & decisions
- Tagging requires friendship ([friends](../friends/friends.md)), so
  strangers can't put wins on someone's timeline.
- A declined invite is final; re-inviting is out of scope.
- Accepting shares the win's location with the collaborator; the invite
  doesn't reveal it until then.
- Collaborative counts are per person: a win shared by two people counts once
  on each profile.

## Out of scope
- Adding or removing tags after the win is posted.
- A collaborator leaving a shared win.
- Telling the poster who declined.
- Comments or reactions on shared wins.
