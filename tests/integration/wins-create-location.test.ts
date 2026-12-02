import { describe, it, expect, beforeAll } from "vitest";

// Optional location (docs/specs/wins/create.md): createWin against PGlite with
// migrations applied, so this fails if the columns become NOT NULL again.
type PrismaClient = import("@project/db").PrismaClient;
let prisma: PrismaClient;
let createWin: typeof import("@project/domain").createWin;
let CreateWin: typeof import("@project/domain").CreateWin;

beforeAll(async () => {
  process.env.PGLITE_DATA_DIR = "memory://";
  delete process.env.DATABASE_URL;
  const db = await import("@project/db");
  prisma = db.prisma;
  ({ createWin, CreateWin } = await import("@project/domain"));
}, 30000);

describe("createWin location", () => {
  it("stores a win without a location as null coordinates", async () => {
    const user = await prisma.user.create({ data: { email: "no-location@example.com" } });
    const input = CreateWin.parse({ reflection: "Read a whole book", category: "PERSONAL" });
    const win = await createWin({ userId: user.id, ...input });
    expect(win.latitude).toBeNull();
    expect(win.longitude).toBeNull();
    const stored = await prisma.win.findUnique({ where: { id: win.id } });
    expect(stored).toMatchObject({ latitude: null, longitude: null });
  });

  it("stores the coordinates when both are sent", async () => {
    const user = await prisma.user.create({ data: { email: "with-location@example.com" } });
    const input = CreateWin.parse({ reflection: "Ran 5k", category: "FITNESS", latitude: 37.77, longitude: -122.42 });
    const win = await createWin({ userId: user.id, ...input });
    expect(win).toMatchObject({ latitude: 37.77, longitude: -122.42 });
  });
});
