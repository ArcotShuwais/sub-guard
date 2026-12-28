/** Read a payment message or SMS into a draft sub. Local only, no network. */

export type Cycle = "weekly" | "monthly" | "yearly";
export interface ParsedDraft {
  name: string;
  price: number;
  cycle: Cycle;
  /** YYYY-MM-DD or null when the text has no date. */
  date: string | null;
  isTrial: boolean;
  /** The currency named in the text, e.g. USD. Null when the text has none. */
  currency: string | null;
  /** Free days named in the text, e.g. "7-day free trial". */
  trialDays: number | null;
}

/** Every code and symbol the reader understands. */
const CURRENCY_CODES = /\b(USD|EUR|GBP|INR|CAD|AUD|SGD|AED|JPY|CHF|NZD|ZAR)\b/i;
const CURRENCY_SYMBOLS = /[₹$€£¥]/;
const SYMBOL_CODE: Record<string, string> = {
  "₹": "INR",
  $: "USD",
  "€": "EUR",
  "£": "GBP",
  "¥": "JPY",
};

/** The currency a message names, from a code, a symbol or a word. */
export function findCurrency(text: string): string | null {
  if (/\brupees?\b|\brs\.?\s?\d/i.test(text)) return "INR";
  const code = text.match(CURRENCY_CODES)?.[1];
  if (code) return code.toUpperCase();
  const symbol = text.match(CURRENCY_SYMBOLS)?.[0];
  if (symbol) return SYMBOL_CODE[symbol] ?? null;
  return null;
}

const PRICE_MARK =
  "(?:₹|rs\\.?|inr|usd|eur|gbp|jpy|cad|aud|sgd|aed|chf|nzd|zar|[$€£¥])";

export type ParseResult =
  | { ok: true; draft: ParsedDraft; matched: string }
  | { ok: false; reason: string };

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function toIso(y: number, m: number, d: number): string | null {
  const year = y < 100 ? 2000 + y : y;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(year, m - 1, d);
  if (date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function isoIn(days: number): string {
  const d = startOfToday();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

/** Pick a date out of free text. Year is filled in when the text has none. */
export function findDate(text: string): string | null {
  let m = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (m) return toIso(Number(m[1]), Number(m[2]), Number(m[3]));

  m = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/);
  if (m) {
    const iso = toIso(Number(m[3]), Number(m[2]), Number(m[1]));
    if (iso) return iso;
  }

  m = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*\.?,?\s*(\d{4})?/i,
  );
  if (m) {
    const day = Number(m[1]);
    const month = MONTHS[m[2].toLowerCase()];
    const iso = m[3] ? toIso(Number(m[3]), month, day) : guessYear(month, day);
    if (iso) return iso;
  }

  m = text.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?/i,
  );
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    const day = Number(m[2]);
    const iso = m[3] ? toIso(Number(m[3]), month, day) : guessYear(month, day);
    if (iso) return iso;
  }

  if (/\btomorrow\b/i.test(text)) return isoIn(1);
  if (/\btoday\b/i.test(text)) return isoIn(0);

  m = text.match(/\bin\s+(\d{1,2})\s+days?\b/i);
  if (m) return isoIn(Number(m[1]));

  return null;
}

/** A day and month with no year: use this year, or next year if it just passed. */
function guessYear(month: number, day: number): string | null {
  const today = startOfToday();
  const thisYear = toIso(today.getFullYear(), month, day);
  if (!thisYear) return null;
  const date = new Date(`${thisYear}T00:00:00`);
  const gap = date.getTime() - today.getTime();
  if (gap < -26 * 86_400_000) return toIso(today.getFullYear() + 1, month, day);
  return thisYear;
}

/** A word before a price that marks it as the old price, not the next charge. */
const OLD_PRICE_CUE =
  /\b(?:was|were|instead\s+of|off|save|saved|saving|old|regular|list|previous|previously|before|originally|discount|usually|normally|worth|intro|introductory)\b[^\d]{0,14}$/i;
/** A word before a price that marks it as the price that applies next. */
const NEXT_PRICE_CUE =
  /\b(?:now|then|after|new|renews?|renewal|charges?|charged|pay|pays|paying|costs?|autopay|auto-?pay|thereafter|next|becomes?|continues?|onwards)\b[^\d]{0,14}$/i;

interface PriceHit {
  value: number;
  index: number;
  end: number;
}

/** Every price in the text, with the place it sits at. */
function priceHits(text: string): PriceHit[] {
  const hits: PriceHit[] = [];
  const patterns = [
    new RegExp(`${PRICE_MARK}\\s*([\\d][\\d,]*(?:\\.\\d{1,2})?)`, "gi"),
    new RegExp(`([\\d][\\d,]*(?:\\.\\d{1,2})?)\\s*${PRICE_MARK}`, "gi"),
  ];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match = pattern.exec(text);
    while (match) {
      const digits = match[1];
      const value = Number(digits.replace(/,/g, ""));
      if (Number.isFinite(value)) {
        const index = (match.index ?? 0) + match[0].indexOf(digits);
        if (!hits.some((hit) => hit.index === index)) {
          hits.push({ value, index, end: index + digits.length });
        }
      }
      match = pattern.exec(text);
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

/**
 * The price that applies to the next charge.
 * "was ₹199, now ₹149" gives the 149 hit. "₹49, then ₹199" gives the 199 hit.
 * With no such hint, the first price wins, as before.
 */
function pickPriceHit(text: string): PriceHit | null {
  const hits = priceHits(text);
  if (!hits.length) return null;

  let best = hits[0];
  let bestScore = 0;
  for (const hit of hits) {
    const before = text.slice(Math.max(0, hit.index - 26), hit.index);
    const after = text.slice(hit.end, hit.end + 12);
    let score = 0;
    if (NEXT_PRICE_CUE.test(before)) score += 2;
    if (OLD_PRICE_CUE.test(before)) score -= 2;
    // "₹199/mo after the trial": this price itself is the one that comes next.
    if (/^\s*(?:after|onwards|thereafter|afterwards)\b/i.test(after)) score += 2;
    if (score > bestScore || (score === bestScore && score > 0 && hit.index > best.index)) {
      best = hit;
      bestScore = score;
    }
  }
  return best;
}

function findPrice(text: string): number | null {
  const hit = pickPriceHit(text);
  if (hit) return hit.value;
  // "GamePass Lite 279 pm": a bare number next to a cycle word is still a price.
  const besideCycle = text.match(
    /([\d][\d,]*(?:\.\d{1,2})?)\s*(?:per\s+)?(?:\/?\s*(?:month|mo|year|yr|week|wk|pm)\b)/i,
  );
  const raw = besideCycle?.[1];
  if (!raw) return null;
  const value = Number(raw.replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

function findCycle(text: string): Cycle {
  if (/(?:per|a|each)\s+(?:year|annum)\b|\byearly\b|\bannual(?:ly)?\b|\/year\b|\/yr\b/i.test(text)) {
    return "yearly";
  }
  if (/(?:per|a|each)\s+week\b|\bweekly\b|\/week\b|\/wk\b/i.test(text)) {
    return "weekly";
  }
  return "monthly";
}

/** Free trial length in days, from a phrase such as "7-day free trial". */
export function findTrialDays(text: string): number | null {
  const patterns = [
    /(\d{1,3})\s*[- ]\s*days?\s*(?:free\s*)?trial/i,
    /(?:free\s*)?trial\s*(?:lasts?|for|of)?\s*(\d{1,3})\s*days?/i,
    /free\s+for\s+(\d{1,3})\s*days?/i,
    /no\s+charge\s+for\s+(\d{1,3})\s*days?/i,
    /(\d{1,3})\s*days?\s+(?:free|free of charge|at no cost)/i,
  ];
  for (const pattern of patterns) {
    const found = text.match(pattern);
    if (!found) continue;
    const days = Number(found[1]);
    if (Number.isFinite(days) && days > 0 && days <= 365) return days;
  }
  const weeks = text.match(/(\d{1,2})\s*[- ]\s*weeks?\s*(?:free\s*)?trial/i);
  if (weeks) {
    const days = Number(weeks[1]) * 7;
    if (Number.isFinite(days) && days > 0 && days <= 365) return days;
  }
  const months = text.match(/(\d{1,2})\s*[- ]\s*months?\s*(?:free\s*)?trial/i);
  if (months) {
    const days = Number(months[1]) * 30;
    if (Number.isFinite(days) && days > 0 && days <= 365) return days;
  }
  return null;
}

const LEADING_NOISE =
  /^(?:hi|hello|hey|fyi|update|notice|alert|you(?:'ve| have)?|your|then|after|now|free|for|thank you for|thanks for|payment to|payment for|payment|receipt from|receipt for|receipt|invoice from|invoice|order|charged by|charged|auto-?pay for|autopay for|subscription for|subscription|renewal for|reminder|confirmation for)\b[\s:,-]*/i;

const TRAILING_NOISE =
  /[\s:,.–-]*\b(?:subscription|plan|membership|renewal|renewals|was|were|is|are|will|be|been|charged|charge|renews|renew|for|on|at|from|by|and|then|after|next|to|auto-?pay|autopay|payment|trial|free|ends|end|ended|started|starting|due|today|tomorrow|now|has|have)\b\.?$/i;

function cleanName(raw: string): string {
  let name = raw.replace(/\s+/g, " ").trim();
  const firstSegment = name.split(/[·|;()\[\]]|\s[-–]\s/)[0];
  if (firstSegment && /[a-z]/i.test(firstSegment)) name = firstSegment;

  name = name
    .replace(CURRENCY_CODES, " ")
    .replace(/\brs\.?\b/gi, " ")
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, " ")
    .replace(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g, " ")
    .replace(
      /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*\.?,?\s*\d{0,4}/gi,
      " ",
    )
    .replace(
      /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s*\d{0,4}/gi,
      " ",
    )
    // "7-day", "14 days", "2 weeks": the trial length is not part of the name.
    .replace(/\b\d{1,3}\s*[- ]\s*(?:day|week|month)s?\b/gi, " ")
    .replace(/\b\d{1,3}\s+(?:days?|weeks?|months?)\b/gi, " ")
    .replace(/\b(?:free\s+)?trial\b[\s\S]*$/i, " ")
    .replace(/\b(?:ends?|ending|expires?|charged|charges?)\b[\s\S]*$/i, " ")
    .replace(new RegExp(PRICE_MARK + "\\s*[\\d][\\d,]*(?:\\.\\d{1,2})?", "gi"), " ")
    .replace(new RegExp("[\\d][\\d,]*(?:\\.\\d{1,2})?\\s*" + PRICE_MARK, "gi"), " ")
    .replace(
      /\/ ?(?:month|mo|year|yr|week|wk)\b|\bper ?(?:month|mo|year|yr|week|wk|annum)\b|\b(?:monthly|yearly|weekly|annual(?:ly)?|pm|p\.m\.?)\b/gi,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();

  for (let i = 0; i < 6; i += 1) {
    const next = name.replace(LEADING_NOISE, "").trim();
    if (next === name) break;
    name = next;
  }

  const beforeLength = name.length;
  for (let i = 0; i < 8; i += 1) {
    const next = name.replace(TRAILING_NOISE, "").trim();
    if (next === name) break;
    name = next;
  }
  if (!name && beforeLength > 0) name = raw.trim().split(/\s+/).slice(0, 1).join(" ");

  name = name
    .replace(/\s+\d[\d,]*(?:\.\d{1,2})?\s*$/, " ")
    .replace(/^[\s:,.–-]+|[\s:,.–-]+$/g, "");
  return name;
}

/** Turn "Netflix 649/month" or a bank SMS line into a draft. */
export function parseMessage(input: string): ParseResult {
  const text = input.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  if (text.length < 3) return { ok: false, reason: "Paste a message with a name and a price." };

  const trialDays = findTrialDays(text);
  const isTrial =
    /\b(?:free\s+)?trial\b|\btrial\s+(?:ends?|period)\b|\bfree\s+for\s+\d+\s+days\b/i.test(text) ||
    trialDays !== null;
  const price = findPrice(text);
  // A trial length is a date too: count the days from today.
  const date = findDate(text) ?? (isTrial && trialDays ? isoIn(trialDays) : null);

  if (price === null && !isTrial) {
    return {
      ok: false,
      reason: "I could not find a price in the message. Add the price in the form.",
    };
  }

  const moneyMatch =
    text.match(new RegExp(`${PRICE_MARK}\\s*[\\d][\\d,]*(?:\\.\\d{1,2})?`, "i")) ??
    text.match(new RegExp(`[\\d][\\d,]*(?:\\.\\d{1,2})?\\s*${PRICE_MARK}`, "i"));

  // Split at the price that applies next, so "₹49 for 3 months, then ₹199/mo"
  // keeps its name and leaves "then ₹199/mo" out of it.
  const anchor = pickPriceHit(text);
  let headEnd = anchor ? anchor.index : moneyMatch?.index ?? text.length;
  // Step back over the currency mark, so the head has no "₹" left at its end.
  const mark = anchor ? text.slice(0, headEnd).match(new RegExp(`${PRICE_MARK}\\s*$`, "i")) : null;
  if (mark) headEnd -= mark[0].length;

  const head = text.slice(0, headEnd);
  const tail = anchor
    ? text.slice(anchor.end)
    : moneyMatch
      ? text.slice((moneyMatch.index ?? 0) + moneyMatch[0].length)
      : "";

  // "... INR 99 debited for NewsDose Daily" names the service after "for".
  const forPart = tail.match(/\bfor\s+(.{2,200})$/i)?.[1] ?? "";
  let name = forPart ? cleanName(forPart) : "";
  if (!name) name = cleanName(head);
  if (!name) name = cleanName(text);
  if (/^(?:of|the|a|an|and|on|to|at|in)$/i.test(name)) name = cleanName(text);

  // "then ₹199/mo" with no service name must not leave a fragment like "/mo".
  if (!name || name.length < 2 || !/[a-z]/i.test(name)) {
    return {
      ok: false,
      reason: "I could not find the service name. Type it in the name field.",
    };
  }

  return {
    ok: true,
    matched: moneyMatch ? moneyMatch[0] : "trial",
    draft: {
      name,
      price: price === null ? 0 : price,
      cycle: findCycle(text),
      date,
      isTrial,
      currency: findCurrency(text),
      trialDays,
    },
  };
}
