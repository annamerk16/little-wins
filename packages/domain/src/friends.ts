// Friends and the Requests inbox (docs/specs/friends/friends.md). Every query
// is scoped by the signed-in user; ids from the client are only ever matched
// against rows that already belong to that user.
import { Prisma, prisma } from "@project/db";
import { z } from "zod";

export const FriendEmail = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254, "Enter a valid email address."),
}).strict();

export const RespondInput = z.object({
  action: z.enum(["accept", "decline"], { message: "Choose accept or decline." }),
}).strict();

export const NEUTRAL_REQUEST_MESSAGE = "If that email has a Little Wins account, they'll get your request.";

export type Person = { id: string; name: string; email: string };

export function displayName(name: string | null | undefined) {
  return name?.trim() || "Little Wins user";
}

const personFields = { id: true, name: true, email: true } as const;

function person(user: { id: string; name: string | null; email: string }): Person {
  return { id: user.id, name: displayName(user.name), email: user.email };
}

function pairWhere(a: string, b: string): Prisma.FriendRequestWhereInput {
  return { OR: [{ fromUserId: a, toUserId: b }, { fromUserId: b, toUserId: a }] };
}

export async function areFriendsWithAll(userId: string, others: string[], db: Prisma.TransactionClient = prisma) {
  if (others.length === 0) return true;
  if (others.includes(userId)) return false;
  const count = await db.friendRequest.count({
    where: {
      status: "ACCEPTED",
      OR: [
        { fromUserId: userId, toUserId: { in: others } },
        { toUserId: userId, fromUserId: { in: others } },
      ],
    },
  });
  return count === others.length;
}

export type SendResult = { ok: true } | { ok: false; reason: "SELF" };

// Same outcome whether or not the email has an account (no enumeration).
export async function sendFriendRequest(userId: string, email: string): Promise<SendResult> {
  const target = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (!target) return { ok: true };
  if (target.id === userId) return { ok: false, reason: "SELF" };

  const existing = await prisma.friendRequest.findFirst({ where: pairWhere(userId, target.id) });
  if (existing) {
    // They already asked us: sending back accepts.
    if (existing.status === "PENDING" && existing.toUserId === userId) {
      await prisma.friendRequest.updateMany({
        where: { id: existing.id, status: "PENDING" },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      });
    }
    return { ok: true };
  }
  try {
    await prisma.friendRequest.create({ data: { fromUserId: userId, toUserId: target.id } });
  } catch (err) {
    // A concurrent request for the same pair won the unique index; nothing to add.
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
  }
  return { ok: true };
}

export async function listFriends(userId: string): Promise<Person[]> {
  const rows = await prisma.friendRequest.findMany({
    where: { status: "ACCEPTED", OR: [{ fromUserId: userId }, { toUserId: userId }] },
    select: { fromUserId: true, fromUser: { select: personFields }, toUser: { select: personFields } },
  });
  return rows
    .map((row) => person(row.fromUserId === userId ? row.toUser : row.fromUser))
    .sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
}

// Accept or decline a request addressed to this user. false → 404.
export async function respondToFriendRequest(userId: string, requestId: string, accept: boolean) {
  const where = { id: requestId, toUserId: userId, status: "PENDING" as const };
  const { count } = accept
    ? await prisma.friendRequest.updateMany({ where, data: { status: "ACCEPTED", respondedAt: new Date() } })
    : await prisma.friendRequest.deleteMany({ where });
  return count === 1;
}

// Ends the friendship for both and cancels pending invites between them. false → 404.
export async function removeFriend(userId: string, friendId: string) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.friendRequest.deleteMany({ where: { status: "ACCEPTED", ...pairWhere(userId, friendId) } });
    if (count !== 1) return false;
    await tx.winCollaborator.deleteMany({
      where: {
        status: "PENDING",
        OR: [
          { userId: friendId, win: { userId } },
          { userId, win: { userId: friendId } },
        ],
      },
    });
    return true;
  });
}

export type Inbox = {
  friendRequests: { id: string; from: Person; createdAt: Date }[];
  invites: {
    winId: string;
    from: Person;
    category: string;
    reflection: string;
    createdAt: Date;
  }[];
};

export async function getInbox(userId: string): Promise<Inbox> {
  const [requests, invites] = await Promise.all([
    prisma.friendRequest.findMany({
      where: { toUserId: userId, status: "PENDING" },
      select: { id: true, createdAt: true, fromUser: { select: personFields } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.winCollaborator.findMany({
      where: { userId, status: "PENDING" },
      select: {
        winId: true,
        win: { select: { category: true, reflection: true, createdAt: true, user: { select: personFields } } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return {
    friendRequests: requests.map((r) => ({ id: r.id, from: person(r.fromUser), createdAt: r.createdAt })),
    invites: invites.map((i) => ({
      winId: i.winId,
      from: person(i.win.user),
      category: i.win.category,
      reflection: i.win.reflection,
      createdAt: i.win.createdAt,
    })),
  };
}

export async function inboxCount(userId: string) {
  const [requests, invites] = await Promise.all([
    prisma.friendRequest.count({ where: { toUserId: userId, status: "PENDING" } }),
    prisma.winCollaborator.count({ where: { userId, status: "PENDING" } }),
  ]);
  return requests + invites;
}

// Accept or decline an invite on a win. false → 404.
export async function respondToInvite(userId: string, winId: string, accept: boolean) {
  const { count } = await prisma.winCollaborator.updateMany({
    where: { winId, userId, status: "PENDING" },
    data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() },
  });
  return count === 1;
}
