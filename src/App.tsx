import { useEffect, useMemo, useState } from "react";
import SubForm from "./SubForm";
import {
  CYCLE_LABEL,
  daysUntil,
  effectiveDate,
  formatDate,
  formatShortDate,
  loadSubs,
  markSeeded,
  money,
  money0,
  monthlyCost,
  parseDate,
  relativeDay,
  sampleSubs,
  saveSubs,
  wasSeeded,
  type Sub,
} from "./lib";

type Filter = "all" | "active" | "trial" | "cancelled";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "trial", label: "Trials" },
  { id: "cancelled", label: "Cancelled" },
];

const CYCLE_SHORT: Record<Sub["cycle"], string> = {
  weekly: "/wk",
  monthly: "/mo",
  yearly: "/yr",
};

function initialSubs(): Sub[] {
  const stored = loadSubs();
  if (stored !== null) return stored;
  if (wasSeeded()) return [];
  const seeded = sampleSubs();
  saveSubs(seeded);
  markSeeded();
  return seeded;
}

export default function App() {
  const [subs, setSubs] = useState<Sub[]>(initialSubs);
  const [form, setForm] = useState<{ open: boolean; editing: Sub | null }>({
    open: false,
    editing: null,
  });
  const [filter, setFilter] = useState<Filter>("all");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [storageBlocked, setStorageBlocked] = useState(false);

  useEffect(() => {
    setStorageBlocked(!saveSubs(subs));
  }, [subs]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(null), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  const active = useMemo(() => subs.filter((s) => s.status === "active"), [subs]);
  const trials = useMemo(() => active.filter((s) => s.isTrial), [active]);
  const perMonth = useMemo(
    () => active.reduce((sum, s) => sum + monthlyCost(s), 0),
    [active],
  );
  const perYear = perMonth * 12;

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

  const visible = useMemo(() => {
    const list = subs.filter((s) => {
      if (filter === "active") return s.status === "active";
      if (filter === "trial") return s.status === "active" && s.isTrial;
      if (filter === "cancelled") return s.status === "cancelled";
      return true;
    });
    return list.sort((a, b) => {
      if (a.status !== b.status) return a.status === "active" ? -1 : 1;
      return daysUntil(effectiveDate(a)) - daysUntil(effectiveDate(b));
    });
  }, [subs, filter]);

  const openAdd = () => setForm({ open: true, editing: null });
  const openEdit = (sub: Sub) => setForm({ open: true, editing: sub });

  const handleSave = (sub: Sub) => {
    setSubs((list) =>
      list.some((s) => s.id === sub.id)
        ? list.map((s) => (s.id === sub.id ? sub : s))
        : [sub, ...list],
    );
    setForm({ open: false, editing: null });
    setToast(`${sub.name} saved`);
  };

  const toggleStatus = (sub: Sub) => {
    const nextStatus = sub.status === "active" ? "cancelled" : "active";
    setSubs((list) =>
      list.map((s) => (s.id === sub.id ? { ...s, status: nextStatus } : s)),
    );
    setToast(
      nextStatus === "cancelled" ? `${sub.name} cancelled` : `${sub.name} is active again`,
    );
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

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="crt min-h-dvh bg-[var(--bg)]">
      <div className="safe-bottom mx-auto w-full max-w-[560px] px-4">
        <header className="pt-6 pb-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] tracking-[0.3em] text-[var(--muted)]">
                DAILY MONEY GUARD
              </p>
              <h1 className="font-pixel glow mt-1 text-[3.1rem] leading-[0.9] text-[var(--green)]">
                SUB GUARD
                <span className="blink ml-1 text-[var(--amber)]">_</span>
              </h1>
            </div>
            <div className="mt-1 shrink-0 text-right text-[10px] leading-relaxed text-[var(--muted)]">
              <p className="flex items-center justify-end gap-1 text-[var(--green)]">
                <span className="inline-block h-2 w-2 rounded-full bg-[var(--green)] shadow-[0_0_8px_var(--green)]" />
                LOCAL
              </p>
              <p className="tnum">{today}</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-[var(--green-soft)]">
            Track every free trial and small subscription. Cancel before the charge.
          </p>
          <p
            className={`mt-2 text-[10px] tracking-[0.14em] ${
              storageBlocked ? "text-[var(--red)]" : "text-[var(--muted)]"
            }`}
          >
            {storageBlocked
              ? "! STORAGE BLOCKED — CHANGES WILL NOT SURVIVE RELOAD"
              : "● AUTO-SAVED ON THIS DEVICE · NO ACCOUNT"}
          </p>
        </header>

        {warnings.length > 0 && (
          <section className="mb-5 space-y-3" aria-label="Trial warnings">
            {warnings.map((trial) => {
              const end = effectiveDate(trial);
              const days = daysUntil(end);
              const ended = days < 0;
              return (
                <div
                  key={trial.id}
                  className={`alert-card rise p-4 ${ended ? "ended" : ""}`}
                  role="alert"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p
                      className={`flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] ${
                        ended ? "text-[var(--red)]" : "text-[var(--amber)]"
                      }`}
                    >
                      <span className="text-base leading-none">{ended ? "✖" : "⚠"}</span>
                      {ended ? "TRIAL OVER" : "TRIAL ENDING"}
                    </p>
                    <span
                      className={`pulse text-[11px] font-bold tracking-[0.14em] ${
                        ended ? "text-[var(--red)]" : "text-[var(--amber)]"
                      }`}
                    >
                      {days === 0
                        ? "ENDS TODAY"
                        : ended
                          ? `${Math.abs(days)}D AGO`
                          : `${days} DAY${days === 1 ? "" : "S"}`}
                    </span>
                  </div>

                  <p className="font-pixel mt-1 text-3xl leading-tight text-[var(--green)]">
                    {trial.name}
                  </p>
                  <p className="mt-1 text-sm text-[var(--green-soft)]">
                    {ended ? "Trial ended on " : "Charges on "}
                    <strong className="text-[var(--amber)]">{formatDate(end)}</strong>
                    {" · "}
                    {money(trial.price)} {CYCLE_LABEL[trial.cycle]}
                  </p>
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    {ended
                      ? "Check your account. A charge may have gone through. Cancel now if you do not want it."
                      : "Cancel today to avoid this charge."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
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
                      onClick={() => openEdit(trial)}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        <section className="mb-5" aria-label="Totals">
          <div className="grid grid-cols-2 gap-3">
            <div className="panel p-3.5">
              <p className="text-[10px] tracking-[0.16em] text-[var(--muted)]">
                PER MONTH
              </p>
              <p className="font-pixel glow tnum mt-1 text-[2.15rem] leading-none text-[var(--green)]">
                {money0(perMonth)}
              </p>
              <p className="mt-1 text-[10px] text-[var(--muted)]">active only</p>
            </div>
            <div className="panel p-3.5">
              <p className="text-[10px] tracking-[0.16em] text-[var(--muted)]">
                PER YEAR
              </p>
              <p className="font-pixel tnum mt-1 text-[2.15rem] leading-none text-[var(--amber)]">
                {money0(perYear)}
              </p>
              <p className="mt-1 text-[10px] text-[var(--muted)]">month × 12</p>
            </div>
            <div className="panel flex items-center justify-between p-3.5">
              <div>
                <p className="text-[10px] tracking-[0.16em] text-[var(--muted)]">ACTIVE</p>
                <p className="font-pixel tnum mt-1 text-[2.15rem] leading-none">
                  {String(active.length).padStart(2, "0")}
                </p>
              </div>
              <span className="text-[10px] text-[var(--muted)]">items</span>
            </div>
            <div className="panel flex items-center justify-between p-3.5">
              <div>
                <p className="text-[10px] tracking-[0.16em] text-[var(--muted)]">
                  TRIALS
                </p>
                <p className="font-pixel tnum mt-1 text-[2.15rem] leading-none text-[var(--amber)]">
                  {String(trials.length).padStart(2, "0")}
                </p>
              </div>
              <span className="text-[10px] text-[var(--muted)]">running</span>
            </div>
          </div>
        </section>

        <section className="panel mb-5" aria-labelledby="next-title">
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 id="next-title" className="panel-title">
              Renews next
            </h2>
            <span className="text-[10px] tracking-[0.12em] text-[var(--muted)]">
              30 DAYS
            </span>
          </div>
          <div className="rule mx-4 mt-3" />
          {upcoming.length === 0 ? (
            <p className="px-4 py-5 text-sm text-[var(--muted)]">
              Nothing renews in the next 30 days. All clear.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {upcoming.map(({ sub, days }) => (
                <li key={sub.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-11 shrink-0 border border-[var(--line)] bg-[var(--bg-deep)] py-1 text-center">
                    <p className="font-pixel tnum text-xl leading-none text-[var(--green)]">
                      {String(parseDate(effectiveDate(sub)).getDate()).padStart(2, "0")}
                    </p>
                    <p className="mt-0.5 text-[9px] uppercase tracking-wider text-[var(--muted)]">
                      {parseDate(effectiveDate(sub)).toLocaleDateString("en-IN", {
                        month: "short",
                      })}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{sub.name}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {relativeDay(days)}
                      {sub.isTrial ? " · trial ends" : " · renews"}
                    </p>
                  </div>
                  <p className="tnum shrink-0 text-right text-sm">
                    {money(sub.price)}
                    <span className="block text-[10px] text-[var(--muted)]">
                      {CYCLE_SHORT[sub.cycle]}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel mb-5" aria-labelledby="cancel-title">
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 id="cancel-title" className="panel-title">
              Cancel list
            </h2>
            <span className="text-[10px] tracking-[0.12em] text-[var(--muted)]">
              COST / MONTH
            </span>
          </div>
          <p className="px-4 pt-2 text-xs text-[var(--muted)]">
            Most expensive first. Drop the top one to save the most.
          </p>
          <div className="rule mx-4 mt-3" />
          {cancelList.length === 0 ? (
            <p className="px-4 py-5 text-sm text-[var(--muted)]">
              No active subscriptions. Nothing to cut.
            </p>
          ) : (
            <ol className="divide-y divide-[var(--line)]">
              {cancelList.map((sub, index) => (
                <li
                  key={sub.id}
                  className={`flex items-center gap-3 px-4 py-3 ${
                    index === 0 ? "bg-[rgba(255,176,0,0.04)]" : ""
                  }`}
                >
                  <span
                    className={`font-pixel tnum w-7 text-xl ${
                      index === 0 ? "text-[var(--amber)]" : "text-[var(--green-dim)]"
                    }`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{sub.name}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {money(sub.price)} {CYCLE_LABEL[sub.cycle]}
                      {sub.unused ? " · unused" : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`tnum font-pixel text-xl leading-none ${
                        index === 0 ? "text-[var(--amber)]" : "text-[var(--green)]"
                      }`}
                    >
                      {money0(monthlyCost(sub))}
                    </p>
                    <p className="text-[9px] text-[var(--muted)]">per month</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm shrink-0"
                    onClick={() => toggleStatus(sub)}
                    aria-label={`Mark ${sub.name} as cancelled`}
                  >
                    DROP
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        {wasted.length > 0 && (
          <section className="mb-5" aria-label="Wasted money">
            <div className="alert-card ended flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <p className="text-[10px] tracking-[0.2em] text-[var(--red)]">
                  WASTED MONEY
                </p>
                <p className="font-pixel tnum mt-0.5 text-2xl leading-none text-[var(--red)]">
                  {money0(wastedPerMonth)} / mo
                </p>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {wasted.length} active {wasted.length === 1 ? "item" : "items"} you do not
                  use · {money0(wastedPerMonth * 12)} a year
                </p>
              </div>
              <span className="text-2xl leading-none text-[var(--red)]" aria-hidden>
                ✖
              </span>
            </div>
          </section>
        )}

        <section className="mb-6" aria-labelledby="all-title">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="all-title" className="panel-title">
              All entries
            </h2>
            <span className="tnum text-[10px] text-[var(--muted)]">
              {subs.length} TOTAL
            </span>
          </div>

          <div
            className="mb-3 grid grid-cols-4 gap-1 rounded-md border border-[var(--line)] bg-[var(--bg-deep)] p-1"
            role="group"
            aria-label="Filter entries"
          >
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
                  className={`min-h-10 rounded px-1 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                    selected
                      ? "bg-[rgba(51,255,102,0.14)] text-[var(--green)] shadow-[inset_0_0_0_1px_var(--green-dim)]"
                      : "text-[var(--muted)] hover:text-[var(--green)]"
                  }`}
                >
                  {item.label}
                  <span className="tnum ml-1 text-[10px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          {visible.length === 0 ? (
            <div className="panel px-4 py-8 text-center">
              <p className="font-pixel text-3xl text-[var(--green-dim)]">[ EMPTY ]</p>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {subs.length === 0
                  ? "No entries yet. Add a free trial or a subscription to start."
                  : "No entries in this filter."}
              </p>
              {subs.length === 0 && (
                <button type="button" className="btn btn-primary mt-4" onClick={openAdd}>
                  + Add first entry
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {visible.map((sub) => {
                const isCancelled = sub.status === "cancelled";
                const days = daysUntil(effectiveDate(sub));
                return (
                  <li
                    key={sub.id}
                    className={`panel p-3.5 ${isCancelled ? "opacity-60" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p
                          className={`truncate text-[15px] font-semibold ${
                            isCancelled ? "line-through decoration-[var(--muted)]" : ""
                          }`}
                        >
                          {sub.name}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {sub.isTrial && !isCancelled && (
                            <span className="rounded-sm border border-[var(--amber)] px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[var(--amber)]">
                              TRIAL
                            </span>
                          )}
                          {sub.unused && !isCancelled && (
                            <span className="rounded-sm border border-[var(--red)] px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[var(--red)]">
                              UNUSED
                            </span>
                          )}
                          {isCancelled && (
                            <span className="rounded-sm border border-[var(--green-dim)] px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[var(--muted)]">
                              CANCELLED
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tnum text-[15px] font-semibold">
                          {money(sub.price)}
                          <span className="text-[11px] text-[var(--muted)]">
                            {CYCLE_SHORT[sub.cycle]}
                          </span>
                        </p>
                        <p className="tnum text-[10px] text-[var(--muted)]">
                          ≈ {money0(monthlyCost(sub))}/mo
                        </p>
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] text-[var(--muted)]">
                      {isCancelled ? (
                        <>Cancelled · no charges counted</>
                      ) : sub.isTrial ? (
                        <>
                          Trial ends{" "}
                          <span className="tnum text-[var(--green-soft)]">
                            {formatShortDate(effectiveDate(sub))}
                          </span>
                          {" · "}
                          <span
                            className={
                              days <= 2 ? "font-semibold text-[var(--amber)]" : ""
                            }
                          >
                            {relativeDay(days)}
                          </span>
                        </>
                      ) : (
                        <>
                          Renews{" "}
                          <span className="tnum text-[var(--green-soft)]">
                            {formatDate(effectiveDate(sub))}
                          </span>
                          {" · "}
                          {relativeDay(days)}
                        </>
                      )}
                    </p>

                    <div className="row-actions mt-3">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => openEdit(sub)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${isCancelled ? "" : "btn-amber"}`}
                        onClick={() => toggleStatus(sub)}
                      >
                        {isCancelled ? "Reactivate" : "Mark cancelled"}
                      </button>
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
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <footer className="mb-4 border-t border-[var(--line)] pt-4 text-[11px] leading-relaxed text-[var(--muted)]">
          <p>
            Data lives in this browser only. No account, no server. Clearing site data
            erases it.
          </p>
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
          </div>
          <p className="mt-4 font-pixel text-sm text-[var(--green-dim)]">
            SUB GUARD v1.0 · BUILT FOR DAILY LIFE
          </p>
        </footer>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto max-w-[560px] bg-gradient-to-t from-[var(--bg)] via-[var(--bg)] to-transparent px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-6">
          <button
            type="button"
            className="btn btn-primary h-12 w-full text-[13px]"
            onClick={openAdd}
          >
            + Add subscription or trial
          </button>
        </div>
      </div>

      {toast && (
        <div
          className="rise fixed left-1/2 top-4 z-50 w-[min(90vw,420px)] -translate-x-1/2 rounded border border-[var(--green-dim)] bg-[var(--panel-2)] px-3 py-2 text-center text-xs text-[var(--green)] shadow-[0_0_20px_rgba(0,0,0,0.6)]"
          role="status"
        >
          {toast}
        </div>
      )}

      {form.open && (
        <SubForm
          initial={form.editing}
          onSave={handleSave}
          onClose={() => setForm({ open: false, editing: null })}
        />
      )}
    </div>
  );
}
