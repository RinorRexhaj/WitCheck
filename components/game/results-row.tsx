"use client";

import { useId, useState } from "react";

import type { RunsResponse } from "@/lib/contracts/api";

type ResultsRowProps = {
  name: string;
  you: string;
  botRuns: string;
  modalWrongAnswer: string;
  /** The puzzle whose runs load from /api/runs when the row opens. */
  puzzleId: string;
};

const SOURCE_LABELS: Record<RunsResponse["runs"][number]["source"], string> = {
  api_batch: "API run",
  manual_chat: "Tested by hand in a chat app",
  fake: "FAKE development run, no model was called",
};

type Loaded =
  | { state: "idle" | "loading" | "error" }
  | { state: "done"; data: RunsResponse };

/** Results table row: round, you (Won/Lost in words), bot runs, modal wrong answer, raw responses on demand. */
export function ResultsRow({
  name,
  you,
  botRuns,
  modalWrongAnswer,
  puzzleId,
}: ResultsRowProps) {
  const [open, setOpen] = useState(false);
  const [runs, setRuns] = useState<Loaded>({ state: "idle" });
  const panelId = useId();

  async function load() {
    setRuns({ state: "loading" });
    try {
      const response = await fetch(
        `/api/runs?puzzle=${encodeURIComponent(puzzleId)}`,
      );
      if (!response.ok) throw new Error(String(response.status));
      setRuns({ state: "done", data: (await response.json()) as RunsResponse });
    } catch {
      setRuns({ state: "error" });
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && (runs.state === "idle" || runs.state === "error")) void load();
  }

  return (
    <li className="border-b border-faint last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="grid min-h-12 w-full grid-cols-[1fr_56px_72px_28px] items-center gap-2 px-3.5 text-left text-sm lg:grid-cols-[1fr_80px_100px_220px_32px] lg:gap-3 lg:px-[18px] lg:text-[15px]"
      >
        <span>{name}</span>
        <span className="font-semibold">{you}</span>
        <span>{botRuns}</span>
        <span className="hidden text-muted lg:inline">{modalWrongAnswer}</span>
        <span aria-hidden className="text-center text-lg">
          {open ? "−" : "+"}
        </span>
        <span className="sr-only">
          {open ? "Hide" : "Show"} the bot&apos;s answers
        </span>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="flex flex-col gap-2 px-3.5 pb-3 lg:px-[18px] lg:pb-3.5"
      >
        <p className="text-xs text-muted lg:hidden">
          Most common wrong answer:{" "}
          <strong className="text-ink">{modalWrongAnswer}</strong>
        </p>
        {runs.state === "loading" ? (
          <p role="status" className="text-[13px] text-muted">
            Loading the bot&apos;s answers…
          </p>
        ) : null}
        {runs.state === "error" ? (
          <p role="status" className="text-[13px] text-muted">
            Could not load the bot&apos;s answers. Close and open this row to
            try again.
          </p>
        ) : null}
        {runs.state === "done" && runs.data.runs.length === 0 ? (
          <p className="text-[13px] text-muted">No bot runs for this puzzle.</p>
        ) : null}
        {runs.state === "done"
          ? runs.data.runs.map((run, index) => (
              <div
                key={`${run.runIndex}-${run.runAt}`}
                className="flex flex-col gap-1"
              >
                <p className="text-xs text-muted">
                  Run {index + 1} of {runs.data.runs.length} ·{" "}
                  {run.parseStatus === "parsed"
                    ? `answered ${run.parsedAnswer} (${run.isCorrect ? "right" : "wrong"})`
                    : run.parseStatus === "refused"
                      ? "refused (not counted)"
                      : "no clear answer (not counted)"}{" "}
                  · {SOURCE_LABELS[run.source]} · {run.runAt.slice(0, 10)}
                </p>
                <pre className="max-h-64 overflow-auto rounded-lg border border-dashed border-dash bg-bg p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-muted">
                  {run.rawResponse}
                </pre>
              </div>
            ))
          : null}
      </div>
    </li>
  );
}
