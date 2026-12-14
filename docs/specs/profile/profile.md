---
type: feature
---
# The profile shows account details and a wins recap

## Why

People can personalize their profile and see how their wins add up over time.

## Where it lives

- `apps/web/app/(private)/(app)/profile/page.tsx` renders the Profile screen in the main app shell.
- `apps/web/app/api/profile/` handles profile requests and serves the signed-in user's picture.
- `packages/domain/` validates profile input and reads or updates the signed-in user's data.
- `packages/db/prisma/` stores the profile picture's blob key. `packages/services/` stores the image bytes through the existing blob adapter.

## Behavior

- **Profile.** The existing sidebar links to `/profile`. The page uses the app's typography, green palette, and rounded surfaces. Account details puts the picture controls above the name and email fields, which sit side by side. Save name sits directly below the name field. Wins recap puts the two headline totals above the category breakdown.
- **Name and email.** The name is editable and saves explicitly. Leading and trailing whitespace is trimmed, and the saved name must contain 1–50 characters. An invalid or failed save keeps the typed value and displays an error. The account email is visible and read-only. A legacy account with no name displays “Little Wins user” until it saves a name.
- **Profile picture.** A circular avatar displays the current picture. With no picture, it displays the first character of the displayed name in uppercase. Users can upload a picture, replace it, or remove it and return to the initial. The server accepts JPEG and PNG that it can decode, with matching file signatures, up to 5 MiB and 64 megapixels. Invalid files and failed updates leave the current picture intact and display an error. A failed picture load displays the initial and offers a retry.
- **Wins recap.** The page shows Total wins and Wins this month, and below them Individual and Collaborative counts ([collaboration](../wins/collaboration.md)). Total wins includes wins the user accepted a collaboration on. The monthly count uses each win's creation timestamp and the current calendar month in the browser's time zone, with UTC as the fallback. An interactive donut chart shows the all-time category breakdown. Its legend always lists Fitness, Academic, Career, and Personal with each category's count and share. Hovering over a slice or legend entry previews its share in the chart center. Clicking or tapping either one selects it, and selecting it again clears the selection. The legend also works with the keyboard, including for categories with zero wins. Percentages are rounded to the nearest whole percentage point. With no wins, the chart displays an empty ring, both totals and all four category counts and percentages are zero, and a link leads to Timeline to log a win.
- **Loading and failures.** Account details and Wins recap have skeletons and retryable errors. Save, upload, and remove controls expose pending and result states, and feedback is announced to assistive technology. The controls are operable by keyboard and have visible focus indicators.
- **Access.** Signed-out page requests redirect to sign-in. Profile API requests use the verified session, return a structured 401 when unauthenticated, and validate the origin of mutations. The API accepts no target user ID. Reads and writes affect only the signed-in user. A request for an absent picture returns 404. API errors follow the shared web contract. See [auth](../auth.md) and [web](../web.md).

## Examples

| State or input | Behavior |
|---|---|
| Save `  Maya  ` | The saved name is `Maya`, and the avatar shows `M` when no picture is set. |
| Save a one-character or 50-character name after trimming | The name saves. |
| Save whitespace only or 51 characters after trimming | The field shows a validation error and the saved name stays unchanged. |
| Upload a JPEG, replace it with a PNG, then remove it | The avatar displays each saved picture in turn and returns to the name initial after removal. |
| Upload a WebP or a file with mismatched image type and signature | The upload fails and the existing avatar stays in place. |
| Four wins overall, with three Fitness and one Personal, and two wins created this month | Total wins is 4 and Wins this month is 2. Fitness shows 3 and 75%, Academic and Career show 0 and 0%, and Personal shows 1 and 25%. |
| A win is created at 00:30 UTC on the first day of the month while the browser is still on the last day of the previous month | The win counts toward the month in the browser's time zone. |
| The signed-in user has no wins and another user has wins | Both totals and all four category rows show zero. |

## Verify

- Run `pnpm test`, `pnpm typecheck`, and `pnpm build`. Automated checks cover name boundaries, authenticated ownership, upload validation, and the recap's category totals and month boundaries.
- With the local app running, open `/profile` as a signed-in user. Using the keyboard, save a new name, check the read-only email, upload a JPEG, replace it with a PNG, and remove it. Reload after each successful change to check persistence. Try an unsupported file and confirm that the current picture stays in place and the error is accessible.
- Log wins in two categories, return to Profile, and check the totals, slice proportions, percentages, and zero categories. Hover over a slice, select it, and move the pointer away to check that the selection remains. Leave the pointer over a slice while using Tab and Enter to select a zero-win category. The center shows that category and 0%. Press Enter again and confirm the center returns to “All categories.” Repeat with a fresh account and confirm the empty ring. Check the page at a narrow viewport and open it signed out to verify the redirect.

## Constraints & decisions

- The name uses the existing user record. The app stores its own picture key separately from the auth provider's image field so profile updates do not depend on provider data. The web app uses the workspace’s existing Sharp version to check that an uploaded image decodes before replacing the saved picture. The pixel limit bounds decoding work.
- Images use private Azure Blob Storage or Azurite and are served through the authenticated profile endpoint. A replacement becomes visible after the upload and pointer update succeed. Removal clears the pointer and ends access through the app. Superseded and detached blobs follow the existing storage retention behavior. See [storage](../storage.md) and [ADR-0006](../../adr/0006-blob-storage.md).
- Each category percentage is rounded independently, so displayed percentages can sum to 99% or 101%. The four category labels come from the wins category set. See [category filter](../wins/category-filter.md).
- The donut and legend use the shared category colors in `apps/web/components/category-colors.ts`, so each category has the same color here as on the [map](../map/map.md).

## Out of scope

Email and password changes, account linking, public profiles, picture cropping, and recap date filters.
