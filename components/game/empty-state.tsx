import Link from "next/link";

type EmptyStateProps = {
  title: string;
  description: string;
  action?: { href: string; label: string };
};

/** Dashed border, one sentence, one action. Shown instead of rows of zeros. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-dash px-4 py-[18px] text-center lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-3 lg:rounded-[14px] lg:p-[22px] lg:text-left">
      <div className="flex flex-col gap-1.5 lg:gap-1">
        <p className="text-[15px] font-semibold lg:text-base">{title}</p>
        <p className="text-[13px] leading-[1.45] text-muted lg:text-sm">
          {description}
        </p>
      </div>
      {action ? (
        <Link
          href={action.href}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-ink"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
