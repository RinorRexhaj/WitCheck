"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";

import type { RunsResponse } from "@/lib/contracts/api";
import { formatRecordDate } from "@/lib/time";

import { OptionKey } from "./option-badge";

type ResultsRowProps = {
  name: string;
  you: string;
  botRuns: string;
  /** The same in words for screen readers, e.g. "boss right in 0 of 3 runs". */
  botRunsLabel: string;
  modalWrongAnswer: ReactNode;
  /** Option key → the number the player saw (1–3), for the run lines. */
  optionNumbers: Record<string, number>;
  /** What was asked, your answer and the right one, shown when open. */
  detail: {
    prompt: string;
    yours: ReactNode;
    correct: ReactNode;
    won: boolean;
    /** "Puzzle idea by …" for a player's suggestion. */
    credit: string | null;
    /** The /feedback link for reporting a problem with this puzzle. */
    reportHref: string;
  };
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
  botRunsLabel,
  modalWrongAnswer,
  optionNumbers,
  detail,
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
        className="grid min-h-12 w-full grid-cols-[1fr_56px_72px_28px] items-center gap-2 px-3.5 text-left text-sm lg:grid-cols-[minmax(170px,1.3fr)_72px_88px_minmax(0,1fr)_32px] lg:gap-3 lg:px-[18px] lg:text-body"
      >
        <span>{name}</span>
        <span className="font-semibold">
          <span className="sr-only">, you: </span>
          {you}
        </span>
        <span>
          <span aria-hidden>{botRuns}</span>
          <span className="sr-only">, {botRunsLabel}</span>
        </span>
        <span className="hidden min-w-0 text-muted lg:inline">
          <span className="sr-only">, its usual wrong answer: </span>
          {modalWrongAnswer}
        </span>
        <span aria-hidden className="text-center text-lg">
          {open ? "−" : "+"}
        </span>
        <span className="sr-only">
          {open ? "Hide" : "Show"} the boss&apos;s answers
        </span>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="flex flex-col gap-2 px-3.5 pb-3 lg:px-[18px] lg:pb-3.5"
      >
        <div className="flex flex-col gap-1 rounded-tile bg-bg p-3 text-sm">
          <p className="line-clamp-2 font-semibold">{detail.prompt}</p>
          <p>
            <span className="text-muted">Your answer: </span>
            {detail.yours}
            {detail.won ? " (right)" : ""}
          </p>
          {detail.won ? null : (
            <p>
              <span className="text-muted">Correct answer: </span>
              {detail.correct}
            </p>
          )}
          {detail.credit ? (
            <p className="text-muted">Puzzle idea by {detail.credit}</p>
          ) : null}
          <p>
            <Link
              href={detail.reportHref}
              className="inline-flex min-h-11 items-center text-muted underline"
            >
              Report a problem with this puzzle
            </Link>
          </p>
        </div>
        <p className="text-xs text-muted lg:hidden">
          Most common wrong answer:{" "}
          <strong className="text-ink">{modalWrongAnswer}</strong>
        </p>
        {runs.state === "loading" ? (
          <p role="status" className="text-small text-muted">
            Loading the boss&apos;s answers…
          </p>
        ) : null}
        {runs.state === "error" ? (
          <p role="status" className="text-small text-muted">
            Could not load the boss&apos;s answers. Close and open this row to
            try again.
          </p>
        ) : null}
        {runs.state === "done" && runs.data.runs.length === 0 ? (
          <p className="text-small text-muted">No bot runs for this puzzle.</p>
        ) : null}
        {runs.state === "done"
          ? runs.data.runs.map((run, index) => (
              <div
                key={`${run.runIndex}-${run.runAt}`}
                className="flex flex-col gap-1"
              >
                <p className="text-small">
                  <span className="text-muted">
                    Run {index + 1} of {runs.data.runs.length} ·{" "}
                  </span>
                  <strong className="font-semibold">
                    {run.parseStatus === "parsed" ? (
                      <>
                        <OptionKey
                          number={
                            optionNumbers[run.parsedAnswer ?? ""] ??
                            run.parsedAnswer ??
                            "?"
                          }
                        />{" "}
                        {run.isCorrect ? "right" : "wrong"}
                      </>
                    ) : run.parseStatus === "refused" ? (
                      "refused (not counted)"
                    ) : (
                      "no clear answer (not counted)"
                    )}
                  </strong>
                </p>
                <p
                  className={`text-xs ${run.source === "fake" ? "font-semibold text-ink" : "text-muted"}`}
                >
                  {SOURCE_LABELS[run.source]} · {formatRecordDate(run.runAt)}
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
