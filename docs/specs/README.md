---
type: infrastructure
---
# Specs — per-subsystem specifications

These documents describe how each subsystem behaves: its flow, boundaries,
error states, and testing strategy. They evolve with the code and reference
the ADRs that shaped them.

Specs use a `type:` frontmatter tag: `infrastructure` (cross-cutting,
on every branch) or `feature` (application behavior, under `docs/specs/<domain>/`).

**New feature specs start from [`_template-feature.md`](_template-feature.md)**
(every section required); **new infrastructure specs start from
[`_template-infrastructure.md`](_template-infrastructure.md)** (fixed opening
and closing — Purpose, then Verify + Key ADRs — with a free-form middle that
fits the content). A spec is born in the working session that builds
the behavior: drafted from its issue, reviewed and corrected, landed in the
same PR as the code. From then on it is evergreen — the PR that changes the
behavior updates the spec. Linkage is one-way: issues cite specs; specs never
store issue state. See [CONTRIBUTING](../../CONTRIBUTING.md) for the full arc.

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [monorepo](monorepo.md) | infrastructure | Apps vs packages layout, dependency rules, `@project` scope placeholder | 0001, 0009 |
| [seams](seams.md) | infrastructure | The unifying seam pattern: local stand-in by default, real cloud via env var | 0005, 0008, 0003 |
| [storage](storage.md) | infrastructure | Local-vs-real Azure pattern across blob and queue | 0006, 0008, 0005 |
| [web](web.md) | infrastructure | Health endpoint, async-honesty UI standard, server entry ritual + error shape (404-not-403) | 0003, 0009 |
| [auth](auth.md) | infrastructure | Verified database-session identity for password and GitHub login | 0012, 0003 |
| [deploy](deploy.md) | infrastructure | Container build + Azure topology, config via env only, kill-switches | 0008 |
| [observability](observability.md) | infrastructure | Structured logs, request IDs, what gets measured | — |

### Items domain (`items/`)

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [list](items/list.md) | feature | List my items, scoped by user, excludes soft-deleted | 0009, 0003 |
| [create](items/create.md) | feature | Create an item with Zod validation + CREATED event | 0009 |
| [detail](items/detail.md) | feature | View item detail, ownership, lightbox | 0009 |
| [attachment](items/attachment.md) | feature | Upload/download image, blob storage, MIME validation | 0006, 0008 |
| [thumbnail](items/thumbnail.md) | feature | Worker thumbnail generation with sharp, queue pipeline | 0006, 0007, 0008 |
| [live-progress](items/live-progress.md) | feature | SSE live progress for thumbnail pipeline, pg_notify fan-out | 0007, 0005 |

### Authentication (`authentication/`)

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [sign-in](authentication/sign-in.md) | feature | Password registration/login, GitHub, private access, sessions, and logout | 0012 |

### Wins domain (`wins/`)

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [list](wins/list.md) | feature | List the current user's wins, optionally filtered by category | 0009, 0003 |
| [create](wins/create.md) | feature | Create a win with an optional photo and retry a failed upload | 0009, 0003, 0006, 0008 |
| [timeline](wins/timeline.md) | feature | The `/timeline` screen: vine timeline with log, filter, delete, and loading/empty/error states | 0009 |
| [delete](wins/delete.md) | feature | Permanently delete one of the current user's wins | 0009, 0003 |
| [collaboration](wins/collaboration.md) | feature | Tag friends on a win; accepted wins show on both timelines and count as collaborative | 0009 |

### Map (`map/`)

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [map](map/map.md) | feature | Map of the user's wins, one category-colored dot per located win, with legend and list alternative | 0009 |

### Profile domain (`profile/`)

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [profile](profile/profile.md) | feature | Account details, profile picture, and wins recap | 0006, 0009 |

### Friends (`friends/`)

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [friends](friends/friends.md) | feature | Add friends by email with mutual acceptance; Requests inbox and sidebar badge | 0009 |

### Navigation (`navigation/`)

| Doc | Type | What it covers | Key ADRs |
|---|---|---|---|
| [sidebar](navigation/sidebar.md) | feature | Sidebar linking timeline, map, and profile; current-page marking | — |

Feature specs live under `docs/specs/<domain>/`, grouped by the domain they
describe. In this template repo the `items/` domain is a worked demonstration;
an application built from this template keeps its own domains on `main`.
