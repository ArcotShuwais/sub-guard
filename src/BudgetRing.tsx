import { money0 } from "./lib";

const RING_RADIUS = 46;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;
const MONTHLY_BUDGET = 2000;

type Props = { perMonth: number };

export default function BudgetRing({ perMonth }: Props) {
  const pct = MONTHLY_BUDGET > 0 ? perMonth / MONTHLY_BUDGET : 0;
  const near = pct >= 0.8;
  const shown = Math.min(pct, 1);

  return (
    <div className="panel mb-3 flex items-center gap-4 p-4">
      <div className="relative h-[100px] w-[100px] shrink-0">
        <svg
          viewBox="0 0 110 110"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={`Monthly spend is ${Math.round(pct * 100)} percent of the ${money0(MONTHLY_BUDGET)} budget guide`}
        >
          <circle
            cx="55"
            cy="55"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="9"
          />
          <circle
            cx="55"
            cy="55"
            r={RING_RADIUS}
            fill="none"
            stroke={near ? "var(--amber)" : "var(--green)"}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={RING_CIRC}
            strokeDashoffset={RING_CIRC * (1 - shown)}
            style={{ transition: "stroke-dashoffset 600ms ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tnum text-xl leading-none text-white">{Math.round(pct * 100)}%</span>
          <span className="mt-1 text-[9px] tracking-[0.12em] text-[var(--muted)]">OF GUIDE</span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-[10px] tracking-[0.16em] text-[var(--muted)]">MONTHLY BUDGET GUIDE</p>
        <p className="tnum mt-1 text-sm text-white">
          {money0(perMonth)} of {money0(MONTHLY_BUDGET)}
        </p>
        <p className="mt-1 text-[11px] leading-snug text-[var(--muted)]">
          {near ? "You are close to the guide. Check what you can drop." : "A guide, not a limit."}
        </p>
      </div>
    </div>
  );
}
