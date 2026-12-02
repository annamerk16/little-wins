"use client";

// The /timeline screen: logging, filtering, and the vine timeline wired
// together (docs/specs/wins/timeline.md).
import { useRef, useState } from "react";
import CategoryFilter, { type CategoryFilterValue } from "./CategoryFilter";
import LogWinDialog, { type LogWinDialogHandle } from "./LogWinDialog";
import Timeline from "./Timeline";

export default function WinsScreen() {
  const [category, setCategory] = useState<CategoryFilterValue>("");
  const [refreshKey, setRefreshKey] = useState(0);
  const logWin = useRef<LogWinDialogHandle>(null);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="font-display text-[30px] font-extrabold leading-[34px] tracking-[-0.03em] text-[#1e2b1b]">
          Timeline
        </h1>
        <div className="flex flex-col items-end">
          <LogWinDialog ref={logWin} onLogged={() => setRefreshKey((key) => key + 1)} />
        </div>
      </header>
      <div className="max-w-xs">
        <CategoryFilter value={category} onChange={setCategory} />
      </div>
      <Timeline category={category} refreshKey={refreshKey} onLogWin={() => logWin.current?.open()} />
    </div>
  );
}
