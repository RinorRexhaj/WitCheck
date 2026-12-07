"use client";

import { useActionState } from "react";

import { startPilot, type StartState } from "@/app/pilot/actions";

export function StartForm() {
  const [state, action, pending] = useActionState<StartState, FormData>(
    () => startPilot(),
    { error: null },
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <button
        type="submit"
        disabled={pending}
        className="flex h-14 items-center justify-center rounded-[14px] bg-btn text-base font-semibold text-btn-fg disabled:opacity-60"
      >
        {pending ? "Starting…" : "Start the playtest"}
      </button>
      <p role="status" className="min-h-5 text-sm text-muted">
        {state.error ?? ""}
      </p>
    </form>
  );
}
