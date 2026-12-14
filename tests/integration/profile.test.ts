import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  currentUserId: vi.fn<() => Promise<string | null>>(),
  uploadAttachment: vi.fn(),
  downloadAttachment: vi.fn(),
}));

vi.mock("../../packages/auth/src/index.ts", () => ({
  currentUserId: mocks.currentUserId,
  AuthUnavailableError: class extends Error {},
}));
vi.mock("../../packages/services/src/index.ts", () => ({
  uploadAttachment: mocks.uploadAttachment,
  downloadAttachment: mocks.downloadAttachment,
}));
vi.mock("../../packages/log/src/index.ts", () => ({ log: { error: vi.fn() } }));

const origin = "http://localhost";
const png = Uint8Array.from(readFileSync(new URL("../fixtures/profile/avatar.png", import.meta.url)));
const jpeg = Uint8Array.from(readFileSync(new URL("../fixtures/profile/avatar.jpeg", import.meta.url)));
const webp = new TextEncoder().encode("RIFF1234WEBP");
let profile: typeof import("../../apps/web/app/api/profile/route");
let photo: typeof import("../../apps/web/app/api/profile/photo/route");
let recap: typeof import("../../apps/web/app/api/profile/recap/route");
let domain: typeof import("../../packages/domain/src/index");
let prisma: typeof import("../../packages/db/src/index").prisma;
let owner: string;
let other: string;

beforeAll(async () => {
  process.env.PGLITE_DATA_DIR = "memory://";
  delete process.env.DATABASE_URL;
  ({ prisma } = await import("../../packages/db/src/index"));
  owner = (await prisma.user.create({ data: { email: "profile-owner@example.com" } })).id;
  other = (await prisma.user.create({ data: { email: "profile-other@example.com", name: "Other" } })).id;
  profile = await import("../../apps/web/app/api/profile/route");
  photo = await import("../../apps/web/app/api/profile/photo/route");
  recap = await import("../../apps/web/app/api/profile/recap/route");
  domain = await import("../../packages/domain/src/index");
}, 30_000);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.currentUserId.mockResolvedValue(owner);
  mocks.uploadAttachment.mockImplementation(async (id, filename) => `${id}/${filename}`);
});

function request(path = "", init?: RequestInit) {
  return new Request(`${origin}/api/profile${path}`, init);
}

function saveName(body: object, requestOrigin = origin) {
  return profile.PATCH(request("", {
    method: "PATCH", headers: { Origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
}

function upload(bytes: Uint8Array<ArrayBuffer>, type: string) {
  const body = new FormData();
  body.set("photo", new File([bytes], "picture", { type }));
  return photo.PUT(request("/photo", { method: "PUT", headers: { Origin: origin }, body }));
}

function removePhoto(requestOrigin = origin) {
  return photo.DELETE(request("/photo", { method: "DELETE", headers: { Origin: requestOrigin } }));
}

describe("profile", () => {
  it("reads legacy details and saves only a valid trimmed name for the current user", async () => {
    expect(await (await profile.GET(request())).json()).toEqual({
      name: "Little Wins user", email: "profile-owner@example.com", photoUrl: null,
    });
    for (const name of [" M ", ` ${"😀".repeat(50)} `]) {
      const response = await saveName({ name });
      expect(response.status).toBe(200);
      expect((await response.json()).name).toBe(name.trim());
    }
    for (const body of [{ name: "   " }, { name: "a".repeat(51) }, { name: "New", email: "new@example.com", userId: other }]) {
      expect((await saveName(body)).status).toBe(400);
    }
    expect((await saveName({ name: "Blocked" }, "https://elsewhere.test")).status).toBe(403);
    expect((await (await profile.GET(request())).json()).name).toBe("😀".repeat(50));
    mocks.currentUserId.mockResolvedValue(other);
    expect(await (await profile.GET(request())).json()).toEqual({
      name: "Other", email: "profile-other@example.com", photoUrl: null,
    });
  });

  it("authenticates every operation before reading a body or calling storage", async () => {
    mocks.currentUserId.mockResolvedValue(null);
    const responses = await Promise.all([
      profile.GET(request()), saveName({}), recap.GET(request("/recap")), photo.GET(request("/photo")),
      upload(png, "image/png"), removePhoto(),
    ]);
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
    }
    expect(mocks.uploadAttachment).not.toHaveBeenCalled();
    expect(mocks.downloadAttachment).not.toHaveBeenCalled();
  });

  it("replaces a private picture only after upload success and removes app access", async () => {
    expect((await photo.GET(request("/photo"))).status).toBe(404);
    expect((await upload(jpeg, "image/jpeg")).status).toBe(204);
    const jpegKey = (await domain.getProfilePhoto(owner))?.profilePhotoBlobKey;
    expect(jpegKey).toMatch(/\.jpg$/);
    expect((await (await profile.GET(request())).json()).photoUrl).toBe("/api/profile/photo");

    const invalidPictures = [
      [jpeg.slice(0, 3), "image/jpeg"],
      [png.slice(0, 33), "image/png"],
      [webp, "image/webp"],
      [png, "image/jpeg"],
      [new Uint8Array(5 * 1024 * 1024 + 1), "image/png"],
    ] as const;
    for (const [bytes, type] of invalidPictures) {
      expect((await upload(bytes, type)).status).toBe(400);
    }
    expect(mocks.uploadAttachment).toHaveBeenCalledOnce();
    mocks.uploadAttachment.mockRejectedValueOnce(new Error("Storage unavailable"));
    expect((await upload(png, "image/png")).status).toBe(503);
    expect((await domain.getProfilePhoto(owner))?.profilePhotoBlobKey).toBe(jpegKey);

    expect((await upload(png, "image/png")).status).toBe(204);
    const pngKey = (await domain.getProfilePhoto(owner))?.profilePhotoBlobKey;
    expect(pngKey).toMatch(/\.png$/);
    mocks.downloadAttachment.mockResolvedValueOnce({ data: png, contentType: "image/png" });
    const image = await photo.GET(request("/photo"));
    expect(image.status).toBe(200);
    expect(image.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(png);
    expect(mocks.downloadAttachment).toHaveBeenCalledWith(pngKey, expect.any(AbortSignal));

    mocks.currentUserId.mockResolvedValue(other);
    expect((await photo.GET(request("/photo"))).status).toBe(404);
    expect((await removePhoto()).status).toBe(204);
    expect(mocks.downloadAttachment).toHaveBeenCalledOnce();
    mocks.currentUserId.mockResolvedValue(owner);
    expect((await removePhoto("https://elsewhere.test")).status).toBe(403);
    expect((await domain.getProfilePhoto(owner))?.profilePhotoBlobKey).toBe(pngKey);
    expect((await removePhoto()).status).toBe(204);
    expect((await photo.GET(request("/photo"))).status).toBe(404);
    expect((await (await profile.GET(request())).json()).photoUrl).toBeNull();
  });

  it("scopes the recap, includes all categories, and uses the browser's calendar month", async () => {
    await prisma.win.createMany({ data: [
      { userId: other, reflection: "Another account", category: "CAREER", createdAt: new Date("2026-12-01T08:00:00Z") },
    ] });
    const empty = await recap.GET(request("/recap"));
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual({
      totalWins: 0, winsThisMonth: 0, individualWins: 0, collaborativeWins: 0,
      categories: ["FITNESS", "ACADEMIC", "CAREER", "PERSONAL"].map((category) => ({ category, count: 0, percentage: 0 })),
    });

    await prisma.win.createMany({ data: [
      { userId: owner, reflection: "Before December locally", category: "FITNESS", createdAt: new Date("2026-12-01T04:59:59Z") },
      { userId: owner, reflection: "December locally", category: "FITNESS", createdAt: new Date("2026-12-01T05:00:00Z") },
      { userId: owner, reflection: "Also December", category: "FITNESS", createdAt: new Date("2026-12-02T09:00:00Z") },
      { userId: owner, reflection: "November", category: "PERSONAL", createdAt: new Date("2026-11-30T21:00:00Z") },
    ] });
    const now = new Date("2026-12-04T15:00:00Z");
    expect(await domain.getWinsRecap(owner, "America/New_York", now)).toEqual({
      totalWins: 4, winsThisMonth: 2, individualWins: 4, collaborativeWins: 0,
      categories: [
        { category: "FITNESS", count: 3, percentage: 75 }, { category: "ACADEMIC", count: 0, percentage: 0 },
        { category: "CAREER", count: 0, percentage: 0 }, { category: "PERSONAL", count: 1, percentage: 25 },
      ],
    });
    expect((await domain.getWinsRecap(owner, "Invalid/Zone", now)).winsThisMonth).toBe(3);
  });
});
