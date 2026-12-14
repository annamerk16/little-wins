"use client";

import type { ProfileDetails, WinsRecap } from "#domain";
import Link from "next/link";
import { CATEGORY_COLORS } from "./category-colors";
import { Suspense, use, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27]";
const primary = `inline-flex min-h-11 items-center justify-center rounded-full bg-[#2b4a27] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1e361b] disabled:bg-[#ebf0e8] disabled:text-[#52644f] ${focus}`;
const secondary = `inline-flex min-h-11 items-center justify-center rounded-full border border-[#b7c7af] bg-[#fafcf7] px-4 text-sm font-bold text-[#2b4a27] transition-colors hover:bg-[#e1ebda] ${focus}`;
const textButton = `min-h-11 rounded-lg px-2 text-sm font-semibold text-[#455841] underline-offset-4 hover:underline disabled:opacity-50 ${focus}`;
const field = `mt-1.5 block w-full rounded-xl border border-[#ced8c9] bg-white px-3.5 py-2.5 text-base ${focus}`;
const surface = "rounded-[22px] border border-[#dce5d7] bg-[#fdfdfb] p-4 @min-[30rem]:p-6";
const accountFields = "grid grid-cols-2 gap-3 sm:gap-4";
type RecapCategory = WinsRecap["categories"][number]["category"];

// Same colors as the map, so a category looks the same everywhere.
const categoryColors: Record<RecapCategory, string> = CATEGORY_COLORS;

class ProfileRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function profileRequest(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw new ProfileRequestError(error?.message ?? "The request failed. Please try again.", response.status);
  }
  return response;
}

async function profileFetch<T>(url: string, options?: RequestInit): Promise<T> {
  return (await profileRequest(url, options)).json();
}

function messageFor(error: unknown) {
  return error instanceof ProfileRequestError ? error.message : "Something went wrong. Please try again.";
}

type SectionResult<T> = { data: T } | { error: string };

function SectionContent<T>({ request, render, retry }: {
  request: Promise<SectionResult<T>>;
  render: (data: T) => ReactNode;
  retry: () => void;
}) {
  const result = use(request);
  if ("data" in result) return render(result.data);
  return (
    <div className="rounded-2xl bg-[#f1f4ed] p-4">
      <p role="alert" className="mb-3 text-sm">{result.error}</p>
      <button type="button" className={secondary} onClick={retry}>Try again</button>
    </div>
  );
}

function ProfileSection<T>({ title, load, render, skeleton }: {
  title: string;
  load: (signal: AbortSignal) => Promise<T>;
  render: (data: T) => ReactNode;
  skeleton: ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const [request, setRequest] = useState<Promise<SectionResult<T>> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setRequest(load(controller.signal).then((data) => ({ data }), (error) => ({ error: messageFor(error) })));
    return () => controller.abort();
  }, [attempt, load]);

  function retry() {
    setRequest(null);
    setAttempt((value) => value + 1);
  }

  const loading = (
    <div role="status" aria-label={`Loading ${title.toLowerCase()}`} className={`${surface} space-y-4 motion-safe:animate-pulse`}>
      {skeleton}
    </div>
  );

  return (
    <section aria-label={title}>
      <h2 className="mb-3 font-display text-xl font-extrabold tracking-[-0.025em]">{title}</h2>
      <Suspense fallback={loading}>
        {request ? <SectionContent request={request} render={render} retry={retry} /> : loading}
      </Suspense>
    </section>
  );
}

function loadProfile(signal: AbortSignal) {
  return profileFetch<ProfileDetails>("/api/profile", { signal });
}

function loadRecap(signal: AbortSignal) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
  return profileFetch<WinsRecap>(`/api/profile/recap?${new URLSearchParams({ timeZone })}`, { signal });
}

export default function ProfileScreen() {
  return (
    <div className="@container max-w-[46rem] space-y-6 text-[#1e2b1b] sm:space-y-7">
      <h1 className="font-display text-[30px] font-extrabold leading-[34px] tracking-[-0.03em]">Profile</h1>
      <ProfileSection title="Account details" load={loadProfile} render={(profile) => <ProfileEditor initialProfile={profile} />} skeleton={(
        <>
          <div className="flex items-center gap-4">
            <div className="size-16 rounded-full bg-[#dce9d6]" />
            <div className="h-5 w-28 rounded-full bg-[#eff4eb]" />
          </div>
          <div className={accountFields}>
            <div className="space-y-3">
              <div className="h-11 rounded-xl bg-[#eff4eb]" />
              <div className="h-10 w-24 rounded-full bg-[#eff4eb]" />
            </div>
            <div className="h-11 rounded-xl bg-[#eff4eb]" />
          </div>
        </>
      )} />
      <ProfileSection title="Wins recap" load={loadRecap} render={(recap) => <Recap recap={recap} />} skeleton={(
        <>
          <div className="h-16 rounded-xl bg-[#eff4eb]" />
          <div className="grid items-center gap-4 @min-[30rem]:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="mx-auto size-44 rounded-full border-[24px] border-[#eff4eb]" />
            <div className="space-y-4">
              {[0, 1, 2, 3].map((row) => <div key={row} className="h-5 rounded-full bg-[#eff4eb]" />)}
            </div>
          </div>
        </>
      )} />
    </div>
  );
}

function ProfileEditor({ initialProfile }: { initialProfile: ProfileDetails }) {
  const [profile, setProfile] = useState(initialProfile);
  const [name, setName] = useState(initialProfile.name);
  const [photoRevision, setPhotoRevision] = useState(0);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [pending, setPending] = useState<"name" | "upload" | "remove" | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean; field?: "name" } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  function retryPhoto() {
    setPhotoFailed(false);
    setPhotoRevision((revision) => revision + 1);
  }

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || name === profile.name) return;
    setFeedback(null);
    setPending("name");
    try {
      const updated = await profileFetch<ProfileDetails>("/api/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }),
      });
      setProfile(updated);
      setName(updated.name);
      setFeedback({ message: "Name saved." });
    } catch (error) {
      const field = error instanceof ProfileRequestError && error.status === 400 ? "name" : undefined;
      setFeedback({ message: messageFor(error), error: true, field });
      if (field) nameInput.current?.focus();
    } finally {
      setPending(null);
    }
  }

  async function updatePhoto(file?: File) {
    if (pending) return;
    setFeedback(null);
    setPending(file ? "upload" : "remove");
    try {
      const body = new FormData();
      if (file) body.set("photo", file);
      await profileRequest("/api/profile/photo", file ? { method: "PUT", body } : { method: "DELETE" });
      setProfile((previous) => ({ ...previous, photoUrl: file ? "/api/profile/photo" : null }));
      retryPhoto();
      setFeedback({ message: file ? "Profile picture saved." : "Profile picture removed." });
      if (!file) uploadButton.current?.focus();
    } catch (error) {
      setFeedback({ message: messageFor(error), error: true });
    } finally {
      setPending(null);
    }
  }

  const showPhoto = profile.photoUrl && !photoFailed && pending !== "remove";
  const initial = Array.from(profile.name)[0]?.toLocaleUpperCase();

  return (
    <div className={surface}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 border-b border-[#e3e9df] pb-4 @min-[30rem]:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div className="relative row-span-2 grid size-16 @min-[30rem]:row-span-1 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e4edde] font-display text-3xl font-extrabold leading-none text-[#284526]">
          {showPhoto ? (
            // The authenticated image must be fetched directly by the browser.
            // eslint-disable-next-line @next/next/no-img-element
            <img key={photoRevision} src={`${profile.photoUrl}?v=${photoRevision}`} alt="Profile picture" className="absolute inset-0 size-full object-cover" onError={() => setPhotoFailed(true)} />
          ) : <span aria-hidden="true">{initial}</span>}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold">Profile picture</p>
          <p className="mt-1 text-xs text-[#50634d]">JPEG or PNG, up to 5 MiB.</p>
          {photoFailed && pending !== "remove" && (
            <div className="flex flex-wrap items-center gap-x-1">
              <p className="text-sm text-[#803820]" role="alert">Picture unavailable.</p>
              <button type="button" className={textButton} onClick={retryPhoto}>Retry picture</button>
            </div>
          )}
        </div>
        <div className="col-start-2 flex flex-wrap items-center gap-x-1 @min-[30rem]:col-start-3">
          <input ref={fileInput} type="file" accept="image/jpeg,image/png" hidden onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void updatePhoto(file);
          }} />
          <button ref={uploadButton} type="button" className={`${secondary} aria-disabled:opacity-50`} aria-disabled={pending !== null} onClick={() => {
            if (!pending) fileInput.current?.click();
          }}>
            {pending === "upload" ? "Uploading…" : profile.photoUrl ? "Change picture" : "Upload picture"}
          </button>
          {profile.photoUrl && (
            <button type="button" className={textButton} disabled={pending !== null} onClick={() => void updatePhoto()}>
              {pending === "remove" ? "Removing…" : "Remove picture"}
            </button>
          )}
        </div>
      </div>

      <form className="mt-4" onSubmit={saveName}>
        <div className={accountFields}>
          <div className="col-start-1 row-start-1 min-w-0">
            <label htmlFor="profile-name" className="block text-sm font-bold">Name</label>
            <input ref={nameInput} id="profile-name" className={field} autoComplete="name" value={name}
              readOnly={pending === "name"} aria-invalid={feedback?.field === "name" || undefined}
              aria-describedby={feedback?.field === "name" ? "profile-feedback" : undefined}
              onChange={(event) => {
                setName(event.target.value);
                if (feedback?.field === "name") setFeedback(null);
              }} />
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <button type="submit" className={primary} disabled={pending !== null || name === profile.name}>
                {pending === "name" ? "Saving…" : "Save name"}
              </button>
              <div className="text-sm">
                <div role="status" className="text-[#2b4a27]">{pending === null && !feedback?.error ? feedback?.message : null}</div>
                <div role="alert" id="profile-feedback" className="text-[#803820]">{feedback?.error ? feedback.message : null}</div>
              </div>
            </div>
          </div>
          <div className="col-start-2 row-start-1 min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <label htmlFor="profile-email" className="text-sm font-bold">Email</label>
              <span className="text-xs text-[#50634d]">Read-only</span>
            </div>
            <input id="profile-email" className={`${field} read-only:bg-[#f1f4ed] read-only:text-[#455841]`} type="email" value={profile.email} readOnly title={profile.email} />
          </div>
        </div>
      </form>
    </div>
  );
}

function Recap({ recap }: { recap: WinsRecap }) {
  return (
    <div className={surface}>
      <dl className="grid grid-cols-2 divide-x divide-[#d5e2cf] rounded-xl bg-[#edf3e9] px-3 py-3 @min-[30rem]:px-5">
        <div className="flex flex-col-reverse gap-1 pr-2 @min-[30rem]:flex-row-reverse @min-[30rem]:items-baseline @min-[30rem]:justify-end @min-[30rem]:gap-3">
          <dt className="text-sm font-semibold text-[#50634d]">Total wins</dt>
          <dd className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#284526]">{recap.totalWins}</dd>
        </div>
        <div className="flex flex-col-reverse gap-1 pl-3 @min-[30rem]:flex-row-reverse @min-[30rem]:items-baseline @min-[30rem]:justify-end @min-[30rem]:gap-3 @min-[30rem]:pl-5">
          <dt className="text-sm font-semibold text-[#50634d]">Wins this month</dt>
          <dd className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#284526]">{recap.winsThisMonth}</dd>
        </div>
      </dl>
      {/* Individual vs. shared with friends (docs/specs/wins/collaboration.md). */}
      <dl className="mt-3 grid grid-cols-2 divide-x divide-[#d5e2cf] rounded-xl bg-[#f6f0f3] px-3 py-3 @min-[30rem]:px-5">
        <div className="flex flex-col-reverse gap-1 pr-2 @min-[30rem]:flex-row-reverse @min-[30rem]:items-baseline @min-[30rem]:justify-end @min-[30rem]:gap-3">
          <dt className="text-sm font-semibold text-[#50634d]">Individual</dt>
          <dd className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#284526]">{recap.individualWins}</dd>
        </div>
        <div className="flex flex-col-reverse gap-1 pl-3 @min-[30rem]:flex-row-reverse @min-[30rem]:items-baseline @min-[30rem]:justify-end @min-[30rem]:gap-3 @min-[30rem]:pl-5">
          <dt className="text-sm font-semibold text-[#50634d]">Collaborative</dt>
          <dd className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#284526]">{recap.collaborativeWins}</dd>
        </div>
      </dl>
      <div className="mt-5">
        <h3 className="mb-2 text-sm font-bold">All-time wins by category</h3>
        <CategoryChart recap={recap} />
        {recap.totalWins === 0 && <Link href="/timeline" className={`${secondary} mt-4`}>Go to Timeline to log a win</Link>}
      </div>
    </div>
  );
}

function CategoryChart({ recap }: { recap: WinsRecap }) {
  const [selected, setSelected] = useState<RecapCategory | null>(null);
  const [hovered, setHovered] = useState<RecapCategory | null>(null);
  const activeCategory = hovered ?? selected;
  const active = recap.categories.find(({ category }) => category === activeCategory);

  // Use exact counts for angles so independently rounded labels don't leave a gap.
  let start = 0;
  const slices = recap.categories.filter(({ count }) => count > 0).map(({ category, count }) => {
    const share = count / recap.totalWins;
    const slice = { category, share, start };
    start += share;
    return slice;
  });

  function toggle(category: RecapCategory) {
    setHovered(null);
    setSelected((current) => current === category ? null : category);
  }

  return (
    <div className="grid items-center gap-3 @min-[30rem]:grid-cols-[12rem_minmax(0,1fr)] @min-[30rem]:gap-6">
      <div aria-hidden="true" className="relative mx-auto grid size-44 place-items-center @min-[30rem]:size-48">
        <svg viewBox="0 0 176 176" className="absolute inset-0 size-full" fill="none">
          <circle cx="88" cy="88" r="72" stroke="#e7eee3" strokeWidth="24" />
          {slices.map(({ category, share, start }) => (
            <circle key={category} cx="88" cy="88" r="72" pathLength="1" transform="rotate(-90 88 88)"
              stroke={categoryColors[category]} strokeWidth="24" strokeDasharray={`${share} 1`} strokeDashoffset={-start}
              opacity={activeCategory && activeCategory !== category ? 0.3 : 1}
              className="cursor-pointer transition-opacity motion-reduce:transition-none"
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(category); }}
              onPointerLeave={() => setHovered(null)} onClick={() => toggle(category)} />
          ))}
        </svg>
        <div className="pointer-events-none relative flex flex-col items-center gap-1 text-center">
          {active && <strong className="font-display text-3xl leading-none text-[#284526] tabular-nums">{active.percentage}%</strong>}
          <span className="text-sm font-semibold text-[#50634d]">
            {active ? <span className="capitalize">{active.category.toLowerCase()}</span> : recap.totalWins ? "All categories" : "No wins yet"}
          </span>
        </div>
      </div>
      <ul aria-label="Win categories" className="space-y-1">
        {recap.categories.map(({ category, count, percentage }) => (
          <li key={category}>
            <button type="button" aria-pressed={selected === category}
              className={`grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_2.75rem] items-center gap-2 rounded-xl border border-transparent px-2.5 py-2 text-left text-sm transition-colors hover:bg-[#eff4eb] aria-pressed:border-[#cbdcc4] aria-pressed:bg-[#e8f0e4] ${focus}`}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(category); }}
              onPointerLeave={() => setHovered(null)} onClick={() => toggle(category)}>
              <span className="flex items-center gap-2 font-semibold capitalize">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: categoryColors[category] }} />
                {category.toLowerCase()}
              </span>
              <span className="text-right text-[#455841] tabular-nums">{count} {count === 1 ? "win" : "wins"}</span>
              <span className="text-right font-bold text-[#2b4a27] tabular-nums">{percentage}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
