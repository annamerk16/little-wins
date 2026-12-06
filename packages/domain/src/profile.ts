import { Category, prisma } from "@project/db";
import { z } from "zod";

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
    name: user.name?.trim() || "Little Wins user",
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
  categories: { category: Category; count: number; percentage: number }[];
};

export async function getWinsRecap(userId: string, timeZone: string, now = new Date()): Promise<WinsRecap> {
  // Prisma stores createdAt as a UTC timestamp without a time zone.
  const rows = await prisma.$queryRaw<{ category: Category; total: bigint; monthly: bigint }[]>`
    WITH zone AS (
      SELECT COALESCE((SELECT name FROM pg_timezone_names WHERE name = ${timeZone}), 'UTC') AS name
    )
    SELECT "category", COUNT(*) AS total, COUNT(*) FILTER (
      WHERE date_trunc('month', "createdAt" AT TIME ZONE 'UTC' AT TIME ZONE zone.name)
          = date_trunc('month', ${now}::timestamptz AT TIME ZONE zone.name)
    ) AS monthly
    FROM "Win" CROSS JOIN zone
    WHERE "userId" = ${userId}
    GROUP BY "category"
  `;
  const totalWins = rows.reduce((total, row) => total + Number(row.total), 0);
  const winsThisMonth = rows.reduce((total, row) => total + Number(row.monthly), 0);
  const counts = new Map(rows.map(({ category, total }) => [category, Number(total)]));

  return {
    totalWins,
    winsThisMonth,
    categories: Object.values(Category).map((category) => {
      const count = counts.get(category) ?? 0;
      return { category, count, percentage: totalWins ? Math.round(count * 100 / totalWins) : 0 };
    }),
  };
}
