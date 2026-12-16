import { SiteHeader } from "@/components/site/site-header";
import { StartForm } from "@/components/pilot/start-form";

export default function PilotIntroPage() {
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 pt-10 pb-12"
      >
        <h1 className="font-display text-h2 font-bold lg:text-4xl">
          Help us test new puzzles
        </h1>
        <div className="flex flex-col gap-3 text-body leading-relaxed">
          <p>
            You&apos;ll get about 20 short puzzles. Answer each one as well as
            you can, without looking anything up. Most take under 30 seconds.
          </p>
          <p>
            We store your answers and how long each took, so we can compare
            people with AI models. We don&apos;t ask for your name or any
            personal details, and you won&apos;t see whether each answer was
            right: you get your total at the end.
          </p>
          <p className="text-muted">
            Keyboard: 1–3 to choose, Enter to lock in.
          </p>
        </div>
        <StartForm />
      </main>
    </>
  );
}
