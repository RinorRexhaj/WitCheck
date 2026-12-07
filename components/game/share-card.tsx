type ShareCardProps = {
  gameNumber: string;
  bossName: string;
  meScore: string;
  aiScore: string;
  /** Solved (true) or missed (false) per round; null renders placeholders. */
  meRounds: (boolean | null)[];
  aiRounds: (boolean | null)[];
  status: string;
  /** The site address, once a domain is chosen. */
  url?: string;
};

function Squares({
  who,
  rounds,
}: {
  who: "Me" | "AI";
  rounds: (boolean | null)[];
}) {
  const text = rounds
    .map(
      (solved, index) =>
        `round ${index + 1} ${solved === null ? "unknown" : solved ? "solved" : "missed"}`,
    )
    .join(", ");
  return (
    <>
      <span className="text-xs font-semibold">{who}</span>
      <span className="sr-only">
        {who}: {text}
      </span>
      {rounds.map((solved, index) => (
        <span
          key={index}
          aria-hidden
          className={`h-7 rounded-md ${
            solved
              ? who === "Me"
                ? "bg-accent" // the human side always uses the accent
                : "bg-ink"
              : "border-[1.5px] border-line"
          }`}
        />
      ))}
    </>
  );
}

/** Spoiler-free result card: filled = solved, outlined = missed (never colour alone). */
export function ShareCard({
  gameNumber,
  bossName,
  meScore,
  aiScore,
  meRounds,
  aiRounds,
  status,
  url,
}: ShareCardProps) {
  return (
    <figure className="flex flex-col gap-3.5 rounded-[20px] border-2 border-line bg-surface p-[22px]">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display font-bold tracking-[0.01em]">
          WitCheck #{gameNumber} · Turing Trap
        </span>
        <span className="text-xs text-muted">vs {bossName}</span>
      </div>
      <p className="font-display text-4xl leading-none font-bold lg:text-[40px]">
        Me <span className="text-accent">{meScore}</span> – AI {aiScore}
      </p>
      <div className="grid grid-cols-[40px_repeat(5,minmax(0,1fr))] items-center gap-1.5">
        <Squares who="Me" rounds={meRounds} />
        <Squares who="AI" rounds={aiRounds} />
      </div>
      <div aria-hidden className="flex gap-3.5 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="flex gap-0.5">
            <span className="size-3 rounded-[3px] bg-accent" />
            <span className="size-3 rounded-[3px] bg-ink" />
          </span>
          filled = solved
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] border-[1.5px] border-line" />
          outlined = missed
        </span>
      </div>
      <figcaption className="flex flex-col gap-1">
        <span className="text-[13px] font-semibold">{status}</span>
        {url ? <span className="text-xs text-muted">{url}</span> : null}
      </figcaption>
    </figure>
  );
}
