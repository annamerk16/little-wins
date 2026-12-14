import { headers } from "next/headers";
import { requireUserId } from "#auth";

export const dynamic = "force-dynamic";

// Sign-out lives in the sidebar on the app screens and in the sandbox layout.
export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  // Set by middleware.ts; requireUserId still allowlists it before redirecting.
  await requireUserId((await headers()).get("x-return-path") ?? "/");
  return children;
}
