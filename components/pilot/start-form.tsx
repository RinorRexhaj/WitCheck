"use client";

import { useActionState } from "react";

import { startPilot, type StartState } from "@/app/pilot/actions";
import { Button } from "@/components/ui/button";

export function StartForm() {
  const [state, action, pending] = useActionState<StartState, FormData>(
    () => startPilot(),
    { error: null },
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Starting…" : "Start the playtest"}
      </Button>
      <p role="status" className="min-h-5 text-small text-muted">
        {state.error ?? ""}
      </p>
    </form>
  );
}
