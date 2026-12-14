// Pure fetch-lifecycle transitions for the timeline (docs/specs/wins/timeline.md).
// Every transition returns the same object when it is ignored, so callers can
// tell "nothing happened" by identity — that is how duplicate retries and
// stale responses are dropped.

export type TimelineWin = {
  id: string;
  reflection: string;
  category: string;
  photoUrl: string | null;
  createdAt: string;
  // Shared wins (docs/specs/wins/collaboration.md): false when a friend posted it.
  mine?: boolean;
  // Everyone else who shares the win, by display name.
  with?: string[];
};

export type TimelineState =
  | { status: "idle"; requestId: number }
  | { status: "loading"; requestId: number }
  | { status: "success"; requestId: number; wins: TimelineWin[] }
  | { status: "error"; requestId: number };

export const initialTimelineState: TimelineState = { status: "idle", requestId: 0 };

// Starts a request unless one is already in flight. `supersede` is for a
// changed query (category, refresh): it replaces the in-flight request, whose
// late response is then ignored. A repeated Retry never supersedes.
export function begin(state: TimelineState, supersede = false): TimelineState {
  if (state.status === "loading" && !supersede) return state;
  return { status: "loading", requestId: state.requestId + 1 };
}

export function succeed(
  state: TimelineState,
  requestId: number,
  wins: TimelineWin[],
): TimelineState {
  if (state.status !== "loading" || state.requestId !== requestId) return state;
  return { status: "success", requestId, wins };
}

export function fail(state: TimelineState, requestId: number): TimelineState {
  if (state.status !== "loading" || state.requestId !== requestId) return state;
  return { status: "error", requestId };
}

// Abandons the in-flight request (e.g. on unmount); its late response is ignored.
export function cancel(state: TimelineState): TimelineState {
  if (state.status !== "loading") return state;
  return { status: "idle", requestId: state.requestId + 1 };
}

// Drops a deleted win from a loaded list; any other state is left as is.
export function removeWin(state: TimelineState, id: string): TimelineState {
  if (state.status !== "success" || !state.wins.some((win) => win.id === id)) return state;
  return { ...state, wins: state.wins.filter((win) => win.id !== id) };
}
