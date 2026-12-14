import { describe, expect, it } from "vitest";
import { CATEGORY_COLORS, CATEGORY_ORDER } from "../../apps/web/components/category-colors";
import { shapeMapData, spotFill, type MapWin } from "../../apps/web/components/map-data";

const win = (id: string, category: string, latitude: number | null, longitude: number | null): MapWin => ({
  id, category, latitude, longitude, reflection: `Win ${id}`, createdAt: "2026-11-01T12:00:00.000Z",
});

describe("category colors", () => {
  it("gives every category a distinct color", () => {
    const colors = CATEGORY_ORDER.map((c) => CATEGORY_COLORS[c]);
    expect(colors.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
    expect(new Set(colors).size).toBe(CATEGORY_ORDER.length);
  });
});

describe("shapeMapData", () => {
  it("plots only wins with both coordinates and counts the rest", () => {
    const data = shapeMapData([
      win("a", "FITNESS", 37.77, -122.42),
      win("b", "CAREER", null, null),
      win("c", "PERSONAL", 40.71, -74.0),
    ]);
    expect(data.placedCount).toBe(2);
    expect(data.unplacedCount).toBe(1);
    expect(data.spots.map((s) => s.wins.map((w) => w.id))).toEqual([["a"], ["c"]]);
  });

  it("counts plotted wins per category, including zeros", () => {
    const data = shapeMapData([win("a", "FITNESS", 1, 1), win("b", "FITNESS", 2, 2), win("c", "CAREER", null, null)]);
    expect(data.counts).toEqual({ FITNESS: 2, ACADEMIC: 0, CAREER: 0, PERSONAL: 0 });
  });

  it("groups wins at the same spot so none is hidden under another", () => {
    const data = shapeMapData([win("a", "FITNESS", 10, 20), win("b", "ACADEMIC", 10.000001, 20), win("c", "CAREER", 10.01, 20)]);
    expect(data.spots).toHaveLength(2);
    expect(data.spots[0].wins.map((w) => w.id)).toEqual(["a", "b"]);
  });

  it("treats an unknown category or non-finite coordinate as not plottable", () => {
    const data = shapeMapData([win("a", "HOBBY", 1, 1), win("b", "FITNESS", Number.NaN, 1)]);
    expect(data.placedCount).toBe(0);
    expect(data.unplacedCount).toBe(2);
  });

  it("handles no wins", () => {
    expect(shapeMapData([])).toMatchObject({ spots: [], placedCount: 0, unplacedCount: 0 });
  });
});

describe("spotFill", () => {
  it("uses the category color for one category and slices for mixed ones", () => {
    const single = shapeMapData([win("a", "CAREER", 1, 1), win("b", "CAREER", 1, 1)]).spots[0];
    expect(spotFill(single)).toBe(CATEGORY_COLORS.CAREER);
    const mixed = shapeMapData([win("a", "FITNESS", 1, 1), win("b", "PERSONAL", 1, 1)]).spots[0];
    expect(spotFill(mixed)).toBe(
      `conic-gradient(${CATEGORY_COLORS.FITNESS} 0% 50%, ${CATEGORY_COLORS.PERSONAL} 50% 100%)`,
    );
  });
});
