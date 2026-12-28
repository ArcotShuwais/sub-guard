/**
 * One-file backup of everything this app keeps.
 * A plain JSON file on the device. No account, no upload.
 */

import {
  loadBudget,
  loadCurrency,
  loadReminderDays,
  loadSubs,
  normalizeSubs,
  saveBudget,
  saveCurrency,
  saveReminderDays,
  saveSubs,
  type Sub,
} from "./lib";

const BACKUP_VERSION = 2;

export interface Backup {
  app: "sub-guard";
  v: number;
  savedAt: string;
  currency: string;
  budget: number;
  reminderDays: number;
  subs: Sub[];
}

export function buildBackup(): Backup {
  return {
    app: "sub-guard",
    v: BACKUP_VERSION,
    savedAt: new Date().toISOString(),
    currency: loadCurrency(),
    budget: loadBudget(),
    reminderDays: loadReminderDays(),
    subs: loadSubs() ?? [],
  };
}

/** Save the backup as a file. Returns false when the browser blocks it. */
export function downloadBackup(): boolean {
  try {
    const text = JSON.stringify(buildBackup(), null, 2);
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `sub-guard-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

export type ImportResult = { ok: true; count: number } | { ok: false; reason: string };

/** Read a backup file and write it to this device. */
export function importBackup(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: "That file is not a backup. Pick the .json file." };
  }

  // A plain list of entries is also accepted.
  const record =
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  const list = Array.isArray(parsed) ? parsed : record?.subs;
  const subs = normalizeSubs(list);
  if (!subs) return { ok: false, reason: "That file has no entries this app can read." };

  if (!saveSubs(subs)) return { ok: false, reason: "This browser blocked the save." };

  if (typeof record?.budget === "number" && record.budget > 0) saveBudget(record.budget);
  if (typeof record?.currency === "string") saveCurrency(record.currency);
  if (typeof record?.reminderDays === "number") saveReminderDays(record.reminderDays);

  return { ok: true, count: subs.length };
}
