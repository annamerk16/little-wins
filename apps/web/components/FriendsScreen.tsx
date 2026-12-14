"use client";

// The /friends screen (docs/specs/friends/friends.md): add by email, the
// Requests inbox (friend requests and collaboration invites), and the friend list.
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { CATEGORY_LABELS, isCategory } from "./category-colors";
import { announceInboxChanged } from "./inbox-events";

type Person = { id: string; name: string; email: string };
type Inbox = {
  friendRequests: { id: string; from: Person; createdAt: string }[];
  invites: { winId: string; from: Person; category: string; reflection: string; createdAt: string }[];
};
type Load<T> = { status: "loading" } | { status: "error" } | { status: "success"; data: T };

const CARD =
  "rounded-[22px] bg-[#fdfdfb] p-5 text-[#1e2b1b] shadow-[0_10px_24px_-10px_rgba(30,43,27,0.25),0_0_0_1px_rgba(30,43,27,0.08)] sm:p-6";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27]";
const PRIMARY = `inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-[#2b4a27] px-5 text-sm font-bold text-white hover:bg-[#1e361b] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`;
const SECONDARY = `inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-[#b7c7af] bg-[#fafcf7] px-4 text-sm font-bold text-[#2b4a27] hover:bg-[#e1ebda] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`;
const H2 = "mb-3 font-display text-xl font-extrabold tracking-[-0.025em] text-[#1e2b1b]";

async function send(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init });
  const body = await response.json().catch(() => null);
  return { response, body } as const;
}

function postJSON(url: string, body: unknown) {
  return send(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

function useLoad<T>(url: string) {
  const [state, setState] = useState<Load<T>>({ status: "loading" });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const request = ++latest.current;
    setState({ status: "loading" });
    try {
      const { response, body } = await send(url);
      if (!response.ok || !body) throw new Error(`Request failed: ${response.status}`);
      if (request === latest.current) setState({ status: "success", data: body as T });
    } catch {
      if (request === latest.current) setState({ status: "error" });
    }
  }, [url]);
  useEffect(() => {
    void reload();
    return () => { latest.current += 1; };
  }, [reload]);
  return [state, reload, setState] as const;
}

function Skeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className={`${CARD} space-y-3 motion-safe:animate-pulse`}>
      <div className="h-5 w-2/3 rounded-full bg-[#eff4eb]" />
      <div className="h-5 w-1/2 rounded-full bg-[#eff4eb]" />
    </div>
  );
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className={`${CARD} space-y-3`}>
      <p className="text-[15px] font-semibold text-red-700">{message}</p>
      <button type="button" className={SECONDARY} onClick={onRetry}>Retry</button>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e4edde] font-display text-lg font-extrabold text-[#284526]">
      {Array.from(name)[0]?.toLocaleUpperCase()}
    </span>
  );
}

export default function FriendsScreen() {
  const [friends, reloadFriends, setFriends] = useLoad<{ friends: Person[] }>("/api/friends");
  const [inbox, reloadInbox, setInbox] = useLoad<Inbox>("/api/inbox");

  return (
    <div className="max-w-[46rem] space-y-7 text-[#1e2b1b]">
      <h1 className="font-display text-[30px] font-extrabold leading-[34px] tracking-[-0.03em]">Friends</h1>
      <AddFriend onSent={() => void reloadFriends()} />
      <section aria-labelledby="requests-heading">
        <h2 id="requests-heading" className={H2}>Requests</h2>
        {inbox.status === "loading" && <Skeleton label="Loading requests" />}
        {inbox.status === "error" && <ErrorCard message="Couldn't load your requests." onRetry={() => void reloadInbox()} />}
        {inbox.status === "success" && (
          <Requests
            inbox={inbox.data}
            onChange={(next, friendAccepted) => {
              setInbox({ status: "success", data: next });
              announceInboxChanged();
              if (friendAccepted) void reloadFriends();
            }}
          />
        )}
      </section>
      <section aria-labelledby="friends-heading">
        <h2 id="friends-heading" className={H2}>Your friends</h2>
        {friends.status === "loading" && <Skeleton label="Loading friends" />}
        {friends.status === "error" && <ErrorCard message="Couldn't load your friends." onRetry={() => void reloadFriends()} />}
        {friends.status === "success" && (
          <FriendList
            friends={friends.data.friends}
            onRemoved={(id) => {
              setFriends({ status: "success", data: { friends: friends.data.friends.filter((f) => f.id !== id) } });
              void reloadInbox(); // pending invites between you were cancelled
              announceInboxChanged();
            }}
          />
        )}
      </section>
    </div>
  );
}

function AddFriend({ onSent }: { onSent: () => void }) {
  const ids = useId();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ message: string; error?: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (!email.trim()) {
      setResult({ message: "Enter an email address.", error: true });
      inputRef.current?.focus();
      return;
    }
    setPending(true);
    setResult(null);
    try {
      const { response, body } = await postJSON("/api/friends/requests", { email });
      if (response.ok) {
        setEmail("");
        setResult({ message: body?.message ?? "Request sent." });
        onSent(); // sending back to someone who asked you makes you friends right away
      } else {
        const message = response.status === 400 && typeof body?.error?.message === "string"
          ? body.error.message
          : "Couldn't send the request. Please try again.";
        setResult({ message, error: true });
        inputRef.current?.focus();
      }
    } catch {
      setResult({ message: "Couldn't send the request. Please try again.", error: true });
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby={`${ids}-heading`}>
      <h2 id={`${ids}-heading`} className={H2}>Add a friend</h2>
      <form onSubmit={submit} noValidate className={`${CARD} space-y-3`}>
        <label htmlFor={`${ids}-email`} className="block text-sm font-bold">Friend&apos;s email</label>
        <div className="flex flex-wrap gap-3">
          <input
            ref={inputRef}
            id={`${ids}-email`}
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (result?.error) setResult(null); }}
            readOnly={pending}
            aria-invalid={result?.error || undefined}
            aria-describedby={`${ids}-result`}
            placeholder="friend@example.com"
            className={`min-h-11 min-w-0 flex-1 rounded-xl border border-[#ced8c9] bg-white px-3.5 text-base ${FOCUS}`}
          />
          <button type="submit" className={PRIMARY} disabled={pending}>{pending ? "Sending…" : "Send request"}</button>
        </div>
        <p id={`${ids}-result`} role={result?.error ? "alert" : "status"} className={`text-sm ${result?.error ? "text-red-700" : "text-[#2b4a27]"}`}>
          {result?.message}
        </p>
      </form>
    </section>
  );
}

function Requests({ inbox, onChange }: { inbox: Inbox; onChange: (next: Inbox, friendAccepted: boolean) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  async function respond(key: string, url: string, accept: boolean, done: string) {
    if (busy) return;
    setBusy(key);
    setErrors(({ [key]: _, ...rest }) => rest);
    try {
      const { response } = await postJSON(url, { action: accept ? "accept" : "decline" });
      // 404: it was withdrawn or already answered elsewhere; drop it either way.
      if (response.status === 204 || response.status === 404) {
        const next = key.startsWith("request:")
          ? { ...inbox, friendRequests: inbox.friendRequests.filter((r) => `request:${r.id}` !== key) }
          : { ...inbox, invites: inbox.invites.filter((i) => `invite:${i.winId}` !== key) };
        setNotice(response.status === 204 ? done : "That request is no longer available.");
        onChange(next, accept && key.startsWith("request:") && response.status === 204);
      } else {
        setErrors((e) => ({ ...e, [key]: "Couldn't respond. Please try again." }));
      }
    } catch {
      setErrors((e) => ({ ...e, [key]: "Couldn't respond. Please try again." }));
    } finally {
      setBusy(null);
    }
  }

  const empty = inbox.friendRequests.length === 0 && inbox.invites.length === 0;
  return (
    <>
      <p role="status" className="sr-only">{notice}</p>
      {empty ? (
        <p className={`${CARD} text-[15px] text-[#556251]`}>No requests right now.</p>
      ) : (
        <ul className={`${CARD} divide-y divide-[#e3e9df] py-1`}>
          {inbox.friendRequests.map((r) => {
            const key = `request:${r.id}`;
            return (
              <li key={key} className="flex flex-wrap items-center gap-3 py-4">
                <Avatar name={r.from.name} />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px]"><strong>{r.from.name}</strong> wants to be friends</p>
                  <p className="truncate text-sm text-[#556251]">{r.from.email}</p>
                  {errors[key] && <p role="alert" className="text-sm text-red-700">{errors[key]}</p>}
                </div>
                <Choice
                  busy={busy === key}
                  disabled={busy !== null}
                  label={`friend request from ${r.from.name}`}
                  onAccept={() => respond(key, `/api/friends/requests/${encodeURIComponent(r.id)}`, true, `You and ${r.from.name} are now friends.`)}
                  onDecline={() => respond(key, `/api/friends/requests/${encodeURIComponent(r.id)}`, false, "Request declined.")}
                />
              </li>
            );
          })}
          {inbox.invites.map((i) => {
            const key = `invite:${i.winId}`;
            const category = isCategory(i.category) ? CATEGORY_LABELS[i.category] : i.category;
            return (
              <li key={key} className="flex flex-wrap items-center gap-3 py-4">
                <Avatar name={i.from.name} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[15px]"><strong>{i.from.name}</strong> tagged you on a {category} win</p>
                  <p className="text-[15px] text-[#1e2b1b]">&ldquo;{i.reflection}&rdquo;</p>
                  <time dateTime={i.createdAt} className="block text-xs text-[#556251]">
                    {new Date(i.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                  </time>
                  {errors[key] && <p role="alert" className="text-sm text-red-700">{errors[key]}</p>}
                </div>
                <Choice
                  busy={busy === key}
                  disabled={busy !== null}
                  label={`collaboration from ${i.from.name}`}
                  acceptText="Accept collaboration"
                  onAccept={() => respond(key, `/api/collaborations/${encodeURIComponent(i.winId)}`, true, `Added to your timeline with ${i.from.name}.`)}
                  onDecline={() => respond(key, `/api/collaborations/${encodeURIComponent(i.winId)}`, false, "Collaboration declined.")}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Choice({ busy, disabled, label, acceptText = "Accept", onAccept, onDecline }: {
  busy: boolean;
  disabled: boolean;
  label: string;
  acceptText?: string;
  onAccept: () => void;
  onDecline: () => void;
}) {
  return (
    <div className="flex gap-2">
      <button type="button" className={PRIMARY} disabled={disabled} aria-label={`${acceptText}: ${label}`} onClick={onAccept}>
        {busy ? "Saving…" : acceptText}
      </button>
      <button type="button" className={SECONDARY} disabled={disabled} aria-label={`Decline ${label}`} onClick={onDecline}>
        Decline
      </button>
    </div>
  );
}

function FriendList({ friends, onRemoved }: { friends: Person[]; onRemoved: (id: string) => void }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [notice, setNotice] = useState("");
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  async function remove(friend: Person) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/friends/${encodeURIComponent(friend.id)}`, { method: "DELETE" });
      if (response.status === 204 || response.status === 404) {
        setConfirming(null);
        setNotice(`${friend.name} removed from your friends.`);
        onRemoved(friend.id);
      } else {
        setError({ id: friend.id, message: "Couldn't remove. Please try again." });
      }
    } catch {
      setError({ id: friend.id, message: "Couldn't remove. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p role="status" className="sr-only">{notice}</p>
      {friends.length === 0 ? (
        <p className={`${CARD} text-[15px] text-[#556251]`}>No friends yet. Add someone by email above.</p>
      ) : (
        <ul className={`${CARD} divide-y divide-[#e3e9df] py-1`}>
          {friends.map((friend) => (
            <li key={friend.id} className="flex flex-wrap items-center gap-3 py-4">
              <Avatar name={friend.name} />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">{friend.name}</p>
                <p className="truncate text-sm text-[#556251]">{friend.email}</p>
                {error?.id === friend.id && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
              </div>
              {confirming === friend.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">Remove {friend.name}?</span>
                  <button ref={confirmRef} type="button" className={`${PRIMARY} bg-red-700 hover:bg-red-800`} disabled={busy} onClick={() => void remove(friend)}>
                    {busy ? "Removing…" : "Remove"}
                  </button>
                  <button type="button" className={SECONDARY} disabled={busy} onClick={() => setConfirming(null)}>Cancel</button>
                </div>
              ) : (
                <button type="button" className={SECONDARY} aria-label={`Remove ${friend.name}`} onClick={() => { setError(null); setConfirming(friend.id); }}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
