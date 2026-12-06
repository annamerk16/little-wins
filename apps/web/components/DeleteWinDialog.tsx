"use client";

import { useId, useRef, useState } from "react";

type Props = {
  winText: string;
  onConfirm: () => Promise<void> | void;
};

export default function DeleteWinDialog({ winText, onConfirm }: Props) {
  // Unique per instance: the timeline renders one dialog per card.
  const ids = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    setError(null);
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      close();
    } catch {
      setError("Couldn't delete this win. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="cursor-pointer min-h-9 rounded-full px-3 text-sm font-semibold text-[#556251] underline underline-offset-[3px] hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27]"
      >
        Delete
        <span className="sr-only"> win: {winText}</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${ids}-title`}
        aria-describedby={`${ids}-desc`}
        onCancel={(event) => { if (pending) event.preventDefault(); }}
        className="m-auto w-full max-w-md rounded-[22px] bg-[#fdfdfb] p-7 text-[#1e2b1b] shadow-[0_30px_60px_-20px_rgba(30,43,27,0.35)] backdrop:bg-[#1e2b1b]/45"
      >
        <h2 id={`${ids}-title`} className="font-display text-2xl font-extrabold tracking-[-0.02em]">
          Delete this win?
        </h2>
        <p id={`${ids}-desc`} className="mt-2 text-[15px] text-[#556251]">
          “{winText}” will be permanently deleted.
        </p>

        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            autoFocus
            onClick={close}
            disabled={pending}
            className="cursor-pointer min-h-11 rounded-full px-5 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b4a27]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={pending}
            className="cursor-pointer min-h-11 rounded-full bg-red-700 px-5 font-bold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            {pending ? "Deleting…" : "Delete"}
          </button>
        </div>
      </dialog>
    </>
  );
}