import { CURRENCIES, type Sub } from "./lib";

/**
 * Rough mid-market rates against one US dollar. They are only used when the
 * user taps the convert button. Nothing is converted on its own.
 */
export const USD_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  INR: 84,
  CAD: 1.36,
  AUD: 1.52,
  SGD: 1.35,
  AED: 3.67,
  JPY: 155,
  CHF: 0.88,
  NZD: 1.65,
  ZAR: 18.2,
};

/** One amount from one currency to another, with the target's own decimals. */
export function convertAmount(value: number, from: string, to: string): number {
  const a = USD_RATES[from];
  const b = USD_RATES[to];
  if (!a || !b || from === to || !Number.isFinite(value) || value === 0) return value;
  const digits = CURRENCIES.find((option) => option.code === to)?.decimals ?? 2;
  const step = digits === 0 ? 1 : 0.01;
  const out = Math.round(((value / a) * b) / step) * step;
  // Drop the float tail, e.g. 10.620000000000001 becomes 10.62.
  return Number(out.toFixed(digits));
}

/** Every saved price and the budget, changed by one tap. */
export function convertAmounts(
  subs: Sub[],
  budget: number,
  from: string,
  to: string,
  withBudget: boolean,
): { subs: Sub[]; budget: number } {
  return {
    subs: subs.map((sub) => ({ ...sub, price: convertAmount(sub.price, from, to) })),
    budget: withBudget ? convertAmount(budget, from, to) : budget,
  };
}
