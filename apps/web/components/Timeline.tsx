"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import DeleteWinDialog from "./DeleteWinDialog";
import {
  begin,
  cancel,
  fail,
  initialTimelineState,
  removeWin,
  succeed,
  type TimelineState,
  type TimelineWin,
} from "./timeline-state";

const CATEGORY_LABELS: Record<string, string> = {
  FITNESS: "Fitness",
  ACADEMIC: "Academic",
  CAREER: "Career",
  PERSONAL: "Personal",
};

// Vine colour runs from fresh sage (newest) to deep green (oldest).
const VINE_TOP = [0x8f, 0xb8, 0x84];
const VINE_BOTTOM = [0x2b, 0x4a, 0x27];

function vineColor(index: number, count: number) {
  const t = count > 1 ? index / (count - 1) : 0;
  const rgb = VINE_TOP.map((top, i) => Math.round(top + (VINE_BOTTOM[i] - top) * t));
  return `rgb(${rgb.join(",")})`;
}

const CARD =
  "rounded-[22px] bg-[#fdfdfb] p-6 text-[#1e2b1b] shadow-[0_10px_24px_-10px_rgba(30,43,27,0.25),0_0_0_1px_rgba(30,43,27,0.08)]";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27]";

type Props = {
  // Filters the list; "" means all categories.
  category?: string;
  // Changing this refetches the list (e.g. after a win is logged).
  refreshKey?: number;
  // Opens the Log a Win dialog from the empty state. Without it, the empty
  // state links to the timeline screen, where the dialog lives.
  onLogWin?: () => void;
};

export default function Timeline({ category = "", refreshKey = 0, onLogWin }: Props) {
  const [state, setState] = useState<TimelineState>(initialTimelineState);
  // Mirrors `state` synchronously so a second click before re-render is still ignored.
  const stateRef = useRef(state);
  const controllerRef = useRef<AbortController | null>(null);
  const categoryRef = useRef(category);
  categoryRef.current = category;
  const sectionRef = useRef<HTMLElement>(null);
  const [notice, setNotice] = useState("");

  const commit = useCallback((next: TimelineState) => {
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
  }, []);

  const load = useCallback(async (supersede = false) => {
    const started = begin(stateRef.current, supersede);
    if (started === stateRef.current) return;
    controllerRef.current?.abort();
    commit(started);

    const controller = new AbortController();
    controllerRef.current = controller;
    const url = categoryRef.current
      ? `/api/wins?category=${encodeURIComponent(categoryRef.current)}`
      : "/api/wins";

    try {
      const response = await fetch(url, { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`Request failed: ${response.status}`);
      const data: { wins?: unknown } = await response.json();
      if (!Array.isArray(data.wins)) throw new Error("Malformed response");
      commit(succeed(stateRef.current, started.requestId, data.wins as TimelineWin[]));
    } catch {
      commit(fail(stateRef.current, started.requestId));
    }
  }, [commit]);

  useEffect(() => {
    void load(true);
    return () => {
      controllerRef.current?.abort();
      commit(cancel(stateRef.current));
    };
  }, [load, commit, category, refreshKey]);

  async function deleteWin(id: string) {
    const response = await fetch(`/api/wins/${encodeURIComponent(id)}`, { method: "DELETE" });
    // 404: already gone (another tab, or never ours) — either way it is not on the list.
    if (response.status !== 204 && response.status !== 404) throw new Error("Delete failed");
    commit(removeWin(stateRef.current, id));
    setNotice("Win deleted.");
    sectionRef.current?.focus();
  }

  const loading = state.status === "idle" || state.status === "loading";

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-label="Your wins"
      aria-busy={loading}
      className="space-y-4 outline-none"
    >
      <p role="status" className="sr-only">
        {loading
          ? "Loading wins…"
          : state.status === "success"
            ? `${notice ? `${notice} ` : ""}${state.wins.length} ${state.wins.length === 1 ? "win" : "wins"} shown.`
            : ""}
      </p>

      {loading && (
        <ul aria-hidden="true" className="space-y-3">
          {[0, 1, 2].map((i) => (
            <li key={i} className={`animate-pulse space-y-3 ${CARD}`}>
              <div className="h-4 w-3/4 rounded-full bg-[#e9f0e2]" />
              <div className="h-3 w-1/3 rounded-full bg-[#dce6d3]" />
            </li>
          ))}
        </ul>
      )}

      {state.status === "error" && (
        <div role="alert" className={`space-y-4 ${CARD}`}>
          <p className="text-[15px] font-semibold text-red-600">Couldn&apos;t load your wins.</p>
          <button
            type="button"
            onClick={() => void load()}
            className={`cursor-pointer inline-flex min-h-11 items-center rounded-full border border-[#5e6b5a]/60 bg-[#e9f0e2] px-[18px] text-[15px] font-semibold text-[#2b4a27] ${FOCUS}`}
          >
            Retry
          </button>
        </div>
      )}

      {state.status === "success" && state.wins.length === 0 && (
        <div className={`space-y-5 ${CARD} p-8 text-center`}>
          <p className="font-display text-[30px] font-extrabold leading-[34px] tracking-[-0.03em]">
            {category ? "No wins in this category yet" : "No wins yet"}
          </p>
          {onLogWin ? (
            <button
              type="button"
              onClick={onLogWin}
              className={`cursor-pointer inline-flex min-h-12 items-center rounded-full bg-[#2b4a27] px-6 font-bold text-white ${FOCUS}`}
            >
              Log your first win
            </button>
          ) : (
            <a
              href="/timeline"
              className={`inline-flex min-h-12 items-center rounded-full bg-[#2b4a27] px-6 font-bold text-white ${FOCUS}`}
            >
              Log your first win
            </a>
          )}
        </div>
      )}

      {state.status === "success" && state.wins.length > 0 && (
        <ol className="py-2">
          {state.wins.map((win, index) => (
            <VineEntry
              key={win.id}
              win={win}
              index={index}
              count={state.wins.length}
              onDelete={() => deleteWin(win.id)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function formatNames(names: string[]) {
  return new Intl.ListFormat(undefined, { style: "long", type: "conjunction" }).format(names);
}

function VineEntry({ win, index, count, onDelete }: {
  win: TimelineWin;
  index: number;
  count: number;
  onDelete: () => Promise<void>;
}) {
  // Wide screens alternate sides; the vine sways toward the card it holds.
  const cardLeft = index % 2 === 0;
  const sway = cardLeft ? -1 : 1;
  const nodeX = 50 + sway * 30;
  const color = vineColor(index, count);
  const nextColor = vineColor(Math.min(index + 1, count - 1), count);
  const date = new Date(win.createdAt);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  const label = CATEGORY_LABELS[win.category] ?? win.category;

  return (
    <li className="grid grid-cols-[3rem_1fr] lg:grid-cols-[1fr_5rem_1fr]">
      {/* Vine segment: decorative, so hidden from assistive tech. */}
      <div aria-hidden="true" className="relative col-start-1 row-start-1 lg:col-start-2">
        <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 40 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={`vine-${win.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} />
              <stop offset="1" stopColor={nextColor} />
            </linearGradient>
          </defs>
          <path
            d={`M20 0 C ${20 + sway * 16} 30, ${20 + sway * 16} 70, 20 100`}
            fill="none"
            stroke={`url(#vine-${win.id})`}
            strokeWidth="4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <Leaf className="top-[22%]" x={50 - sway * 26} flip={sway > 0} color={color} />
        <Leaf className="top-[74%]" x={50 + sway * 18} flip={sway < 0} color={nextColor} small />
        {/* Branch from the node out to the card. */}
        <span
          className={`absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full ${cardLeft ? "lg:hidden" : ""}`}
          style={{ left: `${nodeX}%`, right: 0, background: color }}
        />
        {cardLeft && (
          <span
            className="absolute top-1/2 hidden h-[3px] -translate-y-1/2 rounded-full lg:block"
            style={{ left: 0, width: `${nodeX}%`, background: color }}
          />
        )}
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-[#fdfdfb]"
          style={{ left: `${nodeX}%`, borderColor: color }}
        />
        {index === count - 1 && (
          <span className="absolute bottom-0 left-1/2 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full" style={{ background: nextColor }} />
        )}
      </div>

      <article
        className={`col-start-2 row-start-1 py-3 ${cardLeft ? "lg:col-start-1" : "lg:col-start-3"}`}
      >
        <div className={`space-y-3 ${CARD}`}>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e9f0e2] px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[#2b4a27]">
              <CategoryIcon category={win.category} />
              {label}
            </span>
            {/* Only the poster can delete a shared win. */}
            {win.mine !== false && <DeleteWinDialog winText={win.reflection} onConfirm={onDelete} />}
          </div>
          {win.photoUrl && (
            <img src={win.photoUrl} alt="" className="max-h-60 w-full rounded-[14px] object-cover" />
          )}
          <p className="text-[17px] leading-7">{win.reflection}</p>
          {win.with && win.with.length > 0 && (
            <p className="flex items-center gap-1.5 text-sm font-semibold text-[#2b4a27]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="9" cy="8" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9" r="2.6" /><path d="M15.5 14.2A4.6 4.6 0 0 1 21 18.6" />
              </svg>
              with {formatNames(win.with)}
            </p>
          )}
          <time dateTime={win.createdAt} className="block text-[13px] text-[#556251] lg:sr-only">
            {date.toLocaleDateString(undefined, { dateStyle: "medium" })}
          </time>
        </div>
      </article>

      {/* Date pill on the far side of the vine (wide screens only; the card's <time> is the accessible date). */}
      <div
        aria-hidden="true"
        className={`row-start-1 hidden items-center px-4 lg:flex ${cardLeft ? "lg:col-start-3 justify-start" : "lg:col-start-1 justify-end"}`}
      >
        <span
          className="rounded-[10px] px-3.5 py-1.5 text-center font-bold leading-tight text-white shadow-sm"
          style={{ background: color }}
        >
          {date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          {!sameYear && <span className="block text-xs font-semibold opacity-85">{date.getFullYear()}</span>}
        </span>
      </div>
    </li>
  );
}

function Leaf({ className, x, flip, color, small = false }: {
  className: string;
  x: number;
  flip: boolean;
  color: string;
  small?: boolean;
}) {
  return (
    <svg
      className={`absolute ${className}`}
      style={{ left: `${x}%`, transform: `translate(-50%, -50%) scaleX(${flip ? -1 : 1}) rotate(-25deg)` }}
      width={small ? 12 : 16}
      height={small ? 9 : 12}
      viewBox="0 0 16 12"
    >
      <path d="M1 11 C 2 4, 8 0, 15 1 C 14 7, 8 11, 1 11 Z" fill={color} opacity="0.75" />
      <path d="M1 11 C 6 7, 10 4, 15 1" fill="none" stroke="#fdfdfb" strokeWidth="0.8" opacity="0.7" />
    </svg>
  );
}

function CategoryIcon({ category }: { category: string }) {
  const common = {
    width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
  };
  switch (category) {
    case "FITNESS":
      return <svg {...common}><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" /></svg>;
    case "ACADEMIC":
      return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></svg>;
    case "CAREER":
      return <svg {...common}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></svg>;
    default:
      return <svg {...common}><path d="M12 21c-4-2.5-8-6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 3.5C20 15 16 18.5 12 21z" /></svg>;
  }
}
