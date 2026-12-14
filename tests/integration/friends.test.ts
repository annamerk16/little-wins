// Friends and shared wins, end to end through the route handlers against
// PGlite (docs/specs/friends/friends.md, docs/specs/wins/collaboration.md).
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  currentUserId: vi.fn<() => Promise<string | null>>(),
  downloadAttachment: vi.fn(),
}));

vi.mock("../../packages/auth/src/index.ts", () => ({
  currentUserId: mocks.currentUserId,
  AuthUnavailableError: class extends Error {},
}));
vi.mock("../../packages/services/src/index.ts", () => ({
  uploadAttachment: vi.fn(),
  downloadAttachment: mocks.downloadAttachment,
}));
vi.mock("../../packages/log/src/index.ts", () => ({ log: { error: vi.fn() } }));

const origin = "http://localhost";
type Routes = {
  friends: typeof import("../../apps/web/app/api/friends/route");
  requests: typeof import("../../apps/web/app/api/friends/requests/route");
  respond: typeof import("../../apps/web/app/api/friends/requests/[id]/route");
  remove: typeof import("../../apps/web/app/api/friends/[id]/route");
  inbox: typeof import("../../apps/web/app/api/inbox/route");
  count: typeof import("../../apps/web/app/api/inbox/count/route");
  invite: typeof import("../../apps/web/app/api/collaborations/[winId]/route");
  wins: typeof import("../../apps/web/app/api/wins/route");
  win: typeof import("../../apps/web/app/api/wins/[id]/route");
  photo: typeof import("../../apps/web/app/api/wins/[id]/photo/route");
};
let r: Routes;
let prisma: typeof import("../../packages/db/src/index").prisma;
let getWinsRecap: typeof import("../../packages/domain/src/index").getWinsRecap;
let ana: string, ben: string, cara: string, dan: string;
let counter = 0;

beforeAll(async () => {
  process.env.PGLITE_DATA_DIR = "memory://";
  delete process.env.DATABASE_URL;
  ({ prisma } = await import("../../packages/db/src/index"));
  ({ getWinsRecap } = await import("../../packages/domain/src/index"));
  r = {
    friends: await import("../../apps/web/app/api/friends/route"),
    requests: await import("../../apps/web/app/api/friends/requests/route"),
    respond: await import("../../apps/web/app/api/friends/requests/[id]/route"),
    remove: await import("../../apps/web/app/api/friends/[id]/route"),
    inbox: await import("../../apps/web/app/api/inbox/route"),
    count: await import("../../apps/web/app/api/inbox/count/route"),
    invite: await import("../../apps/web/app/api/collaborations/[winId]/route"),
    wins: await import("../../apps/web/app/api/wins/route"),
    win: await import("../../apps/web/app/api/wins/[id]/route"),
    photo: await import("../../apps/web/app/api/wins/[id]/photo/route"),
  };
}, 30_000);

// Fresh users per test so cases don't leak friendships into each other.
beforeEach(async () => {
  vi.resetAllMocks();
  counter += 1;
  const make = async (name: string) =>
    (await prisma.user.create({ data: { email: `${name.toLowerCase()}${counter}@example.com`, name } })).id;
  [ana, ben, cara, dan] = [await make("Ana"), await make("Ben"), await make("Cara"), await make("Dan")];
});

const as = (userId: string | null) => mocks.currentUserId.mockResolvedValue(userId);
const email = (name: string) => `${name.toLowerCase()}${counter}@example.com`;
const params = <T>(value: T) => ({ params: Promise.resolve(value) });

function post(path: string, body: unknown, requestOrigin = origin) {
  return new Request(`${origin}${path}`, {
    method: "POST", headers: { Origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}
const get = (path: string) => new Request(`${origin}${path}`);

async function addFriend(from: string, toEmail: string) {
  as(from);
  return r.requests.POST(post("/api/friends/requests", { email: toEmail }));
}

async function inboxOf(userId: string) {
  as(userId);
  return (await r.inbox.GET(get("/api/inbox"))).json();
}

async function friendNames(userId: string) {
  as(userId);
  return ((await (await r.friends.GET(get("/api/friends"))).json()).friends as { name: string }[]).map((f) => f.name);
}

async function befriend(a: string, b: string, bEmail: string) {
  await addFriend(a, bEmail);
  const { friendRequests } = await inboxOf(b);
  as(b);
  await r.respond.POST(post(`/api/friends/requests/${friendRequests[0].id}`, { action: "accept" }), params({ id: friendRequests[0].id }));
}

async function logWin(userId: string, body: Record<string, unknown>) {
  as(userId);
  return r.wins.POST(post("/api/wins", { reflection: "Ran a race together", category: "FITNESS", ...body }));
}

async function timeline(userId: string) {
  as(userId);
  return (await (await r.wins.GET(get("/api/wins"))).json()).wins as { id: string; mine: boolean; with: string[] }[];
}

async function answerInvite(userId: string, winId: string, action: "accept" | "decline") {
  as(userId);
  return r.invite.POST(post(`/api/collaborations/${winId}`, { action }), params({ winId }));
}

describe("friends", () => {
  it("gives the same answer for existing and unknown emails, and stores nothing for unknown ones", async () => {
    const known = await addFriend(ana, email("Ben"));
    const unknown = await addFriend(ana, "nobody@example.com");
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual(await known.json());
    expect(await prisma.friendRequest.count({ where: { fromUserId: ana } })).toBe(1);
    as(ben);
    expect(await (await r.count.GET(get("/api/inbox/count"))).json()).toEqual({ count: 1 });
  });

  it("rejects adding yourself", async () => {
    const response = await addFriend(ana, email("Ana").toUpperCase());
    expect(response.status).toBe(400);
    expect((await response.json()).error.message).toBe("You can't add yourself.");
  });

  it("makes both users friends on accept, and nothing on decline", async () => {
    await befriend(ana, ben, email("Ben"));
    expect(await friendNames(ana)).toEqual(["Ben"]);
    expect(await friendNames(ben)).toEqual(["Ana"]);

    await addFriend(ana, email("Cara"));
    const { friendRequests } = await inboxOf(cara);
    as(cara);
    const declined = await r.respond.POST(post(`/api/friends/requests/${friendRequests[0].id}`, { action: "decline" }), params({ id: friendRequests[0].id }));
    expect(declined.status).toBe(204);
    expect(await friendNames(ana)).toEqual(["Ben"]);
    expect((await inboxOf(cara)).friendRequests).toEqual([]);
  });

  it("keeps one request on repeats, and a request back accepts", async () => {
    await addFriend(ana, email("Ben"));
    await addFriend(ana, email("Ben"));
    expect((await inboxOf(ben)).friendRequests).toHaveLength(1);
    await addFriend(ben, email("Ana"));
    expect(await friendNames(ana)).toEqual(["Ben"]);
    expect((await inboxOf(ben)).friendRequests).toEqual([]);
  });

  it("returns 404 for a request addressed to someone else", async () => {
    await addFriend(ana, email("Ben"));
    const { friendRequests } = await inboxOf(ben);
    as(cara);
    const response = await r.respond.POST(post(`/api/friends/requests/${friendRequests[0].id}`, { action: "accept" }), params({ id: friendRequests[0].id }));
    expect(response.status).toBe(404);
    expect(await friendNames(ben)).toEqual([]);
  });

  it("removes the friendship for both and cancels pending invites between them", async () => {
    await befriend(ana, ben, email("Ben"));
    const { win } = await (await logWin(ana, { tags: [ben] })).json();
    as(ana);
    expect((await r.remove.DELETE(new Request(`${origin}/api/friends/${ben}`, { method: "DELETE", headers: { Origin: origin } }), params({ id: ben }))).status).toBe(204);
    expect(await friendNames(ben)).toEqual([]);
    expect((await inboxOf(ben)).invites).toEqual([]);
    expect((await answerInvite(ben, win.id, "accept")).status).toBe(404);
  });

  it("requires a session and a same-origin request", async () => {
    as(null);
    expect((await r.friends.GET(get("/api/friends"))).status).toBe(401);
    expect((await r.count.GET(get("/api/inbox/count"))).status).toBe(401);
    as(ana);
    expect((await r.requests.POST(post("/api/friends/requests", { email: email("Ben") }, "https://evil.test"))).status).toBe(403);
    expect(await prisma.friendRequest.count({ where: { fromUserId: ana } })).toBe(0);
  });
});

describe("collaboration", () => {
  beforeEach(async () => {
    await befriend(ana, ben, email("Ben"));
    await befriend(ana, cara, email("Cara"));
  });

  it("invites a tagged friend and shares the win once they accept", async () => {
    const created = await logWin(ana, { tags: [ben] });
    expect(created.status).toBe(201);
    const { win } = await created.json();
    expect(await timeline(ben)).toEqual([]);
    expect((await inboxOf(ben)).invites).toMatchObject([{ winId: win.id, from: { name: "Ana" }, category: "FITNESS" }]);

    expect((await answerInvite(ben, win.id, "accept")).status).toBe(204);
    expect(await timeline(ben)).toMatchObject([{ id: win.id, mine: false, with: ["Ana"] }]);
    expect(await timeline(ana)).toMatchObject([{ id: win.id, mine: true, with: ["Ben"] }]);
    for (const user of [ana, ben]) {
      expect(await getWinsRecap(user, "UTC")).toMatchObject({ totalWins: 1, individualWins: 0, collaborativeWins: 1 });
    }
  });

  it("keeps a declined win on the poster's timeline as individual", async () => {
    const { win } = await (await logWin(ana, { tags: [ben] })).json();
    expect((await answerInvite(ben, win.id, "decline")).status).toBe(204);
    expect(await timeline(ben)).toEqual([]);
    expect(await timeline(ana)).toMatchObject([{ id: win.id, with: [] }]);
    expect(await getWinsRecap(ana, "UTC")).toMatchObject({ totalWins: 1, individualWins: 1, collaborativeWins: 0 });
    expect(await getWinsRecap(ben, "UTC")).toMatchObject({ totalWins: 0 });
    expect((await answerInvite(ben, win.id, "accept")).status).toBe(404); // declining is final
  });

  it("lists only accepted collaborators when one accepts and one declines", async () => {
    const { win } = await (await logWin(ana, { tags: [ben, cara] })).json();
    await answerInvite(ben, win.id, "accept");
    await answerInvite(cara, win.id, "decline");
    expect(await timeline(ana)).toMatchObject([{ with: ["Ben"] }]);
    expect(await timeline(cara)).toEqual([]);
  });

  it("rejects tags that aren't friends, or more than five, without creating the win", async () => {
    const stranger = await logWin(ana, { tags: [dan] });
    expect(stranger.status).toBe(400);
    expect((await stranger.json()).error.message).toBe("You can only tag friends");
    const tooMany = await logWin(ana, { tags: [ben, cara, dan, "x1", "x2", "x3"] });
    expect(tooMany.status).toBe(400);
    expect((await tooMany.json()).error.message).toBe("Tag up to 5 friends");
    expect(await prisma.win.count({ where: { userId: ana } })).toBe(0);
  });

  it("lets only the poster delete, which removes it for everyone", async () => {
    const { win } = await (await logWin(ana, { tags: [ben] })).json();
    await answerInvite(ben, win.id, "accept");
    const del = (userId: string) => {
      as(userId);
      return r.win.DELETE(new Request(`${origin}/api/wins/${win.id}`, { method: "DELETE", headers: { Origin: origin } }), params({ id: win.id }));
    };
    expect((await del(ben)).status).toBe(404);
    expect((await del(ana)).status).toBe(204);
    expect(await timeline(ben)).toEqual([]);
    expect(await getWinsRecap(ben, "UTC")).toMatchObject({ totalWins: 0, collaborativeWins: 0 });
  });

  it("shows the photo to accepted collaborators only", async () => {
    const { win } = await (await logWin(ana, { tags: [ben, cara] })).json();
    await prisma.win.update({ where: { id: win.id }, data: { photoBlobKey: "photos/a.png" } });
    mocks.downloadAttachment.mockResolvedValue({ data: new Uint8Array([1]), contentType: "image/png" });
    const photoAs = (userId: string) => {
      as(userId);
      return r.photo.GET(get(`/api/wins/${win.id}/photo`), params({ id: win.id }));
    };
    expect((await photoAs(ben)).status).toBe(404); // pending
    await answerInvite(ben, win.id, "accept");
    await answerInvite(cara, win.id, "decline");
    expect((await photoAs(ben)).status).toBe(200);
    expect((await photoAs(cara)).status).toBe(404);
    expect((await photoAs(dan)).status).toBe(404);
  });

  it("returns 404 when someone else answers an invite", async () => {
    const { win } = await (await logWin(ana, { tags: [ben] })).json();
    expect((await answerInvite(cara, win.id, "accept")).status).toBe(404);
    expect(await timeline(cara)).toEqual([]);
  });
});
