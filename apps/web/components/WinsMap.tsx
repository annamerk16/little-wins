"use client";

// The /map screen (docs/specs/map/map.md): legend, map, and a list
// alternative, with loading, empty, and error states.
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_COLORS, CATEGORY_LABELS, CATEGORY_ORDER } from "./category-colors";
import { shapeMapData, type MapWin } from "./map-data";

const CARD =
  "rounded-[22px] bg-[#fdfdfb] p-6 text-[#1e2b1b] shadow-[0_10px_24px_-10px_rgba(30,43,27,0.25),0_0_0_1px_rgba(30,43,27,0.08)]";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27]";
const MAP_BOX = "h-[420px] overflow-hidden rounded-[22px] shadow-[0_10px_24px_-10px_rgba(30,43,27,0.25),0_0_0_1px_rgba(30,43,27,0.08)] sm:h-[520px]";

const MapSkeleton = () => <div aria-hidden="true" className={`${MAP_BOX} animate-pulse bg-[#e9f0e2]`} />;
const LeafletMap = dynamic(() => import("./LeafletMap"), { ssr: false, loading: MapSkeleton });

type Load = { status: "loading" } | { status: "error" } | { status: "success"; wins: MapWin[] };

export default function WinsMap() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const loadingRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  const fetchWins = useCallback(async () => {
    if (loadingRef.current) return; // a repeated Retry while loading is ignored
    loadingRef.current = true;
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoad({ status: "loading" });
    try {
      const response = await fetch("/api/wins", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`Request failed: ${response.status}`);
      const data: { wins?: unknown } = await response.json();
      if (!Array.isArray(data.wins)) throw new Error("Malformed response");
      if (!controller.signal.aborted) setLoad({ status: "success", wins: data.wins as MapWin[] });
    } catch {
      if (!controller.signal.aborted) setLoad({ status: "error" });
    } finally {
      if (controllerRef.current === controller) loadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    void fetchWins();
    return () => {
      controllerRef.current?.abort();
      loadingRef.current = false;
    };
  }, [fetchWins]);

  const data = useMemo(() => (load.status === "success" ? shapeMapData(load.wins) : null), [load]);

  return (
    <section aria-label="Map of your wins" aria-busy={load.status === "loading"} className="space-y-5">
      <p role="status" className="sr-only">
        {load.status === "loading" ? "Loading map…" : data ? `${data.placedCount} wins on the map.` : ""}
      </p>

      {load.status === "error" && (
        <div role="alert" className={`space-y-4 ${CARD}`}>
          <p className="text-[15px] font-semibold text-red-600">Couldn&apos;t load your wins.</p>
          <button
            type="button"
            onClick={() => void fetchWins()}
            className={`cursor-pointer inline-flex min-h-11 items-center rounded-full border border-[#5e6b5a]/60 bg-[#e9f0e2] px-[18px] text-[15px] font-semibold text-[#2b4a27] ${FOCUS}`}
          >
            Retry
          </button>
        </div>
      )}

      {load.status === "loading" && <MapSkeleton />}

      {data && (
        <>
          <ul aria-label="Legend" className="flex flex-wrap gap-x-5 gap-y-2">
            {CATEGORY_ORDER.map((category) => (
              <li key={category} className="flex items-center gap-2 text-[15px] text-[#1e2b1b]">
                <span aria-hidden="true" className="size-3.5 rounded-full shadow-[0_0_0_2px_#fdfdfb,0_0_0_3px_rgba(30,43,27,0.15)]" style={{ background: CATEGORY_COLORS[category] }} />
                <span className="font-semibold">{CATEGORY_LABELS[category]}</span>
                <span className="tabular-nums text-[#556251]">{data.counts[category]}</span>
              </li>
            ))}
          </ul>

          <div className={`relative ${MAP_BOX}`}>
            <LeafletMap spots={data.spots} />
            {data.placedCount === 0 && (
              <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center p-6">
                <div className={`pointer-events-auto max-w-sm space-y-4 text-center ${CARD}`}>
                  <p className="font-display text-2xl font-extrabold tracking-[-0.02em]">No wins with a location yet</p>
                  <a
                    href="/timeline"
                    className={`inline-flex min-h-11 items-center rounded-full bg-[#2b4a27] px-5 font-bold text-white ${FOCUS}`}
                  >
                    Log a win
                  </a>
                </div>
              </div>
            )}
          </div>

          {data.unplacedCount > 0 && (
            <p className="text-[15px] text-[#556251]">
              {data.unplacedCount} of your {data.placedCount + data.unplacedCount}{" "}
              {data.placedCount + data.unplacedCount === 1 ? "win has" : "wins have"} no location and{" "}
              {data.unplacedCount === 1 ? "isn't" : "aren't"} shown.
            </p>
          )}

          {data.placedCount > 0 && (
            <section aria-labelledby="map-list-heading" className="space-y-3">
              <h2 id="map-list-heading" className="font-display text-xl font-extrabold tracking-[-0.02em] text-[#1e2b1b]">
                Wins on the map
              </h2>
              <ul className={`divide-y divide-[#e9f0e2] ${CARD} py-2`}>
                {data.spots.flatMap((spot) => spot.wins).map((win) => (
                  <li key={win.id} className="flex items-start gap-3 py-3">
                    <span aria-hidden="true" className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: CATEGORY_COLORS[win.category] }} />
                    <span className="min-w-0 space-y-0.5">
                      <span className="block text-xs font-bold uppercase tracking-[0.08em] text-[#2b4a27]">{CATEGORY_LABELS[win.category]}</span>
                      <span className="block text-[15px] text-[#1e2b1b]">{win.reflection}</span>
                      <time dateTime={win.createdAt} className="block text-xs text-[#556251]">
                        {new Date(win.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                      </time>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
