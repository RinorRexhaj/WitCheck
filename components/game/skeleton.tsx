/**
 * Loading placeholders shaped like the real layout, with a gentle pulse (it
 * stays still under reduced motion, via the global reset).
 */
export function Bone({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`block animate-[pulse_1.5s_ease-in-out_infinite] rounded-tile bg-faint ${className}`}
    />
  );
}

/** A round: eyebrow, prompt lines, figure, three options and Lock in. */
export function RoundSkeleton() {
  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(360px,1fr)] lg:gap-x-10">
      <Bone className="h-[230px] rounded-card lg:col-start-1 lg:row-span-2 lg:h-[400px]" />
      <div className="flex flex-col gap-3 lg:col-start-2 lg:row-start-1">
        <Bone className="h-3 w-40" />
        <Bone className="h-6 w-full" />
        <Bone className="h-6 w-3/4" />
        <div className="mt-2 flex flex-col gap-2.5">
          <Bone className="h-[50px] rounded-card" />
          <Bone className="h-[50px] rounded-card" />
          <Bone className="h-[50px] rounded-card" />
          <Bone className="h-16 rounded-card" />
        </div>
      </div>
    </div>
  );
}
