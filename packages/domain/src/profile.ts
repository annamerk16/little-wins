import { Category, prisma } from "@project/db";
import { z } from "zod";
import { displayName } from "./friends";

export const ProfileName = z.object({
  name: z.string().trim().min(1, "Enter your name.").refine(
    (name) => Array.from(name).length <= 50,
    "Use 50 characters or fewer for your name.",
  ),
}).strict();

export const RecapTimeZone = z.string().max(100).catch("UTC");

const profileFields = { email: true, name: true, profilePhotoBlobKey: true } as const;

export type ProfileDetails = { name: string; email: string; photoUrl: string | null };

function profileDetails(user: { email: string; name: string | null; profilePhotoBlobKey: string | null }): ProfileDetails {
  return {
    email: user.email,
    name: displayName(user.name),
    photoUrl: user.profilePhotoBlobKey ? "/api/profile/photo" : null,
  };
}

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: profileFields });
  return user && profileDetails(user);
}

export async function updateProfileName(userId: string, name: string) {
  const [user] = await prisma.user.updateManyAndReturn({
    where: { id: userId }, data: { name }, select: profileFields,
  });
  return user && profileDetails(user);
}

export function getProfilePhoto(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, select: { profilePhotoBlobKey: true } });
}

export async function setProfilePhoto(userId: string, profilePhotoBlobKey: string | null) {
  const { count } = await prisma.user.updateMany({ where: { id: userId }, data: { profilePhotoBlobKey } });
  return count === 1;
}

export type WinsRecap = {
  totalWins: number;
  winsThisMonth: number;
  // Collaborative: shared with at least one accepted collaborator. Individual: the rest.
  individualWins: number;
  collaborativeWins: number;
  categories: { category: Category; count: number; percentage: number }[];
};

export async function getWinsRecap(userId: string, timeZone: string, now = new Date()): Promise<WinsRecap> {
  // Counts the user's own wins plus wins they accepted a collaboration on
  // (docs/specs/wins/collaboration.md). Prisma stores createdAt as UTC without a time zone.
  const rows = await prisma.$queryRaw<{ category: Category; total: bigint; monthly: bigint; shared: bigint }[]>`
    WITH zone AS (
      SELECT COALESCE((SELECT name FROM pg_timezone_names WHERE name = ${timeZone}), 'UTC') AS name
    ),
    visible AS (
      SELECT w."category", w."createdAt",
        EXISTS (SELECT 1 FROM "WinCollaborator" c WHERE c."winId" = w."id" AND c."status" = 'ACCEPTED') AS shared
      FROM "Win" w
      WHERE w."userId" = ${userId}
        OR EXISTS (SELECT 1 FROM "WinCollaborator" c
                   WHERE c."winId" = w."id" AND c."userId" = ${userId} AND c."status" = 'ACCEPTED')
    )
    SELECT "category", COUNT(*) AS total, COUNT(*) FILTER (
      WHERE date_trunc('month', "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE zone.name)
          = date_trunc('month', ${now}::timestamptz AT TIME ZONE zone.name)
    ) AS monthly, COUNT(*) FILTER (WHERE shared) AS shared
    FROM visible CROSS JOIN zone
    GROUP BY "category"
  `;
  const sum = (key: "total" | "monthly" | "shared") => rows.reduce((total, row) => total + Number(row[key]), 0);
  const totalWins = sum("total");
  const collaborativeWins = sum("shared");
  const counts = new Map(rows.map(({ category, total }) => [category, Number(total)]));

  return {
    totalWins,
    winsThisMonth: sum("monthly"),
    individualWins: totalWins - collaborativeWins,
    collaborativeWins,
    categories: Object.values(Category).map((category) => {
      const count = counts.get(category) ?? 0;
      return { category, count, percentage: totalWins ? Math.round(count * 100 / totalWins) : 0 };
    }),
  };
}
