---
type: feature
---
# The map shows where the user's wins happened, one colored dot per win

## Why
Seeing wins spread across real places — campus, the gym, home, a trip —
makes progress feel tangible in a way a list cannot. Colors by category show
at a glance which parts of life the wins came from, and where.

## Where it lives
- `apps/web/app/(private)/(app)/map/page.tsx` — the protected `/map` route,
  reached from the [sidebar](../navigation/sidebar.md).
- `apps/web/components/WinsMap.tsx` — client component: legend, map,
  count note, list alternative, and the async states.
- `apps/web/components/LeafletMap.tsx` — browser-only Leaflet map: tiles,
  dots, popups, and fitting the view.
- `apps/web/components/map-data.ts` — pure shaping: which wins are plotted,
  the no-location count, legend counts, and same-spot grouping.
- `apps/web/components/category-colors.ts` — the one category → color
  mapping, also used by the [profile](../profile/profile.md) recap chart.
- `tests/unit/map-data.test.ts` — shaping and color tests.
- Existing `GET /api/wins` ([list.md](../wins/list.md)); no new API.

## Behavior
- The page loads the user's wins from `GET /api/wins` and plots every win
  that has a location as a dot at its latitude and longitude. Wins without a
  location are not plotted (location is optional; see
  [create](../wins/create.md)).
- **Dots:** 16px circles colored by category, with a 2px white ring and a
  soft shadow so they stand out on any map background: Fitness yellow
  `#f2a600`, Academic pink `#ee7fac`, Career green `#008a17`, Personal violet
  `#6a4ce2`.
- **Same spot:** wins within about a metre of each other share one dot, so
  none hides under another. The dot shows how many wins it holds, is split
  into equal slices by their categories when they differ, and its popup lists
  every win there.
- **Legend:** the four categories with their color and how many plotted wins
  each has.
- **Popup:** clicking a dot, or focusing it with Tab and pressing Enter,
  shows each win's category, reflection, and date. A dot's accessible name is
  "Category: reflection", or "N wins at this spot".
- The page does not zoom on scroll-wheel (so scrolling the page never gets
  trapped by the map); zoom uses the +/− buttons, double-click, or pinch.
- **View:** the map fits all dots on load. With one dot it centers on it at a
  city-level zoom. With no plotted wins it shows a world view with the
  message "No wins with a location yet" and a link to `/timeline` to log one.
- **Count note:** when some wins have no location, a line under the map says
  so, e.g. "3 of your 10 wins have no location and aren't shown."
- **List alternative:** below the map, a list of the plotted wins (category,
  reflection, date) gives the same information without the map, for
  keyboard and screen-reader users.
- **Async honesty** ([web.md](../web.md)): skeleton while loading, an error
  card with Retry on failure.

## Examples
| State / input | Behavior |
|---|---|
| 5 wins, all with location, two categories | 5 dots in two colors; legend counts match; map fits all 5 |
| 2 wins at the same spot, Fitness and Personal | One dot split yellow/violet with a "2" badge; popup lists both |
| 10 wins, 3 without location | 7 dots; "3 of your 10 wins have no location and aren't shown." |
| 1 win with location | Map centered on that dot at city zoom |
| No wins with location | World view; "No wins with a location yet" with a link to log one |
| Click a Career dot | Popup: "Career", the reflection, the date |
| API returns 500 | Error card with Retry; no map tiles requested |
| Signed out | Redirect to `/login?returnTo=/map` |

## Verify
- `pnpm test`, `pnpm typecheck`, and `pnpm build` pass; unit tests cover
  which wins are plotted, the "no location" count, and the category → color
  mapping (every category has a color).
- Signed in with wins in several places and categories: dots appear in the
  right places and colors, the legend counts match, popups open by click and
  by keyboard, and the list alternative matches the dots.
- Check at 375px wide: the map fills the width and the legend wraps.

## Constraints & decisions
- **Map rendering:** Leaflet 1.9 with OpenStreetMap raster tiles — small,
  widely used, no account or API key.
  - Dependencies `leaflet` and `react-leaflet` (and `@types/leaflet`).
  - Map tiles load from OpenStreetMap's servers, which then see roughly which
    area is being viewed (not the wins themselves). OSM's tile policy requires
    attribution and suits light use; production traffic would move to a tile
    provider, which is a deploy-time change.
  - Considered: MapLibre GL with a free vector-tile host (styleable to the
    app's palette, but ~5× the JavaScript and needs WebGL), and a plain SVG
    world outline (no third party, but not zoomable to street level). The
    dots, legend, and list don't depend on the map library, so swapping it
    later touches only `LeafletMap.tsx`.
- The map renders only on the client (Leaflet needs the browser).
- Colors are the four-color subset of the validated categorical palette
  that best separates every pair on the light map (worst color-blind ΔE 15.6,
  worst normal-vision ΔE 20.5; targets 8 and 15). Yellow and pink are below
  3:1 against the map, so color is never the only cue: the legend, popups,
  dot names, and list all name the category.
- Leaflet loads only on `/map` (dynamic import, client-only), so other pages
  don't carry its weight.

## Out of scope
- Clustering many nearby dots, heatmaps, or routes.
- Filtering the map by category or date (can reuse the
  [category filter](../wins/category-filter.md) later).
- Editing a win's location, or reverse-geocoding coordinates to place names.
