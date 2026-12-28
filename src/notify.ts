import { daysUntil, effectiveDate, loadReminderDays, money, type Sub } from "./lib";
import { playSelected } from "./sound";

/** Notifications and calendar files. No server: the phone and this tab do the work. */

export type NotifyState = "unsupported" | "blocked" | "default" | "granted";

export interface Reminder {
  key: string;
  title: string;
  body: string;
}

export const REMINDER_CACHE = "subguard-reminders";

const BASE = import.meta.env.BASE_URL;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function notificationState(): NotifyState {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  const permission = Notification.permission;
  if (permission === "granted") return "granted";
  if (permission === "denied") return "blocked";
  return "default";
}

export async function askNotifications(): Promise<NotifyState> {
  if (notificationState() === "unsupported") return "unsupported";
  try {
    await Notification.requestPermission();
  } catch {
    // Some browsers throw when the request comes without a user gesture.
  }
  return notificationState();
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE });
  } catch {
    return null;
  }
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return (await navigator.serviceWorker.getRegistration(BASE)) ?? null;
  } catch {
    return null;
  }
}

async function show(reminder: Reminder): Promise<void> {
  const options: NotificationOptions = {
    body: reminder.body,
    tag: reminder.key,
    icon: `${BASE}icon-192.png`,
    badge: `${BASE}icon-192.png`,
    data: { url: BASE },
  };
  const reg = await registration();
  if (reg) {
    await reg.showNotification(reminder.title, options);
    return;
  }
  const note = new Notification(reminder.title, options);
  note.onclick = () => window.focus();
}

/** Trial ends within the chosen warning window, or a charge lands today. */
export function remindersFor(subs: Sub[]): Reminder[] {
  const out: Reminder[] = [];
  const warn = loadReminderDays();
  for (const sub of subs) {
    if (sub.status !== "active") continue;
    const days = daysUntil(effectiveDate(sub));
    if (sub.isTrial && days >= 0 && days <= warn) {
      out.push({
        key: `trial-${sub.id}-${effectiveDate(sub)}`,
        title:
          days === 0
            ? `${sub.name} trial ends today`
            : `${sub.name} trial ends in ${days} day${days === 1 ? "" : "s"}`,
        body: `Charges ${money(sub.price)} after the trial. Cancel now if you do not want it.`,
      });
    }
    if (!sub.isTrial && days === 0) {
      out.push({
        key: `charge-${sub.id}-${effectiveDate(sub)}`,
        title: `${sub.name} charges today`,
        body: `${money(sub.price)} leaves your account today.`,
      });
    }
  }
  return out;
}

function readSent(): Record<string, string> {
  try {
    const raw = localStorage.getItem("subguard.notified");
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Show reminders now and play the chosen sound. Each one shows once a day. */
export async function pushReminders(subs: Sub[]): Promise<number> {
  if (notificationState() !== "granted") return 0;
  const list = remindersFor(subs);
  if (!list.length) return 0;
  const seen = readSent();
  const day = todayKey();
  let shown = 0;
  let played = false;
  for (const reminder of list) {
    if (seen[reminder.key] === day) continue;
    try {
      await show(reminder);
      if (!played) {
        played = true;
        void playSelected();
      }
      seen[reminder.key] = day;
      shown += 1;
    } catch {
      // Denied, silent mode, or no service worker yet: try again next launch.
      break;
    }
  }
  try {
    localStorage.setItem("subguard.notified", JSON.stringify(seen));
  } catch {
    // Storage blocked: reminders still work for this session.
  }
  return shown;
}

export async function showTestNotification(): Promise<boolean> {
  try {
    await show({
      key: "subguard-test",
      title: "Sub Guard",
      body: "Notifications work on this device.",
    });
    return true;
  } catch {
    return false;
  }
}

/** Copy today's reminders into Cache Storage, so the service worker can read them. */
export async function saveRemindersForWorker(subs: Sub[]): Promise<void> {
  if (typeof caches === "undefined") return;
  try {
    const cache = await caches.open(REMINDER_CACHE);
    const url = new URL("reminders.json", window.location.href).toString();
    await cache.put(
      url,
      new Response(JSON.stringify(remindersFor(subs)), {
        headers: { "Content-Type": "application/json" },
      }),
    );
  } catch {
    // Offline or private mode: the page still checks on each launch.
  }
}

type PeriodicSyncLike = {
  register: (tag: string, options: { minInterval: number }) => Promise<void>;
};

/** Daily background check, when the browser offers it. */
export async function registerPeriodicSync(): Promise<boolean> {
  try {
    const reg = await registration();
    const periodic = (reg as (ServiceWorkerRegistration & { periodicSync?: PeriodicSyncLike }) | null)
      ?.periodicSync;
    if (!periodic) return false;
    await periodic.register("subguard-reminders", { minInterval: 24 * 60 * 60 * 1000 });
    return true;
  } catch {
    return false;
  }
}

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function icsDate(iso: string): string {
  return iso.replace(/-/g, "");
}

function nextDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + 1);
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

/** A valid VCALENDAR with one all-day event and a reminder before it. */
export function buildIcs(sub: Sub): string {
  const day = effectiveDate(sub);
  const when = sub.isTrial ? "trial ends" : "charges";
  const title = `${sub.name} ${when} (${money(sub.price)})`;
  const stamp = `${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;
  const description = sub.isTrial
    ? `Free trial ends. ${money(sub.price)} may be charged. Added from Sub Guard on this device.`
    : `${money(sub.price)} may be charged today. Added from Sub Guard on this device.`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sub Guard//Sub Guard//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${sub.id}@sub-guard`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(day)}`,
    `DTEND;VALUE=DATE:${nextDay(day)}`,
    `SUMMARY:${icsEscape(title)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    `TRIGGER:-P${loadReminderDays()}D`,
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadIcs(sub: Sub): void {
  const safeName =
    sub.name
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "sub";
  const blob = new Blob([buildIcs(sub)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sub-guard-${safeName}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
