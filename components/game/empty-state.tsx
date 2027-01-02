import Link from "next/link";

import { Button } from "@/components/ui/button";

type EmptyStateProps = {
  title: string;
  description: string;
  action?: { href: string; label: string };
};

/** Dashed border, one sentence, one action. Shown instead of rows of zeros. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-card border border-dashed border-dash p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-6">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body font-semibold">{title}</p>
        <p className="text-small text-muted">{description}</p>
      </div>
      {action ? (
        <Button asChild variant="outline" size="sm">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}
