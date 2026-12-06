"use client";

import { useId } from "react";

export type CategoryFilterValue =
  | ""
  | "FITNESS"
  | "ACADEMIC"
  | "CAREER"
  | "PERSONAL";

type Props = {
  value: CategoryFilterValue;
  onChange: (value: CategoryFilterValue) => void;
};

export default function CategoryFilter({ value, onChange }: Props) {
  const selectId = useId();

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={selectId} className="text-xs font-bold uppercase tracking-[0.08em] text-[#556251]">
        Filter wins by category
      </label>

      <select
        id={selectId}
        value={value}
        onChange={(event) =>
          onChange(event.target.value as CategoryFilterValue)
        }
        className="h-12 cursor-pointer border-0 border-b-[1.8px] border-[#5e6b5a] bg-transparent px-0.5 text-[17px] text-[#1e2b1b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27]"
      >
        <option value="">All</option>
        <option value="FITNESS">Fitness</option>
        <option value="ACADEMIC">Academic</option>
        <option value="CAREER">Career</option>
        <option value="PERSONAL">Personal</option>
      </select>
    </div>
  );
}