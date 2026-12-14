import { Category, Prisma, prisma } from "@project/db";
import { areFriendsWithAll, displayName } from "./friends";
import { z } from "zod";

export { RegisterInput, LoginInput, validateAuthInput } from "./auth-input";
export { MAX_WIN_PHOTO_BYTES, WinPhoto, winPhotoFormat } from "./win-photo";
export { getProfile, getProfilePhoto, getWinsRecap, ProfileName, RecapTimeZone, setProfilePhoto, updateProfileName } from "./profile";
export type { ProfileDetails, WinsRecap } from "./profile";
export {
  FriendEmail, RespondInput, NEUTRAL_REQUEST_MESSAGE, sendFriendRequest, listFriends,
  respondToFriendRequest, removeFriend, getInbox, inboxCount, respondToInvite,
} from "./friends";
export type { Person, Inbox } from "./friends";

// Authentication-only lookup; never grants access or attaches a credential.
export async function registrationEmailExists(email: string) {
  return (await prisma.user.count({ where: { email: { equals: email, mode: "insensitive" } } })) > 0;
}

export const categorySchema = z.nativeEnum(Category);
export type WinCategory = z.infer<typeof categorySchema>;

// A win is visible to its poster and to friends who accepted a collaboration
// invite on it (docs/specs/wins/collaboration.md).
function visibleTo(userId: string): Prisma.WinWhereInput {
  return { OR: [{ userId }, { collaborators: { some: { userId, status: "ACCEPTED" } } }] };
}

const winInclude = {
  user: { select: { id: true, name: true } },
  collaborators: {
    where: { status: "ACCEPTED" },
    select: { user: { select: { id: true, name: true } } },
    orderBy: { respondedAt: "asc" },
  },
} satisfies Prisma.WinInclude;

type WinRow = Prisma.WinGetPayload<{ include: typeof winInclude }>;

// Only photos uploaded through the photo route are shown. The legacy `photoUrl`
// column is never echoed, so no client-chosen external URL reaches the timeline.
// `with` names everyone else who shares the win; `mine` says who posted it.
function publicWin(win: WinRow, viewerId: string) {
  const { photoBlobKey, photoUrl: _legacy, user, collaborators, userId, ...rest } = win;
  const people = [user, ...collaborators.map((c) => c.user)].filter((p) => p.id !== viewerId);
  return {
    ...rest,
    userId,
    mine: userId === viewerId,
    with: people.map((p) => displayName(p.name)),
    photoUrl: photoBlobKey ? `/api/wins/${encodeURIComponent(win.id)}/photo` : null,
  };
}

export async function listWins(input: {
  userId: string;
  category?: WinCategory;
}) {
  const wins = await prisma.win.findMany({
    where: {
      ...visibleTo(input.userId),
      ...(input.category === undefined ? {} : { category: input.category }),
    },
    include: winInclude,
    orderBy: { createdAt: "desc" },
  });
  return wins.map((win) => publicWin(win, input.userId));
}

export async function getWin(input: { userId: string; id: string }) {
  const win = await prisma.win.findFirst({
    where: { id: input.id, ...visibleTo(input.userId) },
    include: winInclude,
  });
  return win && publicWin(win, input.userId);
}

export async function getWinPhoto(input: { userId: string; id: string }) {
  return prisma.win.findFirst({
    where: { id: input.id, ...visibleTo(input.userId) },
    select: { photoBlobKey: true },
  });
}

export async function attachWinPhoto(input: { userId: string; id: string; photoBlobKey: string }) {
  const result = await prisma.win.updateMany({
    where: { id: input.id, userId: input.userId, photoBlobKey: null },
    data: { photoBlobKey: input.photoBlobKey },
  });
  return result.count === 1;
}

export const CreateWin = z.object({
  reflection: z.string().trim().min(1, "Reflection is required").max(500, "Keep it under 500 characters"),
  category: categorySchema,
  // Location is optional: both coordinates or neither (null counts as absent).
  latitude: z.number().min(-90, "Latitude must be between -90 and 90").max(90, "Latitude must be between -90 and 90").nullish(),
  longitude: z.number().min(-180, "Longitude must be between -180 and 180").max(180, "Longitude must be between -180 and 180").nullish(),
  // Friends to invite as collaborators (docs/specs/wins/collaboration.md).
  tags: z.array(z.string().min(1).max(100)).max(5, "Tag up to 5 friends")
    .refine((ids) => new Set(ids).size === ids.length, "Tag each friend once").optional(),
}).refine((win) => (win.latitude == null) === (win.longitude == null), {
  message: "Send both latitude and longitude, or neither",
  path: ["longitude"],
});

export type CreateWinInput = z.infer<typeof CreateWin>;

export class NotFriendsError extends Error {
  constructor() { super("You can only tag friends"); }
}

// The win and its invites are written in one transaction; any tag that isn't a
// current friend rejects the whole write.
export async function createWin(input: { userId: string } & CreateWinInput) {
  const tags = input.tags ?? [];
  return prisma.$transaction(async (tx) => {
    if (!(await areFriendsWithAll(input.userId, tags, tx))) throw new NotFriendsError();
    const win = await tx.win.create({
      data: {
        userId: input.userId,
        reflection: input.reflection,
        category: input.category,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        collaborators: { create: tags.map((userId) => ({ userId })) },
      },
      include: winInclude,
    });
    return publicWin(win, input.userId);
  });
}

export async function deleteWin(input: { userId: string; id: string }) {
  const result = await prisma.win.deleteMany({
    where: { id: input.id, userId: input.userId },
  });

  return result.count === 1;
}
