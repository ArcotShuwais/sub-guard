import { useEffect, useMemo, useState } from "react";
import SubForm from "./SubForm";
import "./tabs.css";
import "./alive.css";
import "./v2.css";
import InfoSheet, { notifyLabel } from "./InfoSheet";
import BudgetSheet from "./BudgetSheet";
import Mascot, { type MascotMood } from "./Mascot";
import { useCountUp } from "./useCountUp";
import {
  CYCLE_LABEL,
  currencySymbol,
  daysUntil,
  defaultBudget,
  effectiveDate,
  formatDate,
  formatShortDate,
  hasSavedBudget,
  loadBudget,
  loadCurrency,
  loadReminderDays,
  loadSubs,
  markSeeded,
  money,
  money0,
  monthlyCost,
  relativeDay,
  sampleSubs,
  saveBudget,
  saveCurrency,
  saveReminderDays,
  saveSubs,
  setActiveCurrency,
  totalSaved,
  wasSeeded,
  type Sub,
} from "./lib";
import {
  APPLE_SUBSCRIPTIONS,
  PLAY_SUBSCRIPTIONS,
  QUICK_ADD,
  cancelNoteFor,
  cancelUrlFor,
  templateFor,
  type ServiceTemplate,
} from "./directory";
import {
  askNotifications,
  downloadIcs,
  notificationState,
  pushReminders,
  registerPeriodicSync,
  registerServiceWorker,
  saveRemindersForWorker,
  showTestNotification,
  type NotifyState,
} from "./notify";

type Filter = "all" | "active" | "trial" | "cancelled";
type Sort = "default" | "next";
type Tab = "home" | "renews" | "all";
type Basis = "monthly" | "yearly";

const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "renews", label: "Renews" },
  { id: "all", label: "All" },
];

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "trial", label: "Trials" },
  { id: "cancelled", label: "Cancelled" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "default", label: "Urgent first" },
  { id: "next", label: "Next charge" },
];

const REMINDER_CHOICES = [1, 2, 3];

const CYCLE_SHORT: Record<Sub["cycle"], string> = {
  weekly: "/wk",
  monthly: "/mo",
  yearly: "/yr",
};

const RING_RADIUS = 54;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

const NOTIFY_KEY = "subguard.notify";

const ICON_COLORS = [
  "#ff7b72",
  "#5aa9ff",
  "#a78bfa",
  "#5eead4",
  "#ff8ecb",
  "#ffb454",
  "#8ad96f",
];

function iconColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return ICON_COLORS[hash % ICON_COLORS.length];
}

function readNotifyPref(): boolean {
  try {
    return localStorage.getItem(NOTIFY_KEY) === "1";
  } catch {
    return false;
  }
}

function writeNotifyPref(on: boolean): void {
  try {
    localStorage.setItem(NOTIFY_KEY, on ? "1" : "0");
  } catch {
    // Storage blocked: the switch still works for this session.
  }
}

function AppIcon({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span
      className="app-icon"
      style={{ background: iconColor(name), width: size, height: size }}
      aria-hidden="true"
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function ShieldIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l7 3v5.5c0 4.2-2.9 7.7-7 8.5-4.1-.8-7-4.3-7-8.5V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 20h4l10-10-4-4L4 16v4z" />
    </svg>
  );
}

function UnusedToggle({ sub, onToggle }: { sub: Sub; onToggle: (sub: Sub) => void }) {
  const on = sub.unused;
  return (
    <button
      type="button"
      className={`unused-btn ${on ? "is-on" : ""}`}
      aria-pressed={on}
      aria-label={
        on
          ? `${sub.name} is marked not used. Tap to use it again.`
          : `Mark ${sub.name} as not using it`
      }
      onClick={() => onToggle(sub)}
    >
      {on ? "Using it again" : "Not using it"}
    </button>
  );
}

function Empty({ line, action, onClick }: { line: string; action: string; onClick: () => void }) {
  return (
    <div className="panel px-5 py-10 text-center">
      <p className="text-sm leading-relaxed text-[var(--muted)]">{line}</p>
      <button type="button" className="btn btn-primary mt-4" onClick={onClick}>
        {action}
      </button>
    </div>
  );
}

function initialSubs(): Sub[] {
  const stored = loadSubs();
  if (stored !== null) return stored;
  if (wasSeeded()) return [];
  const seeded = sampleSubs();
  saveSubs(seeded);
  markSeeded();
  return seeded;
}

/** A store link under a warning, for a charge that came through a phone store. */
function StoreChips() {
  return (
    <div className="store-row">
      <a
        className="store-chip"
        href={PLAY_SUBSCRIPTIONS}
        target="_blank"
        rel="noopener noreferrer"
      >
        Google Play subscriptions
      </a>
      <a
        className="store-chip"
        href={APPLE_SUBSCRIPTIONS}
        target="_blank"
        rel="noopener noreferrer"
      >
        Apple subscriptions
      </a>
    </div>
  );
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function App() {
  // The currency must be known before the first entry is seeded or printed.
  const [currency, setCurrency] = useState<string>(() => loadCurrency());
  const [subs, setSubs] = useState<Sub[]>(initialSubs);
  const [tab, setTab] = useState<Tab>("home");
  const [form, setForm] = useState<{
    open: boolean;
    editing: Sub | null;
    prefill?: string;
    preset?: ServiceTemplate | null;
  }>({ open: false, editing: null });
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("default");
  const [basis, setBasis] = useState<Basis>("monthly");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [notifyState, setNotifyState] = useState<NotifyState>(() => notificationState());
  const [notifyOn, setNotifyOn] = useState<boolean>(() => readNotifyPref());
  const [reminderDays, setReminderDays] = useState<number>(() => loadReminderDays());
  const [infoOpen, setInfoOpen] = useState(false);
  const [budget, setBudget] = useState<number>(() => loadBudget());
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [cheer, setCheer] = useState(false);
  const [burst, setBurst] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [installHidden, setInstallHidden] = useState(false);

  useEffect(() => {
    setStorageBlocked(!saveSubs(subs));
  }, [subs]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // The mascot cheers for a moment when a cost is dropped.
  useEffect(() => {
    if (!cheer) return;
    const timer = window.setTimeout(() => setCheer(false), 1500);
    return () => window.clearTimeout(timer);
  }, [cheer]);

  // The confetti burst is short: money saved, then gone.
  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(false), 1400);
    return () => window.clearTimeout(timer);
  }, [burst]);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(null), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  // Start the app: service worker, shared text, notification state.
  useEffect(() => {
    setNotifyState(notificationState());
    void registerServiceWorker();

    // The user can allow or block notifications in the browser settings.
    const sync = () => setNotifyState(notificationState());
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);

    const params = new URLSearchParams(window.location.search);
    const shared = [params.get("text"), params.get("title"), params.get("url")]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (shared) {
      setForm({ open: true, editing: null, prefill: shared });
      window.history.replaceState({}, "", window.location.pathname);
    }

    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // The install banner is for a browser. It hides once the app has its own window.
  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) {
      setInstallHidden(true);
      return;
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstallHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Keep reminders ready for the service worker, and show them here.
  useEffect(() => {
    // A settled entry is done, so it needs no reminder.
    const live = subs.filter((s) => !s.settled);
    void saveRemindersForWorker(live);
    if (notifyOn && notifyState === "granted") void pushReminders(live);
  }, [subs, notifyOn, notifyState, reminderDays]);

  // A settled entry is done: it stays in the list but counts no charge.
  const active = useMemo(
    () => subs.filter((s) => s.status === "active" && !s.settled),
    [subs],
  );
  const trials = useMemo(() => active.filter((s) => s.isTrial), [active]);
  const perMonth = useMemo(
    () => active.reduce((sum, s) => sum + monthlyCost(s), 0),
    [active],
  );
  const perYear = perMonth * 12;
  const yearlyPlans = useMemo(
    () => active.filter((s) => s.cycle === "yearly"),
    [active],
  );
  const yearlyTotal = yearlyPlans.reduce((sum, s) => sum + s.price, 0);

  const warnings = useMemo(
    () =>
      trials
        .filter((s) => daysUntil(effectiveDate(s)) <= 2)
        .sort((a, b) => daysUntil(effectiveDate(a)) - daysUntil(effectiveDate(b))),
    [trials],
  );

  const upcoming = useMemo(
    () =>
      active
        .map((s) => ({ sub: s, days: daysUntil(effectiveDate(s)) }))
        .filter((item) => item.days >= 0 && item.days <= 30)
        .sort((a, b) => a.days - b.days),
    [active],
  );

  const cancelList = useMemo(
    () => [...active].sort((a, b) => monthlyCost(b) - monthlyCost(a)),
    [active],
  );

  const wasted = useMemo(() => active.filter((s) => s.unused), [active]);
  const wastedPerMonth = wasted.reduce((sum, s) => sum + monthlyCost(s), 0);
  const saved = useMemo(() => totalSaved(subs), [subs]);

  const visible = useMemo(() => {
    const list = subs.filter((s) => {
      if (filter === "active") return s.status === "active";
      if (filter === "trial") return s.status === "active" && s.isTrial;
      if (filter === "cancelled") return s.status === "cancelled";
      return true;
    });
    // Soonest charge first, for a quick scan of what comes next.
    if (sort === "next") {
      return list.sort(
        (a, b) => daysUntil(effectiveDate(a)) - daysUntil(effectiveDate(b)),
      );
    }
    // Default: open entries, then settled ones, then cancelled; by date inside.
    return list.sort((a, b) => {
      if (Boolean(a.settled) !== Boolean(b.settled)) return a.settled ? 1 : -1;
      if (a.status !== b.status) return a.status === "active" ? -1 : 1;
      return daysUntil(effectiveDate(a)) - daysUntil(effectiveDate(b));
    });
  }, [subs, filter, sort]);

  const openEntries = visible.filter((s) => s.status === "active" && !s.settled);
  const closedEntries = visible.filter((s) => s.status !== "active" || s.settled);

  const openAdd = () => setForm({ open: true, editing: null });
  const openEdit = (sub: Sub) => setForm({ open: true, editing: sub });
  const openPreset = (slug: string) => {
    const preset = templateFor(slug) ?? null;
    setForm({ open: true, editing: null, preset });
  };

  const handleSave = (sub: Sub) => {
    setSubs((list) =>
      list.some((s) => s.id === sub.id)
        ? list.map((s) => (s.id === sub.id ? sub : s))
        : [sub, ...list],
    );
    setForm({ open: false, editing: null });
    setToast(`${sub.name} saved`);
  };

  /** The price this entry would charge next, if it is still ahead of us. */
  const costAvoided = (sub: Sub): number => {
    if (sub.savedAmount && sub.savedAmount > 0) return 0;
    return daysUntil(effectiveDate(sub)) >= 0 ? sub.price : 0;
  };

  const celebrate = (sub: Sub, amount: number) => {
    if (amount <= 0) return;
    setCheer(true);
    setBurst(true);
    setToast(`Saved ${money0(amount)} on ${sub.name}`);
  };

  const toggleStatus = (sub: Sub) => {
    const nextStatus = sub.status === "active" ? "cancelled" : "active";
    const amount = nextStatus === "cancelled" ? costAvoided(sub) : 0;
    setSubs((list) =>
      list.map((s) =>
        s.id === sub.id
          ? { ...s, status: nextStatus, savedAmount: (s.savedAmount ?? 0) + amount }
          : s,
      ),
    );
    if (nextStatus === "cancelled") {
      setCheer(true);
      celebrate(sub, amount);
      if (amount <= 0) setToast(`${sub.name} cancelled`);
      return;
    }
    setToast(`${sub.name} is active again`);
  };

  const toggleSettled = (sub: Sub) => {
    const next = !sub.settled;
    const amount = next && sub.isTrial ? costAvoided(sub) : 0;
    setSubs((list) =>
      list.map((s) =>
        s.id === sub.id
          ? { ...s, settled: next, savedAmount: (s.savedAmount ?? 0) + amount }
          : s,
      ),
    );
    if (next) {
      celebrate(sub, amount);
      if (amount <= 0) setToast(`${sub.name} marked settled`);
      return;
    }
    setToast(`${sub.name} is open again`);
  };

  const toggleUnused = (sub: Sub) => {
    const next = !sub.unused;
    setSubs((list) => list.map((s) => (s.id === sub.id ? { ...s, unused: next } : s)));
    setToast(next ? `${sub.name} marked unused` : `${sub.name} is in use again`);
  };

  const remove = (sub: Sub) => {
    if (confirmDelete !== sub.id) {
      setConfirmDelete(sub.id);
      return;
    }
    setSubs((list) => list.filter((s) => s.id !== sub.id));
    setConfirmDelete(null);
    setToast(`${sub.name} deleted`);
  };

  const loadDemo = () => {
    const demo = sampleSubs();
    setSubs(demo);
    saveSubs(demo);
    markSeeded();
    setConfirmErase(false);
    setToast("Sample data loaded");
  };

  const eraseAll = () => {
    if (!confirmErase) {
      setConfirmErase(true);
      return;
    }
    setSubs([]);
    saveSubs([]);
    markSeeded();
    setConfirmErase(false);
    setToast("All data erased");
  };

  const toggleNotifications = async () => {
    if (notifyState === "unsupported") {
      setToast("This browser has no notifications");
      return;
    }
    if (notifyState === "granted" && notifyOn) {
      setNotifyOn(false);
      writeNotifyPref(false);
      setToast("Reminders off");
      return;
    }
    const next = await askNotifications();
    setNotifyState(next);
    if (next === "granted") {
      setNotifyOn(true);
      writeNotifyPref(true);
      await registerServiceWorker();
      const daily = await registerPeriodicSync();
      await saveRemindersForWorker(subs);
      await pushReminders(subs);
      setToast(daily ? "Reminders on · daily check allowed" : "Reminders on");
      return;
    }
    if (next === "blocked") {
      setToast("Blocked in browser settings");
      return;
    }
    setToast("Permission not given");
  };

  const changeReminderDays = (days: number) => {
    setReminderDays(days);
    saveReminderDays(days);
    void saveRemindersForWorker(subs.filter((s) => !s.settled));
    setToast(`Reminder ${days} ${days === 1 ? "day" : "days"} before`);
  };

  const testNotification = async () => {
    const shown = await showTestNotification();
    setToast(shown ? "Test notification sent" : "Could not show a notification");
  };

  const installApp = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    try {
      await installEvent.userChoice;
    } catch {
      // The user closed the prompt.
    }
    setInstallHidden(true);
  };

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });

  // Compare the real amounts: rounding must never say "used up" below the budget.
  const ratio = budget > 0 ? perMonth / budget : 0;
  const ringArc = Math.min(1, ratio) * RING_CIRC;
  const ringFull = ratio >= 1;
  const ringOver = ratio >= 0.8;
  const ringPct = ringFull ? Math.round(ratio * 100) : Math.min(99, Math.floor(ratio * 100));
  const nearCharge = warnings.some((trial) => daysUntil(effectiveDate(trial)) <= 0);
  const mood: MascotMood = cheer
    ? "happy"
    : ringFull || nearCharge
      ? "alarm"
      : ringOver
        ? "worried"
        : "calm";
  const shownMonth = useCountUp(perMonth);
  const shownYear = useCountUp(perYear);
  const shownPct = useCountUp(ringPct);

  /** What Sikka says about the next charge. */
  const sikkaLine = (): string => {
    if (subs.length === 0) return "Nothing to watch yet. Add a trial when you start one.";
    if (warnings.length > 0) {
      const first = warnings[0];
      const days = daysUntil(effectiveDate(first));
      const when =
        days < 0
          ? "already charged"
          : days === 0
            ? "ends today"
            : days === 1
              ? "ends tomorrow"
              : `ends in ${days} days`;
      return `${first.name} ${when}. Cancel today to keep the money.`;
    }
    if (upcoming.length > 0) {
      const next = upcoming[0];
      const when =
        next.days === 0
          ? "charges today"
          : next.days === 1
            ? "charges tomorrow"
            : `charges in ${next.days} days`;
      return `Your next hit is ${next.sub.name}. It ${when}.`;
    }
    return "Nothing charges in the next 30 days. Nice.";
  };

  const onSikkaTap = () => {
    if (saved > 0) {
      setToast(`You kept ${money0(saved)} so far.`);
      return;
    }
    if (upcoming.length > 0) {
      setToast(`Check ${upcoming[0].sub.name} before it charges.`);
      return;
    }
    setToast("Paste a trial message. I read the price and the date.");
  };

  const changeCurrency = (code: string) => {
    const next = setActiveCurrency(code);
    saveCurrency(next.code);
    setCurrency(next.code);
    // A budget the user set stays as it is; a fresh one follows the currency.
    if (!hasSavedBudget()) setBudget(defaultBudget());
    setToast(`Currency set to ${next.code}`);
  };

  const changeBudget = (next: number) => {
    setBudget(next);
    saveBudget(next);
    setBudgetOpen(false);
    setToast(`Monthly budget set to ${money0(next)}`);
  };

  const whenLabel = (days: number) =>
    days === 0
      ? "Ends today"
      : days === 1
        ? "Ends tomorrow"
        : days < 0
          ? `Ended ${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} ago`
          : `Ends in ${days} days`;

  /** One entry card. Used in the open list and in the settled box. */
  const card = (sub: Sub) => {
    const isCancelled = sub.status === "cancelled";
    const isSettled = Boolean(sub.settled);
    const days = daysUntil(effectiveDate(sub));
    const perYearOf = monthlyCost(sub) * 12;
    const cancelUrl = cancelUrlFor(sub.name, sub.cancelUrl);
    const cancelNote = cancelNoteFor(sub.name, sub.cancelNote);

    return (
      <li key={sub.id} className={`panel p-4 ${isCancelled || isSettled ? "opacity-60" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <AppIcon name={sub.name} size={38} />
          <div className="min-w-0 flex-1">
            <p
              className={`truncate text-[15px] font-medium ${
                isCancelled
                  ? "text-[var(--muted)] line-through decoration-[var(--muted-2)]"
                  : "text-white"
              }`}
            >
              {sub.name}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sub.isTrial && !isCancelled && (
                <span className="rounded-full border border-[rgba(255,181,77,0.45)] bg-[rgba(255,181,77,0.12)] px-2 py-0.5 text-[10px] font-medium text-[var(--amber)]">
                  Trial
                </span>
              )}
              {sub.isTrial && !isCancelled && !isSettled && days <= 3 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    days <= 1
                      ? "border border-[rgba(255,139,139,0.5)] bg-[rgba(255,139,139,0.16)] text-[var(--red)]"
                      : "border border-[rgba(255,181,77,0.5)] bg-[rgba(255,181,77,0.14)] text-[var(--amber)]"
                  }`}
                >
                  {days <= 0 ? "Ends today" : days === 1 ? "Ends in 24h" : `Ends in ${days} days`}
                </span>
              )}
              {sub.unused && !isCancelled && (
                <span className="rounded-full border border-[rgba(255,139,139,0.4)] bg-[rgba(255,139,139,0.1)] px-2 py-0.5 text-[10px] font-medium text-[var(--red)]">
                  Unused
                </span>
              )}
              {isCancelled && (
                <span className="rounded-full border border-[var(--line-strong)] px-2 py-0.5 text-[10px] font-medium text-[var(--muted-2)]">
                  Cancelled
                </span>
              )}
              {isSettled && (
                <span className="rounded-full border border-[rgba(93,224,182,0.4)] bg-[rgba(93,224,182,0.1)] px-2 py-0.5 text-[10px] font-medium text-[var(--green)]">
                  Settled
                </span>
              )}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="display tnum text-[15px] text-white">
              {money(sub.price)}
              <span className="text-[11px] text-[var(--muted-2)]">{CYCLE_SHORT[sub.cycle]}</span>
            </p>
            <p className="tnum text-[10px] text-[var(--muted-2)]">
              {basis === "monthly"
                ? `≈ ${money0(monthlyCost(sub))}/mo`
                : `≈ ${money0(perYearOf)}/yr`}
            </p>
          </div>
        </div>

        <div className="mt-3 pl-[50px] text-[11px] text-[var(--muted-2)]">
          {isCancelled ? (
            <>Cancelled · no charges counted</>
          ) : isSettled ? (
            <>Settled · no charge expected</>
          ) : sub.isTrial ? (
            <>
              <p>
                Free trial ends{" "}
                <span className="tnum text-[var(--green-soft)]">
                  {formatShortDate(effectiveDate(sub))}
                </span>
                {" · "}
                <span className={days <= 2 ? "font-semibold text-[var(--amber)]" : ""}>
                  {relativeDay(days)}
                </span>
              </p>
              <p className="split-line mt-0.5">
                Free trial → auto-renews at {money(sub.price)}
                {CYCLE_LABEL[sub.cycle]}
              </p>
            </>
          ) : (
            <>
              Renews{" "}
              <span className="tnum text-[var(--green-soft)]">
                {formatShortDate(effectiveDate(sub))}
              </span>
              {" · "}
              {relativeDay(days)}
            </>
          )}
        </div>

        <div className="row-actions mt-3 pl-[50px]">
          {!isCancelled && <UnusedToggle sub={sub} onToggle={toggleUnused} />}
          <button type="button" className="btn btn-sm" onClick={() => openEdit(sub)}>
            Edit
          </button>
          {cancelUrl && !isCancelled && !isSettled && (
            <a
              className="btn btn-sm"
              href={cancelUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Go Cancel →
            </a>
          )}
          <button
            type="button"
            className={`btn btn-sm ${isCancelled ? "" : "btn-amber"}`}
            onClick={() => toggleStatus(sub)}
          >
            {isCancelled ? "Reactivate" : "Mark cancelled"}
          </button>
          {!isCancelled && (
            <button
              type="button"
              className={`btn btn-sm ${sub.settled ? "" : "btn-ghost"}`}
              onClick={() => toggleSettled(sub)}
            >
              {sub.settled ? "Reopen" : "Mark settled"}
            </button>
          )}
          {!isCancelled && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => downloadIcs(sub)}
            >
              Calendar
            </button>
          )}
          {confirmDelete === sub.id ? (
            <>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => remove(sub)}
                autoFocus
              >
                Confirm delete
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmDelete(null)}
              >
                Keep
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => remove(sub)}
            >
              Delete
            </button>
          )}
        </div>

        {cancelNote && !isCancelled && !isSettled && (
          <p className="cancel-note pl-[50px]">{cancelNote}</p>
        )}
      </li>
    );
  };

  return (
    <div className="min-h-dvh">
      <div className="mx-auto w-full max-w-[560px] px-4 pb-[calc(88px+env(safe-area-inset-bottom,0px))]">
        <header className="pt-6 pb-4">
          <div className="flex items-start justify-between gap-3 px-1">
            <div>
              <p className="kicker">Daily money guard</p>
              <h1 className="brand-title mt-1.5">Sub Guard</h1>
            </div>
            <p className="tnum pt-1 text-[11px] text-[var(--muted-2)]">{today}</p>
          </div>
          {storageBlocked && (
            <p className="mt-3 px-1 text-xs text-[var(--red)]">
              Storage is blocked. Changes will not survive a reload.
            </p>
          )}
          <button type="button" className="trust-row mt-4" onClick={() => setInfoOpen(true)}>
            <span className="trust-icon">
              <ShieldIcon />
            </span>
            <span className="trust-copy">
              <span className="trust-title">Private by design</span>
              <span className="trust-sub">Local only · No account · Works offline</span>
            </span>
            <span className="trust-more">Details</span>
          </button>

          <div className="quick-row mt-3" role="group" aria-label="Add a common service">
            {QUICK_ADD.map((slug) => {
              const preset = templateFor(slug);
              if (!preset) return null;
              return (
                <button
                  key={slug}
                  type="button"
                  className="quick-chip"
                  onClick={() => openPreset(slug)}
                  aria-label={`Add ${preset.name}`}
                >
                  {preset.name}
                  {preset.defaultTrialDays > 0 && <span>{preset.defaultTrialDays}d</span>}
                </button>
              );
            })}
          </div>
        </header>

        {tab === "home" && (
          <div className="space-y-4">
            {subs.length === 0 ? (
              <section className="panel empty-state rise px-5 py-7 text-center">
                <Mascot
                  mood="calm"
                  symbol={currencySymbol()}
                  line="Relaxed. No charges to watch yet."
                  onTap={() =>
                    setToast("Paste a bank message in the form. I read the name, the price and the date.")
                  }
                />
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  Paste a trial or tap + to protect your wallet.
                </p>
                <button type="button" className="btn btn-primary mt-4 w-full" onClick={openAdd}>
                  Add first entry
                </button>
              </section>
            ) : (
              <section>
                <div
                  className="panel ring-card flex flex-col items-center px-5 pb-5 pt-5"
                  role="button"
                  tabIndex={0}
                  aria-label={`Monthly budget ${money0(budget)}, ${ringPct}% used. Tap to change it.`}
                  onClick={() => setBudgetOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setBudgetOpen(true);
                    }
                  }}
                >
                  {/* A tap on Sikka gives a tip, not the budget sheet. */}
                  <span className="block" onClick={(event) => event.stopPropagation()}>
                    <Mascot
                      mood={mood}
                      glow={ringFull}
                      symbol={currencySymbol()}
                      line={sikkaLine()}
                      confetti={burst}
                      onTap={onSikkaTap}
                    />
                  </span>
                  <div className="ring-wrap mt-1">
                    <svg className="ring-svg" viewBox="0 0 128 128" aria-hidden="true">
                      <defs>
                        <linearGradient id="ringMint" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#8ff7d0" />
                          <stop offset="100%" stopColor="#39dfc0" />
                        </linearGradient>
                        <linearGradient id="ringAmber" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#ffd08a" />
                          <stop offset="100%" stopColor="#ffb54d" />
                        </linearGradient>
                        <linearGradient id="ringRed" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#ffaeae" />
                          <stop offset="100%" stopColor="#ff7b7b" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="64"
                        cy="64"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="rgba(255,255,255,0.13)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="64"
                        cy="64"
                        r={RING_RADIUS}
                        fill="none"
                        className="ring-progress"
                        stroke={
                          ringFull ? "url(#ringRed)" : ringOver ? "url(#ringAmber)" : "url(#ringMint)"
                        }
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={`${ringArc} ${RING_CIRC}`}
                        transform="rotate(-90 64 64)"
                      />
                    </svg>
                    <div className="ring-center">
                      <p
                        className={`display tnum text-[2.1rem] leading-none ${
                          ringFull
                            ? "text-[var(--red)]"
                            : ringOver
                              ? "text-[var(--amber)]"
                              : "text-white"
                        }`}
                      >
                        {Math.round(shownPct)}%
                      </p>
                      <p className="text-[11px] text-[var(--muted)]">of budget</p>
                    </div>
                  </div>

                  <p className="tnum mt-3 text-[13px] text-[var(--muted)]">
                    <span className={ringOver ? "text-[var(--amber)]" : "text-[var(--green)]"}>
                      {money0(shownMonth)}
                    </span>{" "}
                    of {money0(budget)} a month
                  </p>
                  {ringOver && (
                    <p
                      className={`mt-2 rounded-full px-3 py-1 text-[11px] ${
                        ringFull
                          ? "bg-[rgba(255,139,139,0.14)] text-[var(--red)]"
                          : "bg-[rgba(255,181,77,0.12)] text-[var(--amber)]"
                      }`}
                    >
                      {ringFull ? "Budget used up" : "Past 80% of your budget"}
                    </p>
                  )}
                  <span className="budget-pill mt-3">
                    <PencilIcon />
                    Budget {money0(budget)} · Tap to change
                  </span>
                </div>
              </section>
            )}

            {warnings.length > 0 && (
              <section className="space-y-4" aria-label="Trial warnings">
                {warnings.map((trial) => {
                  const end = effectiveDate(trial);
                  const days = daysUntil(end);
                  const ended = days < 0;
                  const cancelUrl = cancelUrlFor(trial.name, trial.cancelUrl);
                  const cancelNote = cancelNoteFor(trial.name, trial.cancelNote);
                  return (
                    <div
                      key={trial.id}
                      className={`alert-card rise p-5 ${ended ? "ended" : ""}`}
                      role="alert"
                    >
                      <p className="text-[11px] font-semibold tracking-[0.16em]">
                        {ended ? "TRIAL OVER" : "TRIAL ENDING"}
                      </p>
                      <p className="display mt-1.5 text-[1.5rem] leading-tight">{trial.name}</p>
                      <p className="tnum mt-1 text-sm">
                        {whenLabel(days)} · {formatDate(end)}
                      </p>
                      <p className="split-line tnum mt-1 text-sm font-semibold">
                        Free trial → auto-renews at {money(trial.price)}
                        {CYCLE_LABEL[trial.cycle]}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {cancelUrl && (
                          <a
                            className="btn btn-sm"
                            href={cancelUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Go Cancel →
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-amber btn-sm"
                          onClick={() => toggleStatus(trial)}
                        >
                          I cancelled it
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => toggleSettled(trial)}
                        >
                          Mark settled
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openEdit(trial)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => downloadIcs(trial)}
                        >
                          Add to calendar
                        </button>
                      </div>
                      {cancelNote && <p className="cancel-note">{cancelNote}</p>}
                      <p className="cancel-note">Paid through a phone store? Cancel there:</p>
                      <StoreChips />
                    </div>
                  );
                })}
              </section>
            )}

            <section aria-labelledby="notify-title" className="panel px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="notify-title" className="text-sm font-medium text-white">
                    Notifications
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                    {notifyLabel(notifyState, notifyOn)}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyState === "granted" && notifyOn}
                  aria-label="Notifications"
                  className="switch"
                  onClick={toggleNotifications}
                  disabled={notifyState === "unsupported"}
                >
                  <span className="switch-knob" />
                </button>
              </div>

              <p className="mt-3 text-[11px] text-[var(--muted-2)]">Warn me before a charge</p>
              <div className="seg seg-3 mt-2" role="group" aria-label="Reminder timing">
                {REMINDER_CHOICES.map((days) => {
                  const on = reminderDays === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      aria-pressed={on}
                      className={`seg-btn ${on ? "is-on" : ""}`}
                      onClick={() => changeReminderDays(days)}
                    >
                      {days} {days === 1 ? "day" : "days"}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted-2)]">
                A reminder {reminderDays} {reminderDays === 1 ? "day" : "days"} before a trial ends,
                and on the charge day. Reminders come from this app on this phone. There is no
                server.
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--muted-2)]">
                Your alert sound plays while the app is open or when the phone runs the background
                check. Other times the phone uses its own sound.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setInfoOpen(true)}
                >
                  Alert sound
                </button>
                {notifyState === "granted" && notifyOn && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={testNotification}>
                    Send a test
                  </button>
                )}
              </div>
            </section>

            <section aria-label="Money stopped and money wasted">
              <div className="grid grid-cols-2 gap-4">
                <div className="alert-card ended px-4 py-4">
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-[var(--red)]">
                    WASTED MONEY
                  </p>
                  <p className="display tnum mt-1.5 text-[1.35rem] leading-none">
                    {money0(wastedPerMonth)}
                  </p>
                  <p className="tnum mt-1.5 text-[11px] text-[var(--muted)]">a month</p>
                </div>
                <div className="panel saved-card px-4 py-4">
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-[var(--green)]">
                    MONEY SAVED
                  </p>
                  <p className="display tnum mt-1.5 text-[1.35rem] leading-none text-[var(--green)]">
                    {money0(saved)}
                  </p>
                  <p className="tnum mt-1.5 text-[11px] text-[var(--muted)]">
                    charges stopped in time
                  </p>
                </div>
              </div>
              {wasted.length > 0 && (
                <div className="panel mt-3 px-4 py-4">
                  <p className="text-[11px] text-[var(--muted)]">
                    {wasted.length} {wasted.length === 1 ? "item" : "items"} you marked unused ·{" "}
                    {money0(wastedPerMonth * 12)} a year
                  </p>
                  <ul className="mt-3 space-y-2">
                    {wasted.map((sub) => (
                      <li key={sub.id} className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-xs">{sub.name}</span>
                        <UnusedToggle sub={sub} onToggle={toggleUnused} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section aria-label="Totals">
              <div className="flex items-center justify-between gap-3 px-1">
                <h2 className="panel-title">Totals</h2>
                <div className="seg seg-2 w-[170px]" role="group" aria-label="Monthly or yearly">
                  <button
                    type="button"
                    aria-pressed={basis === "monthly"}
                    className={`seg-btn ${basis === "monthly" ? "is-on" : ""}`}
                    onClick={() => setBasis("monthly")}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    aria-pressed={basis === "yearly"}
                    className={`seg-btn ${basis === "yearly" ? "is-on" : ""}`}
                    onClick={() => setBasis("yearly")}
                  >
                    Yearly
                  </button>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-4">
                <div className="panel px-4 py-4">
                  <p className="text-[11px] text-[var(--muted)]">
                    {basis === "monthly" ? "Per month" : "Per year"}
                  </p>
                  <p className="display tnum mt-2 text-[1.55rem] leading-none text-[var(--green)]">
                    {money0(basis === "monthly" ? shownMonth : shownYear)}
                  </p>
                </div>
                <div className="panel px-4 py-4">
                  <p className="text-[11px] text-[var(--muted)]">Yearly plans</p>
                  <p className="display tnum mt-2 text-[1.55rem] leading-none text-[var(--amber)]">
                    {money0(yearlyTotal)}
                  </p>
                  <p className="tnum mt-1 text-[10px] text-[var(--muted-2)]">
                    {yearlyPlans.length} {yearlyPlans.length === 1 ? "plan" : "plans"} a year
                  </p>
                </div>
                <div className="panel px-4 py-4">
                  <p className="text-[11px] text-[var(--muted)]">Active items</p>
                  <p className="display tnum mt-2 text-[1.55rem] leading-none text-white">
                    {active.length}
                  </p>
                </div>
                <div className="panel px-4 py-4">
                  <p className="text-[11px] text-[var(--muted)]">Trials running</p>
                  <p className="display tnum mt-2 text-[1.55rem] leading-none text-[var(--amber)]">
                    {trials.length}
                  </p>
                </div>
              </div>
            </section>

            {installEvent && !installHidden && (
              <div className="install-bar">
                <p>Add Sub Guard to your home screen. It opens full screen and works offline.</p>
                <button type="button" className="btn btn-sm" onClick={installApp}>
                  Install
                </button>
                <button
                  type="button"
                  className="install-close"
                  aria-label="Hide the install banner"
                  onClick={() => setInstallHidden(true)}
                >
                  ×
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "renews" && (
          <div className="space-y-4">
            <section className="panel" aria-labelledby="next-title">
              <div className="flex items-center justify-between px-5 pt-5">
                <h2 id="next-title" className="panel-title">
                  Next 30 days
                </h2>
                <span className="tnum text-xs text-[var(--muted)]">{upcoming.length}</span>
              </div>
              <div className="rule mx-5 mt-4" />
              {upcoming.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <p className="text-sm text-[var(--muted)]">Nothing renews in the next 30 days.</p>
                  <button type="button" className="btn btn-sm mt-3" onClick={openAdd}>
                    Add an entry
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--line)]">
                  {upcoming.map(({ sub, days }) => (
                    <li key={sub.id} className="flex items-center gap-3 px-5 py-4">
                      <AppIcon name={sub.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{sub.name}</p>
                        <p className="tnum text-[11px] text-[var(--muted-2)]">
                          {formatShortDate(effectiveDate(sub))} · {relativeDay(days)}
                        </p>
                        <div className="mt-1.5">
                          <UnusedToggle sub={sub} onToggle={toggleUnused} />
                        </div>
                      </div>
                      <p className="display tnum shrink-0 text-right text-[15px] text-white">
                        {money(sub.price)}
                        <span className="block text-[10px] text-[var(--muted-2)]">
                          {CYCLE_SHORT[sub.cycle]}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="panel" aria-labelledby="cancel-title">
              <div className="flex items-center justify-between px-5 pt-5">
                <h2 id="cancel-title" className="panel-title">
                  Cancel list
                </h2>
                <span className="text-xs text-[var(--muted)]">cost / month</span>
              </div>
              <p className="px-5 pt-2 text-xs text-[var(--muted)]">
                Highest first. Cut the top one to save the most.
              </p>
              <div className="rule mx-5 mt-4" />
              {cancelList.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-[var(--muted)]">
                  No active subscriptions. Nothing to cut.
                </p>
              ) : (
                <ol className="divide-y divide-[var(--line)]">
                  {cancelList.map((sub, index) => (
                    <li key={sub.id} className="flex items-center gap-3 px-5 py-4">
                      <AppIcon name={sub.name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{sub.name}</p>
                        <p className="tnum text-[11px] text-[var(--muted-2)]">
                          {money(sub.price)} {CYCLE_LABEL[sub.cycle]}
                        </p>
                        <div className="mt-1.5">
                          <UnusedToggle sub={sub} onToggle={toggleUnused} />
                        </div>
                      </div>
                      <p
                        className={`display tnum shrink-0 text-[17px] leading-none ${
                          index === 0 ? "text-[var(--amber)]" : "text-[var(--green)]"
                        }`}
                      >
                        {money0(monthlyCost(sub))}
                      </p>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm shrink-0"
                        onClick={() => toggleStatus(sub)}
                        aria-label={`Mark ${sub.name} as cancelled`}
                      >
                        Drop
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}

        {tab === "all" && (
          <div className="space-y-4">
            <section aria-labelledby="all-title">
              <div className="flex items-center justify-between px-1">
                <h2 id="all-title" className="panel-title">
                  All entries
                </h2>
                <span className="tnum text-xs text-[var(--muted)]">{subs.length} total</span>
              </div>

              <div className="seg mt-4" role="group" aria-label="Filter entries">
                {FILTERS.map((item) => {
                  const count =
                    item.id === "all"
                      ? subs.length
                      : item.id === "active"
                        ? active.length
                        : item.id === "trial"
                          ? trials.length
                          : subs.length - active.length;
                  const selected = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFilter(item.id)}
                      className={`seg-btn ${selected ? "is-on" : ""}`}
                    >
                      {item.label}
                      <span className="tnum ml-1 text-[10px] opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="seg mt-2" role="group" aria-label="Sort entries">
                {SORTS.map((item) => {
                  const selected = sort === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSort(item.id)}
                      className={`seg-btn ${selected ? "is-on" : ""}`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {filter === "all" ? (
                <>
                  {openEntries.length === 0 ? (
                    <div className="mt-4">
                      <Empty
                        line={
                          subs.length === 0
                            ? "No entries yet. Add a free trial or a subscription to start."
                            : "Nothing open. Your settled entries are below."
                        }
                        action={subs.length === 0 ? "Add first entry" : "Add an entry"}
                        onClick={openAdd}
                      />
                    </div>
                  ) : (
                    <ul className="mt-4 space-y-4">{openEntries.map((sub) => card(sub))}</ul>
                  )}

                  {closedEntries.length > 0 && (
                    <details className="settled-box">
                      <summary>Settled ({closedEntries.length})</summary>
                      <ul className="mt-1 space-y-3">{closedEntries.map((sub) => card(sub))}</ul>
                    </details>
                  )}
                </>
              ) : visible.length === 0 ? (
                <div className="mt-4">
                  <Empty
                    line={
                      subs.length === 0
                        ? "No entries yet. Add a free trial or a subscription to start."
                        : "No entries in this filter."
                    }
                    action={subs.length === 0 ? "Add first entry" : "Show all entries"}
                    onClick={() => {
                      if (subs.length === 0) openAdd();
                      else setFilter("all");
                    }}
                  />
                </div>
              ) : (
                <ul className="mt-4 space-y-4">{visible.map((sub) => card(sub))}</ul>
              )}
            </section>

            <footer className="border-t border-[var(--line)] pt-5">
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                Data stays in this browser. Clearing site data erases it.
              </p>
              <p className="tagline mt-2">Any currency, one hand.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={loadDemo}>
                  Reload sample data
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${confirmErase ? "btn-danger" : "btn-ghost"}`}
                  onClick={eraseAll}
                >
                  {confirmErase ? "Tap again to erase" : "Erase all"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setInfoOpen(true)}
                >
                  Privacy
                </button>
              </div>
            </footer>
          </div>
        )}
      </div>

      <nav className="tabbar" aria-label="Sections">
        <div className="tabbar-inner">
          {TABS.map((item) => {
            const on = tab === item.id;
            const dot =
              item.id === "home"
                ? warnings.length
                : item.id === "renews"
                  ? upcoming.length
                  : 0;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => setTab(item.id)}
                className={`tab ${on ? "is-on" : ""}`}
              >
                {item.label}
                {dot > 0 && <span className="tab-count tnum">{dot}</span>}
              </button>
            );
          })}
          <button
            type="button"
            className="fab-add"
            onClick={openAdd}
            aria-label="Add subscription or trial"
          >
            +
          </button>
        </div>
      </nav>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      {infoOpen && (
        <InfoSheet
          onClose={() => setInfoOpen(false)}
          notifyState={notifyState}
          notifyOn={notifyOn}
          currency={currency}
          onCurrency={changeCurrency}
        />
      )}

      {budgetOpen && (
        <BudgetSheet value={budget} onClose={() => setBudgetOpen(false)} onSave={changeBudget} />
      )}

      {form.open && (
        <SubForm
          initial={form.editing}
          prefill={form.prefill}
          preset={form.preset ?? null}
          onSave={handleSave}
          onClose={() => setForm({ open: false, editing: null })}
        />
      )}
    </div>
  );
}
