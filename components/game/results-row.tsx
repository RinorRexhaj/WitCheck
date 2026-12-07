"use client";

import { useId, useState } from "react";

type ResultsRowProps = {
  name: string;
  you: string;
  botRuns: string;
  modalWrongAnswer: string;
  rawResponse: string;
  defaultOpen?: boolean;
};

/** Results table row: round, you (Won/Lost in words), bot runs, modal wrong answer, raw response on demand. */
export function ResultsRow({
  name,
  you,
  botRuns,
  modalWrongAnswer,
  rawResponse,
  defaultOpen = false,
}: ResultsRowProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <li className="border-b border-faint last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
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
          {open ? "Hide" : "Show"} the bot&apos;s answer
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
        <pre className="rounded-lg border border-dashed border-dash bg-bg p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-muted">
          {rawResponse}
        </pre>
        <p className="text-[13px]">[PLACEHOLDER] All runs</p>
      </div>
    </li>
  );
}
