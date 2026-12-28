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
  /** Handled: trial cancelled or charge done. Kept in the list, out of the urgent list. */
  settled?: boolean;
  /** The cancel page for this service. */
  cancelUrl?: string;
  /** A short note about how to cancel this service. */
  cancelNote?: string;
  /** Money this entry saved the user, when they stopped the charge. */
  savedAmount?: number;
  createdAt: number;
}

export const STORAGE_KEY = "subguard.v1";
export const SEED_KEY = "subguard.seeded";

export const CYCLE_LABEL: Record<Cycle, string> = {
  weekly: "/ week",
  monthly: "/ month",
  yearly: "/ year",
};

/* ---------- Currency ---------- */

export interface CurrencyOption {
  code: string;
  symbol: string;
  /** Number format used for this currency: grouping, symbol and decimals. */
  locale: string;
  decimals: 0 | 2;
  minBudget: number;
  /** Four starting points for the budget sheet. */
  quick: [number, number, number, number];
}

export const CURRENCIES: CurrencyOption[] = [
  { code: "USD", symbol: "$", locale: "en-US", decimals: 2, minBudget: 5, quick: [25, 50, 100, 250] },
  { code: "EUR", symbol: "€", locale: "en-US", decimals: 2, minBudget: 5, quick: [25, 50, 100, 250] },
  { code: "GBP", symbol: "£", locale: "en-US", decimals: 2, minBudget: 5, quick: [20, 50, 100, 200] },
  { code: "INR", symbol: "₹", locale: "en-IN", decimals: 0, minBudget: 100, quick: [500, 1000, 2000, 5000] },
  { code: "CAD", symbol: "$", locale: "en-US", decimals: 2, minBudget: 5, quick: [50, 100, 200, 500] },
  { code: "AUD", symbol: "$", locale: "en-US", decimals: 2, minBudget: 5, quick: [50, 100, 200, 500] },
  { code: "SGD", symbol: "$", locale: "en-US", decimals: 2, minBudget: 5, quick: [50, 100, 200, 500] },
  { code: "AED", symbol: "AED", locale: "en-US", decimals: 2, minBudget: 20, quick: [100, 250, 500, 1000] },
  { code: "JPY", symbol: "¥", locale: "en-US", decimals: 0, minBudget: 500, quick: [3000, 5000, 10000, 20000] },
  { code: "CHF", symbol: "CHF", locale: "en-US", decimals: 2, minBudget: 5, quick: [25, 50, 100, 250] },
  { code: "NZD", symbol: "$", locale: "en-US", decimals: 2, minBudget: 10, quick: [50, 100, 200, 500] },
  { code: "ZAR", symbol: "R", locale: "en-US", decimals: 2, minBudget: 50, quick: [200, 500, 1000, 2000] },
];

export const CURRENCY_KEY = "subguard.currency";

let active: CurrencyOption = CURRENCIES[0];

/** Pick the currency every amount on screen uses. */
export function setActiveCurrency(code: string): CurrencyOption {
  active = CURRENCIES.find((option) => option.code === code) ?? CURRENCIES[0];
  return active;
}

export function activeCurrency(): CurrencyOption {
  return active;
}

/** The symbol shown in inputs and on the mascot coin. */
export function currencySymbol(): string {
  return active.symbol;
}

export function minBudget(): number {
  return active.minBudget;
}

export function defaultBudget(): number {
  return active.quick[2];
}

export function quickBudgets(): number[] {
  return [...active.quick];
}

const REGION_CURRENCY: Record<string, string> = {
  US: "USD",
  GB: "GBP",
  CA: "CAD",
  AU: "AUD",
  NZ: "NZD",
  SG: "SGD",
  AE: "AED",
  JP: "JPY",
  CH: "CHF",
  ZA: "ZAR",
  IN: "INR",
  // Euro area.
  DE: "EUR",
  FR: "EUR",
  ES: "EUR",
  IT: "EUR",
  NL: "EUR",
  IE: "EUR",
  PT: "EUR",
  AT: "EUR",
  BE: "EUR",
  FI: "EUR",
  GR: "EUR",
  SK: "EUR",
  SI: "EUR",
  LT: "EUR",
  LV: "EUR",
  EE: "EUR",
  LU: "EUR",
  CY: "EUR",
  MT: "EUR",
  HR: "EUR",
};

/** The region of a language tag, e.g. "en-GB" gives GB. */
function regionOf(tag: string): string | null {
  if (!tag) return null;
  try {
    const locale = new Intl.Locale(tag);
    const region = locale.region ?? locale.maximize().region;
    return region ? region.toUpperCase() : null;
  } catch {
    const parts = tag.replace("_", "-").split("-");
    const last = parts[parts.length - 1];
    return last && last.length === 2 ? last.toUpperCase() : null;
  }
}

/** Guess the currency from the phone's language and region. Defaults to USD. */
export function detectCurrency(): string {
  try {
    const tags =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    for (const tag of tags) {
      const region = regionOf(tag ?? "");
      const code = region ? REGION_CURRENCY[region] : undefined;
      if (code) return code;
    }
    const region = regionOf(new Intl.DateTimeFormat().resolvedOptions().locale);
    if (region && REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  } catch {
    // No Intl.Locale: fall through to the default.
  }
  return "USD";
}

/** The saved currency, or one guessed from the phone on first open. */
export function loadCurrency(): string {
  try {
    const saved = localStorage.getItem(CURRENCY_KEY);
    if (saved && CURRENCIES.some((option) => option.code === saved)) {
      setActiveCurrency(saved);
      return saved;
    }
  } catch {
    // Storage blocked: use the guess for this session.
  }
  const detected = detectCurrency();
  setActiveCurrency(detected);
  return detected;
}

export function saveCurrency(code: string): boolean {
  try {
    localStorage.setItem(CURRENCY_KEY, code);
    return true;
  } catch {
    return false;
  }
}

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

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(digits: number): Intl.NumberFormat {
  const key = `${active.code}:${digits}`;
  const cached = formatters.get(key);
  if (cached) return cached;
  const next = new Intl.NumberFormat(active.locale, {
    style: "currency",
    currency: active.code,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  formatters.set(key, next);
  return next;
}

/** Amount with the currency's own decimals, e.g. $1,234.50, ₹1,234, ¥1,234. */
export function money(value: number): string {
  return formatter(active.decimals).format(Math.round(value * 100) / 100);
}

/** Whole amount, used for totals and the budget. */
export function money0(value: number): string {
  return formatter(0).format(Math.round(value));
}

export function formatDate(iso: string): string {
  return parseDate(iso).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatShortDate(iso: string): string {
  return parseDate(iso).toLocaleDateString(undefined, {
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

/** Keep only entries this version can read, and fill fields added later. */
export function normalizeSubs(parsed: unknown): Sub[] | null {
  if (!Array.isArray(parsed)) return null;
  return parsed.filter(isSub).map((s) => ({
    ...s,
    unused: typeof s.unused === "boolean" ? s.unused : false,
    settled: typeof s.settled === "boolean" ? s.settled : false,
    cancelUrl: typeof s.cancelUrl === "string" ? s.cancelUrl : undefined,
    cancelNote: typeof s.cancelNote === "string" ? s.cancelNote : undefined,
    savedAmount:
      typeof s.savedAmount === "number" && Number.isFinite(s.savedAmount) ? s.savedAmount : 0,
    createdAt: typeof s.createdAt === "number" ? s.createdAt : Date.now(),
  }));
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
    return normalizeSubs(JSON.parse(raw));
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

/* ---------- Reminder timing ---------- */

export const REMINDER_DAYS_KEY = "subguard.reminderDays";

/** 1, 2 or 3 days before the charge. */
export function loadReminderDays(): 1 | 2 | 3 {
  try {
    const value = Number(localStorage.getItem(REMINDER_DAYS_KEY));
    if (value === 1 || value === 2 || value === 3) return value;
  } catch {
    // Storage blocked: use the default.
  }
  return 2;
}

export function saveReminderDays(days: number): boolean {
  const value = days === 1 || days === 3 ? days : 2;
  try {
    localStorage.setItem(REMINDER_DAYS_KEY, String(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------- Money saved ---------- */

/** Money the user kept, because they stopped a charge in time. */
export function totalSaved(subs: Sub[]): number {
  return subs.reduce((sum, sub) => sum + (sub.savedAmount ?? 0), 0);
}

/* ---------- Monthly budget ---------- */

export const BUDGET_KEY = "subguard.budget";
export const MAX_BUDGET = 1_000_000;

/** The saved monthly budget, or a starting amount for the chosen currency. */
export function loadBudget(): number {
  try {
    const raw = localStorage.getItem(BUDGET_KEY);
    if (raw === null) return defaultBudget();
    const value = Number(raw);
    if (!Number.isFinite(value) || value < minBudget()) return defaultBudget();
    return Math.min(MAX_BUDGET, Math.round(value));
  } catch {
    return defaultBudget();
  }
}

/** True when the user picked a budget, so a currency change leaves it alone. */
export function hasSavedBudget(): boolean {
  try {
    return localStorage.getItem(BUDGET_KEY) !== null;
  } catch {
    return false;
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

/** Six demo prices for each currency: monthly, yearly, trial, trial, monthly, monthly. */
const DEMO_PRICES: Record<string, [number, number, number, number, number, number]> = {
  USD: [15.49, 23.99, 9.99, 4.99, 6.99, 3.99],
  EUR: [12.99, 19.99, 8.99, 3.99, 5.99, 3.49],
  GBP: [10.99, 17.99, 6.99, 3.49, 4.99, 2.99],
  INR: [649, 2190, 299, 99, 279, 129],
  CAD: [19.99, 29.99, 11.99, 6.99, 8.99, 4.99],
  AUD: [18.99, 34.99, 12.99, 7.99, 9.99, 5.99],
  SGD: [15.98, 28.98, 9.98, 4.98, 6.98, 3.98],
  AED: [55, 79, 35, 15, 25, 12],
  JPY: [1490, 2500, 980, 490, 780, 390],
  CHF: [12.9, 20, 8.9, 4.5, 6.5, 3.5],
  NZD: [20.99, 39.99, 13.99, 8.99, 10.99, 6.99],
  ZAR: [199, 349, 129, 59, 89, 49],
};

const DEMO_NAMES = [
  "Netflix",
  "iCloud+ 200GB",
  "FitPulse Pro",
  "Daily News",
  "GamePass Lite",
  "NoteWise",
];

function demoPrice(index: number): number {
  const pack = DEMO_PRICES[active.code] ?? DEMO_PRICES.USD;
  return pack[index] ?? pack[0];
}

/** A price to show as a hint in the form, in the chosen currency. */
export function samplePrice(): number {
  return demoPrice(0);
}

/** Sample data for the chosen currency, with dates relative to today. */
export function sampleSubs(): Sub[] {
  const now = Date.now();
  return DEMO_NAMES.map((name, index) => ({
    id: uid(),
    name,
    price: demoPrice(index),
    cycle: index === 1 ? "yearly" : "monthly",
    nextRenewal: isoIn([5, 18, 1, 9, 23, 14][index]),
    isTrial: index === 2 || index === 3,
    trialEnd: index === 2 || index === 3 ? isoIn([0, 0, 1, 9, 0, 0][index]) : null,
    status: index === 5 ? "cancelled" : "active",
    unused: index === 0 || index === 4,
    settled: false,
    savedAmount: 0,
    createdAt: now,
  }));
}
