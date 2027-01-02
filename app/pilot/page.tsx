import { PageShell } from "@/components/site/page-shell";
import { StartForm } from "@/components/pilot/start-form";

export default function PilotIntroPage() {
  return (
    <PageShell className="max-w-2xl">
      <h1 className="font-display text-display font-extrabold text-balance">
        Help us test new puzzles
      </h1>
      <div className="flex flex-col gap-3 text-body leading-relaxed">
        <p>
          You&apos;ll get about 20 short puzzles. Answer each one as well as you
          can, without looking anything up. Most take under 30 seconds.
        </p>
        <p>
          We store your answers and how long each took, so we can compare people
          with AI models. We don&apos;t ask for your name or any personal
          details, and you won&apos;t see whether each answer was right: you get
          your total at the end.
        </p>
        <p className="text-muted">Keyboard: 1–3 to choose, Enter to lock in.</p>
      </div>
      <StartForm />
    </PageShell>
  );
}
