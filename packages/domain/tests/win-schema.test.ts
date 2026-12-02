import { describe, it, expect } from "vitest";
import { CreateWin } from "../src/index";

describe("CreateWin schema", () => {
  it("accepts a valid win", () => {
    expect(
      CreateWin.safeParse({
        reflection: "Finished my first 5k!",
        category: "FITNESS",
        latitude: 40.7128,
        longitude: -74.006,
      }).success
    ).toBe(true);
  });

  it("rejects an empty reflection", () => {
    expect(
      CreateWin.safeParse({
        reflection: "   ",
        category: "FITNESS",
        latitude: 40.7128,
        longitude: -74.006,
      }).success
    ).toBe(false);
  });

  it("rejects a missing category", () => {
    expect(
      CreateWin.safeParse({
        reflection: "Finished my first 5k!",
        latitude: 40.7128,
        longitude: -74.006,
      }).success
    ).toBe(false);
  });

  it("rejects a wrong type for latitude", () => {
    expect(
      CreateWin.safeParse({
        reflection: "Finished my first 5k!",
        category: "FITNESS",
        latitude: "not-a-number",
        longitude: -74.006,
      }).success
    ).toBe(false);
  });

  it("accepts a win without a location, as absent or null", () => {
    const base = { reflection: "Finished my first 5k!", category: "FITNESS" };
    expect(CreateWin.safeParse(base).success).toBe(true);
    expect(CreateWin.safeParse({ ...base, latitude: null, longitude: null }).success).toBe(true);
  });

  it("rejects one coordinate without the other", () => {
    const base = { reflection: "Finished my first 5k!", category: "FITNESS" };
    expect(CreateWin.safeParse({ ...base, latitude: 40.7 }).success).toBe(false);
    expect(CreateWin.safeParse({ ...base, longitude: -74 }).success).toBe(false);
  });

  it("rejects coordinates outside the globe and accepts the edges", () => {
    const base = { reflection: "Finished my first 5k!", category: "FITNESS" };
    expect(CreateWin.safeParse({ ...base, latitude: 91, longitude: 0 }).success).toBe(false);
    expect(CreateWin.safeParse({ ...base, latitude: 0, longitude: -180.5 }).success).toBe(false);
    expect(CreateWin.safeParse({ ...base, latitude: -90, longitude: 180 }).success).toBe(true);
  });
});
