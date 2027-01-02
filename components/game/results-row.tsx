"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { RunsResponse } from "@/lib/contracts/api";
import { formatRecordDate } from "@/lib/time";

import { OptionKey } from "./option-badge";

type ResultsRowProps = {
  /** The round on its tile: "R1", or "×2" for the last one. */
  tile: string;
  name: string;
  won: boolean;
  /** What the round was worth. */
  points: number;
  /** In words, e.g. "boss right in 0 of 3 runs". */
  botRuns: string;
  /** Null when the boss had no usual wrong answer. */
  modalWrongAnswer: ReactNode;
  /** Option key → the number the player saw (1–3), for the run lines. */
  optionNumbers: Record<string, number>;
  /** What was asked, your answer and the right one, shown when open. */
  detail: {
    prompt: string;
    yours: ReactNode;
    correct: ReactNode;
    /** "Puzzle idea by …" for a player's suggestion. */
    credit: string | null;
    /** The /feedback link for reporting a problem with this puzzle. */
    reportHref: string;
  };
  /** The puzzle whose runs load from /api/runs when the row opens. */
  puzzleId: string;
  /** Starts open; the boss's answers then load when asked for. */
  defaultOpen?: boolean;
};

const SOURCE_LABELS: Record<RunsResponse["runs"][number]["source"], string> = {
  api_batch: "API run",
  manual_chat: "Tested by hand in a chat app",
  fake: "FAKE development run, no model was called",
};

type Loaded =
  | { state: "idle" | "loading" | "error" }
  | { state: "done"; data: RunsResponse };

/** One round: won or lost in words, the boss's runs, and its raw answers on demand. */
export function ResultsRow({
  tile,
  name,
  won,
  points,
  botRuns,
  modalWrongAnswer,
  optionNumbers,
  detail,
  puzzleId,
  defaultOpen = false,
}: ResultsRowProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [runs, setRuns] = useState<Loaded>({ state: "idle" });
  const panelId = useId();

  const repliesRef = useRef<HTMLDivElement>(null);
  /** The button that loads them goes away once they are here. */
  const focusReplies = useRef(false);
  useEffect(() => {
    if (runs.state !== "done" || !focusReplies.current) return;
    focusReplies.current = false;
    repliesRef.current?.focus();
  }, [runs.state]);

  async function load(fromButton = false) {
    focusReplies.current = fromButton;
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
    <li
      className={`overflow-hidden rounded-card border bg-surface ${open ? "border-accent" : "border-line"}`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-[90ms] hover:bg-raised focus-visible:-outline-offset-2 sm:gap-4 sm:px-4"
      >
        <span
          aria-hidden
          className={`flex size-8 shrink-0 items-center justify-center rounded-small font-mono text-eyebrow font-semibold ${won ? "bg-btn text-btn-fg" : "border border-control text-ink"}`}
        >
          {tile}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-small font-semibold">{name}</span>
          <span className="text-small text-muted">
            <span className={won ? "text-accent" : "text-ink"}>
              {won ? `You won, +${points}` : "You lost"}
            </span>{" "}
            · {botRuns}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          size={20}
          className={`shrink-0 text-muted ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="flex flex-col gap-3 border-t border-line bg-sunken px-3 py-3 sm:px-4"
      >
        <div className="flex flex-col gap-1 text-small">
          <p className="font-semibold">{detail.prompt}</p>
          <p>
            <span className="text-muted">Your answer: </span>
            {detail.yours}
            {won ? " (right)" : ""}
          </p>
          {won ? null : (
            <p>
              <span className="text-muted">Correct answer: </span>
              {detail.correct}
            </p>
          )}
          {modalWrongAnswer === null ? null : (
            <p>
              <span className="text-muted">
                The boss&apos;s usual wrong answer:{" "}
              </span>
              {modalWrongAnswer}
            </p>
          )}
          {detail.credit ? (
            <p className="text-muted">Puzzle idea by {detail.credit}</p>
          ) : null}
        </div>
        {runs.state === "loading" ? (
          <p role="status" className="text-small text-muted">
            Loading the boss&apos;s answers…
          </p>
        ) : null}
        {runs.state === "error" ? (
          <p role="status" className="text-small text-muted">
            Could not load the boss&apos;s answers.
          </p>
        ) : null}
        {/* Stays while it loads, so a keyboard keeps its place; the replies
            then take the focus (load). */}
        {runs.state !== "done" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            aria-disabled={runs.state === "loading"}
            onClick={() => {
              if (runs.state !== "loading") void load(true);
            }}
          >
            {runs.state === "error" ? "Try again" : "Show the boss's answers"}
          </Button>
        ) : null}
        {runs.state === "done" ? (
          <div
            ref={repliesRef}
            tabIndex={-1}
            role="group"
            aria-label="The boss's answers"
            className="flex flex-col gap-3 outline-none"
          >
            {runs.data.runs.length === 0 ? (
              <p className="text-small text-muted">
                No bot runs for this puzzle.
              </p>
            ) : null}
            {runs.data.runs.map((run, index) => (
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
                  className={`text-eyebrow ${run.source === "fake" ? "font-semibold text-ink" : "text-muted"}`}
                >
                  {SOURCE_LABELS[run.source]} · {formatRecordDate(run.runAt)}
                </p>
                <pre className="max-h-64 overflow-auto rounded-tile border border-line bg-field p-3 font-mono text-eyebrow leading-relaxed whitespace-pre-wrap text-muted">
                  {run.rawResponse}
                </pre>
              </div>
            ))}
          </div>
        ) : null}
        <Link
          href={detail.reportHref}
          className="inline-flex min-h-11 items-center self-start text-small text-muted underline underline-offset-4"
        >
          Report a problem with this puzzle
        </Link>
      </div>
    </li>
  );
}
