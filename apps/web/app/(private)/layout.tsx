import { headers } from "next/headers";
import { requireUserId } from "#auth";
import SignOutButton from "../../components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  // Set by middleware.ts; requireUserId still allowlists it before redirecting.
  await requireUserId((await headers()).get("x-return-path") ?? "/");
  // Same widening as the (app) layout, so the button lines up with the content's right edge.
  return (
    <>
      <div className="relative left-1/2 mb-6 flex w-[min(64rem,calc(100vw-2rem))] -translate-x-1/2 justify-end">
        <SignOutButton />
      </div>
      {children}
    </>
  );
}
