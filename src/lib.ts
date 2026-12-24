export type Cycle = "weekly" | "monthly" | "yearly";
export type Status = "active" | "cancelled";

export interface Sub {
  id: string;
  name: string;
  price: number;
  cycle: Cycle;
  nextRenewal: string; // YYYY-MM-DD
  isTrial: boolean;
  trialEnd: string | null; // YYYY-MM-DD
  status: Status;
  unused: boolean;
  createdAt: number;
}

export const STORAGE_KEY = "subguard.v1";
export const SEED_KEY = "subguard.seeded";

export const CYCLE_LABEL: Record<Cycle, string> = {
  weekly: "/ week",
  monthly: "/ month",
  yearly: "/ year",
};

/** Parse YYYY-MM-DD as a local calendar date (not UTC). */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function isoIn(days: number): string {
  const d = startOfToday();
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** Whole days from today until the given date. Negative = in the past. */
export function daysUntil(iso: string): number {
  const target = parseDate(iso);
  const diff = target.getTime() - startOfToday().getTime();
  return Math.round(diff / 86_400_000);
}

/** Cost per month, normalised from the billing cycle. */
export function monthlyCost(sub: Pick<Sub, "price" | "cycle">): number {
  switch (sub.cycle) {
    case "weekly":
      return (sub.price * 52) / 12;
    case "yearly":
      return sub.price / 12;
    default:
      return sub.price;
  }
}

/** The date that matters next: trial end for trials, renewal otherwise. */
export function effectiveDate(sub: Sub): string {
  return sub.isTrial && sub.trialEnd ? sub.trialEnd : sub.nextRenewal;
}

/** Cost per month of one cycle's price, used when editing. */
export function cycleLabel(cycle: Cycle): string {
  return cycle === "weekly" ? "Weekly" : cycle === "monthly" ? "Monthly" : "Yearly";
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function money(value: number): string {
  return inr.format(Math.round(value * 100) / 100);
}

export function money0(value: number): string {
  return inr.format(Math.round(value));
}

export function formatDate(iso: string): string {
  return parseDate(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatShortDate(iso: string): string {
  return parseDate(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

export function relativeDay(days: number): string {
  if (days === 0) return "TODAY";
  if (days === 1) return "TOMORROW";
  if (days === -1) return "YESTERDAY";
  if (days < 0) return `${Math.abs(days)} DAYS AGO`;
  return `IN ${days} DAYS`;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isSub(value: unknown): value is Sub {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    typeof v.price === "number" &&
    (v.cycle === "weekly" || v.cycle === "monthly" || v.cycle === "yearly") &&
    typeof v.nextRenewal === "string" &&
    typeof v.isTrial === "boolean" &&
    (typeof v.trialEnd === "string" || v.trialEnd === null) &&
    (v.status === "active" || v.status === "cancelled")
  );
}

/** Read saved subs. Returns null if nothing was saved yet (first open). */
export function loadSubs(): Sub[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(isSub).map((s) => ({
      ...s,
      unused: typeof s.unused === "boolean" ? s.unused : false,
      createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
    }));
  } catch {
    return null;
  }
}

export function saveSubs(subs: Sub[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(subs));
    return true;
  } catch {
    return false;
  }
}

/* ---------- Monthly budget ---------- */

export const BUDGET_KEY = "subguard.budget";
export const DEFAULT_BUDGET = 2000;
export const MIN_BUDGET = 100;
export const MAX_BUDGET = 1_000_000;

/** The saved monthly budget in rupees, or the default on first open. */
export function loadBudget(): number {
  try {
    const raw = localStorage.getItem(BUDGET_KEY);
    if (raw === null) return DEFAULT_BUDGET;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < MIN_BUDGET) return DEFAULT_BUDGET;
    return Math.min(MAX_BUDGET, Math.round(value));
  } catch {
    return DEFAULT_BUDGET;
  }
}

export function saveBudget(value: number): boolean {
  try {
    localStorage.setItem(BUDGET_KEY, String(Math.round(value)));
    return true;
  } catch {
    return false;
  }
}

export function wasSeeded(): boolean {
  try {
    return localStorage.getItem(SEED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markSeeded(): void {
  try {
    localStorage.setItem(SEED_KEY, "1");
  } catch {
    // storage is blocked; the app still works for this session
  }
}

/** Sample data with dates relative to today, so the demo is always alive. */
export function sampleSubs(): Sub[] {
  const now = Date.now();
  return [
    {
      id: uid(),
      name: "StreamNow",
      price: 649,
      cycle: "monthly",
      nextRenewal: isoIn(5),
      isTrial: false,
      trialEnd: null,
      status: "active",
      unused: true,
      createdAt: now,
    },
    {
      id: uid(),
      name: "Cloudbox 200GB",
      price: 2190,
      cycle: "yearly",
      nextRenewal: isoIn(18),
      isTrial: false,
      trialEnd: null,
      status: "active",
      unused: false,
      createdAt: now,
    },
    {
      id: uid(),
      name: "FitPulse Pro",
      price: 299,
      cycle: "monthly",
      nextRenewal: isoIn(1),
      isTrial: true,
      trialEnd: isoIn(1),
      status: "active",
      unused: false,
      createdAt: now,
    },
    {
      id: uid(),
      name: "NewsDose Daily",
      price: 99,
      cycle: "monthly",
      nextRenewal: isoIn(9),
      isTrial: true,
      trialEnd: isoIn(9),
      status: "active",
      unused: false,
      createdAt: now,
    },
    {
      id: uid(),
      name: "GamePass Lite",
      price: 279,
      cycle: "monthly",
      nextRenewal: isoIn(23),
      isTrial: false,
      trialEnd: null,
      status: "active",
      unused: true,
      createdAt: now,
    },
    {
      id: uid(),
      name: "NoteWise",
      price: 129,
      cycle: "monthly",
      nextRenewal: isoIn(14),
      isTrial: false,
      trialEnd: null,
      status: "cancelled",
      unused: false,
      createdAt: now,
    },
  ];
}
