import { createRoot } from "react-dom/client";
import { loadSubs, money0, monthlyCost } from "./lib";

const RING_RADIUS = 46;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;
const MONTHLY_BUDGET = 2000;

function Panel({ perMonth }: { perMonth: number }) {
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

function readPerMonth(): number {
  const subs = loadSubs() ?? [];
  return subs.filter((s) => s.status === "active").reduce((sum, s) => sum + monthlyCost(s), 0);
}

/** Mounts the budget ring at the top of the Totals section and keeps it in sync. */
export function installBudgetRing() {
  if (typeof document === "undefined") return;
  let host: HTMLDivElement | null = null;
  let root: ReturnType<typeof createRoot> | null = null;
  let lastValue = -1;

  const mount = () => {
    const section = document.querySelector('section[aria-label="Totals"]');
    if (!section) return;
    if (!host) {
      host = document.createElement("div");
      host.setAttribute("data-budget-ring", "true");
      root = createRoot(host);
    }
    if (section.firstElementChild !== host) {
      section.insertBefore(host, section.firstChild);
    }
    const value = readPerMonth();
    if (value !== lastValue) {
      lastValue = value;
      root?.render(<Panel perMonth={value} />);
    }
  };

  const observer = new MutationObserver(mount);
  observer.observe(document.body, { childList: true, subtree: true });
  mount();
}
