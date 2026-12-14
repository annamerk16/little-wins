---
type: feature
---
# A sidebar links the app's main screens and marks the current one

## Why
Users move between their timeline, the map of where their wins happened,
their profile, and their friends without typing URLs, and can always tell
which screen they are on.

## Where it lives
- `apps/web/components/Sidebar.tsx` — client component; the navigation
  links, current-page marking, and the sign-out button.
- `apps/web/app/(private)/sandbox/layout.tsx` — gives the sidebar-less
  sandbox pages their own sign-out button.
- `apps/web/app/(private)/(app)/layout.tsx` — route-group layout that renders the
  sidebar beside the page content. The group adds no URL segment.
- `apps/web/app/(private)/(app)/timeline/page.tsx` — mounts the existing
  [timeline](../wins/timeline.md) component.
- `apps/web/app/(private)/(app)/map/page.tsx` — mounts the
  [map](../map/map.md) screen.
- `apps/web/app/(private)/(app)/profile/page.tsx` — mounts the
  [profile](../profile/profile.md) screen.

## Behavior
- `/timeline`, `/map`, `/profile`, and `/friends` require a verified session.
  Signed-out visitors are redirected to `/login` by the parent private layout
  before the screen is shown.
  These four routes are allowed local login return paths; see
  [authentication](../authentication/sign-in.md).
- The sidebar is a navigation landmark (`<nav aria-label="Main">`) with four
  links, in this order: Timeline (`/timeline`), Map (`/map`), Profile
  (`/profile`), Friends (`/friends`). Friends shows a badge with the number
  of pending requests and invites ([friends](../friends/friends.md)).
- Sign out is the last item in the sidebar, after the links and outside the
  navigation landmark (it is an action, not a destination). On wide screens
  a divider separates it from the links; on narrow screens it sits at the
  end of the horizontal bar.
- The link for the current route carries `aria-current="page"` and a
  distinct visual style; no other link does.
- Links are ordinary anchors (Next.js `Link`): they work with Tab and Enter,
  middle-click, and open-in-new-tab, and show a visible focus outline.
- At widths of 640px and up, the sidebar is a fixed-width column on the
  left of the content. Below 640px, the same links render as a horizontal
  bar above the content; nothing is hidden behind a menu button.
- The sidebar appears only on routes inside the `(app)` group. The homepage
  (`/`) redirects to `/timeline`, the app's home screen; `/sandbox/*` routes
  have no sidebar.
- An unknown route (e.g. `/settings`) shows the default 404 page without a
  sidebar.

## Examples
| State / input | Behavior |
|---|---|
| Signed-out visit to any of the four routes | Redirect to `/login`; private screen is not shown |
| Signed-in visit to `/timeline` | Sidebar and sign-out shown; Timeline marked current; wins load |
| Signed-in visit to `/map` | Sidebar and sign-out shown; Map marked current; map of wins loads |
| Click Profile from `/timeline` | Navigates to `/profile`; Profile becomes current |
| Keyboard: Tab through the sidebar | The four links, then Sign out, each with a visible outline |
| Window 375px wide | Links shown in a horizontal bar above the content |
| Signed-in visit to `/` | Redirect to `/timeline` |
| Visit `/settings` | 404, no sidebar |

## Verify
- `pnpm test`, `pnpm typecheck`, and `pnpm build` pass; the build output
  lists `/timeline`, `/map`, `/profile`, and `/friends`.
- Verify all four routes redirect to `/login` without a session or after
  logout. Sign in with each as `returnTo` and confirm the selected screen.
- With the local app running and a valid session, visit each route and check exactly
  one link is marked current.
- Keyboard-only pass: Tab through the sidebar, press Enter on each link;
  Sign out comes last and signs out.
- Narrow the window below 640px: the links move to a top bar and stay
  usable.
- Screen reader: the sidebar is announced as "Main, navigation" and the
  current link as "current page".

## Constraints & decisions
- The sidebar lives in a route-group layout, not the root layout, so the
  homepage and sandbox pages keep their current look and the shared root
  layout is not edited. The root body is a narrow centered column, so the
  group layout widens itself past it (up to 64rem, never wider than the
  viewport) instead of changing the root.
- Styling follows the log-a-win dialog's design values (off-white surface,
  dark green active state) until the team settles on shared theme tokens.
- No new dependencies; icons, if any, are inline SVG.

## Out of scope
- The screens themselves — see [timeline](../wins/timeline.md),
  [map](../map/map.md), and [profile](../profile/profile.md).
- Sign-out mechanics and account switching — owned by
  [authentication](../authentication/sign-in.md); the sidebar only places
  the sign-out button.
