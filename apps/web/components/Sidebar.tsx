"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { INBOX_CHANGED } from "./inbox-events";
import SignOutButton from "./SignOutButton";

const LINKS = [
  { href: "/timeline", label: "Timeline" },
  { href: "/map", label: "Map" },
  { href: "/profile", label: "Profile" },
  { href: "/friends", label: "Friends" },
];

// Pending friend requests + collaboration invites, refreshed on each navigation
// and whenever the Friends screen answers one (docs/specs/friends/friends.md).
function useInboxCount(pathname: string) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      fetch("/api/inbox/count", { cache: "no-store", signal: controller.signal })
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => { if (typeof body?.count === "number") setCount(body.count); })
        .catch(() => {}); // the badge is a hint; the Friends page shows its own errors
    };
    load();
    window.addEventListener(INBOX_CHANGED, load);
    return () => {
      controller.abort();
      window.removeEventListener(INBOX_CHANGED, load);
    };
  }, [pathname]);
  return count;
}

const ITEM =
  "flex min-h-11 items-center rounded-full px-3 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27] sm:px-4";

export default function Sidebar() {
  const pathname = usePathname();
  const inboxCount = useInboxCount(pathname);

  return (
    <div className="rounded-[22px] bg-[#fdfdfb] p-2 text-[#1e2b1b] shadow-[0_10px_24px_-10px_rgba(30,43,27,0.25),0_0_0_1px_rgba(30,43,27,0.08)] sm:p-3">
      <p className="hidden px-4 pb-3 pt-2 font-display text-xl font-extrabold tracking-[-0.03em] sm:block">
        Little Wins
      </p>
      <div className="flex items-start gap-1 overflow-x-auto sm:flex-col">
        <nav aria-label="Main" className="shrink-0 sm:w-full">
          <ul className="flex gap-1 sm:flex-col">
            {LINKS.map(({ href, label }) => {
              const current = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href} className="shrink-0">
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={`${ITEM} ${current ? "bg-[#2b4a27] text-white" : "text-[#2b4a27] hover:bg-[#e9f0e2]"}`}
                  >
                    {label}
                    {href === "/friends" && inboxCount > 0 && (
                      <>
                        <span
                          aria-hidden="true"
                          className={`ml-2 inline-grid min-w-5 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
                            current ? "bg-white text-[#2b4a27]" : "bg-[#ee7fac] text-[#1e2b1b]"
                          }`}
                        >
                          {inboxCount}
                        </span>
                        <span className="sr-only">, {inboxCount} pending</span>
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {/* Last item: after a divider on wide screens, at the end of the bar on narrow ones. */}
        <div className="ml-auto shrink-0 sm:ml-0 sm:mt-2 sm:w-full sm:border-t sm:border-[#e3e9df] sm:pt-2">
          <SignOutButton
            className={`${ITEM} w-full cursor-pointer text-[#556251] hover:bg-[#e9f0e2] hover:text-[#2b4a27] disabled:opacity-60`}
          />
        </div>
      </div>
    </div>
  );
}
