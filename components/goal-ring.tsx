/** Progress toward the weekly workout goal, as a ring with the count inside. */
export function GoalRing({ done, goal }: { done: number; goal: number }) {
  const r = 34;
  const circumference = 2 * Math.PI * r;
  const share = Math.min(done / goal, 1);

  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="9" className="stroke-pink-soft" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - share)}
          className="stroke-pink transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <p className="absolute inset-0 grid place-items-center text-center leading-none">
        <span>
          <span className="text-2xl font-black">{done}</span>
          <span className="text-sm font-bold text-muted">/{goal}</span>
        </span>
      </p>
    </div>
  );
}
