import type { ReactNode } from "react";

type ScoreHeadlineProps = {
  label: string;
  humans: string;
  ai: string;
  /** Usually the TugOfWarBar for today. */
  children?: ReactNode;
};

/** Humans vs AI, all-time rounds won. Humans in the accent colour. */
export function ScoreHeadline({
  label,
  humans,
  ai,
  children,
}: ScoreHeadlineProps) {
  return (
    <section
      aria-label={label}
      className="flex flex-col gap-3 rounded-2xl border-[1.5px] border-line bg-surface px-4 py-[18px] lg:gap-[18px] lg:rounded-[20px] lg:p-6"
    >
      <p className="text-center text-[11px] font-semibold tracking-[0.08em] text-muted uppercase lg:text-xs">
        {label}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2.5 lg:gap-4">
        <p className="flex flex-col items-start gap-0.5">
          <span className="font-display text-4xl leading-none font-bold text-accent lg:text-[56px]">
            {humans}
          </span>
          <span className="text-[13px] font-semibold text-accent lg:text-[15px]">
            Humans
          </span>
        </p>
        <span
          aria-hidden
          className="pb-[18px] font-display text-2xl text-muted lg:pb-6 lg:text-[32px]"
        >
          –
        </span>
        <p className="flex flex-col items-end gap-0.5">
          <span className="font-display text-4xl leading-none font-bold lg:text-[56px]">
            {ai}
          </span>
          <span className="text-[13px] font-semibold lg:text-[15px]">AI</span>
        </p>
      </div>
      {children ? (
        <div className="border-t border-faint pt-3 lg:pt-3.5">{children}</div>
      ) : null}
    </section>
  );
}
