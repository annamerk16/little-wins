// One category → color mapping for every screen that colors by category
// (docs/specs/map/map.md). Validated with the dataviz palette checker against
// the light map surface (#f2efe9), all pairs: worst color-blind ΔE 15.6,
// worst normal-vision ΔE 20.5. Yellow and pink are below 3:1 against the map,
// so color is never the only cue: legend, popups, and the list name the category.

export const CATEGORY_ORDER = ["FITNESS", "ACADEMIC", "CAREER", "PERSONAL"] as const;
export type Category = (typeof CATEGORY_ORDER)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  FITNESS: "Fitness",
  ACADEMIC: "Academic",
  CAREER: "Career",
  PERSONAL: "Personal",
};

export const CATEGORY_COLORS: Record<Category, string> = {
  FITNESS: "#f2a600",
  ACADEMIC: "#ee7fac",
  CAREER: "#008a17",
  PERSONAL: "#6a4ce2",
};

export function isCategory(value: string): value is Category {
  return (CATEGORY_ORDER as readonly string[]).includes(value);
}
