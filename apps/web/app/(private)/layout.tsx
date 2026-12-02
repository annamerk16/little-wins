import { headers } from "next/headers";
import { requireUserId } from "#auth";
import SignOutButton from "../../components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  // Set by middleware.ts; requireUserId still allowlists it before redirecting.
  await requireUserId((await headers()).get("x-return-path") ?? "/");
  return <><div className="mb-6 flex justify-end"><SignOutButton /></div>{children}</>;
}
