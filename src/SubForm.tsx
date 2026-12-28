import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  activeCurrency,
  currencySymbol,
  isoIn,
  samplePrice,
  type Cycle,
  type Status,
  type Sub,
  uid,
} from "./lib";
import { parseMessage } from "./parse";
import { findServiceTemplate, type ServiceTemplate } from "./directory";
import { useBackClose } from "./useBackClose";

interface Props {
  initial: Sub | null;
  onSave: (sub: Sub) => void;
  onClose: () => void;
  /** Text shared into the app, or pasted before the form opened. */
  prefill?: string | null;
  /** A known service picked from a quick-add chip. */
  preset?: ServiceTemplate | null;
}

interface Draft {
  name: string;
  price: string;
  cycle: Cycle;
  nextRenewal: string;
  isTrial: boolean;
  trialEnd: string;
  unused: boolean;
  cancelUrl: string;
  cancelNote: string;
}

const MAX_NAME = 80;
const NAME_TOO_LONG = `The name is too long. Use ${MAX_NAME} letters or less.`;

function draftFrom(sub: Sub | null, preset?: ServiceTemplate | null): Draft {
  if (sub) {
    return {
      name: sub.name,
      price: String(sub.price),
      cycle: sub.cycle,
      nextRenewal: sub.nextRenewal,
      isTrial: sub.isTrial,
      trialEnd: sub.trialEnd ?? isoIn(7),
      unused: sub.unused,
      cancelUrl: sub.cancelUrl ?? "",
      cancelNote: sub.cancelNote ?? "",
    };
  }
  if (preset) {
    const days = preset.defaultTrialDays;
    return {
      name: preset.name,
      price: "",
      cycle: preset.defaultCycle,
      nextRenewal: isoIn(days > 0 ? days : 30),
      isTrial: days > 0,
      trialEnd: isoIn(days > 0 ? days : 7),
      unused: false,
      cancelUrl: preset.cancelUrl,
      cancelNote: preset.cancelNote ?? "",
    };
  }
  return {
    name: "",
    price: "",
    cycle: "monthly",
    nextRenewal: isoIn(30),
    isTrial: false,
    trialEnd: isoIn(7),
    unused: false,
    cancelUrl: "",
    cancelNote: "",
  };
}

export default function SubForm({ initial, onSave, onClose, prefill, preset }: Props) {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(initial, preset));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [paste, setPaste] = useState(prefill ?? "");
  const [parsed, setParsed] = useState<{
    ok: boolean;
    message: string;
    /** A different currency named in the pasted text. */
    otherCurrency?: string | null;
  } | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const editing = initial !== null;

  // The back button closes the form; the page stays.
  useBackClose(true, onClose);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const read = (text: string) => {
    const result = parseMessage(text);
    if (!result.ok) {
      setParsed({ ok: false, message: result.reason });
      return;
    }
    // A known service brings its cancel page with it.
    const known = findServiceTemplate(result.draft.name);
    setDraft((d) => ({
      ...d,
      name: result.draft.name,
      price: String(result.draft.price),
      cycle: result.draft.cycle,
      isTrial: result.draft.isTrial,
      trialEnd: result.draft.date ?? d.trialEnd,
      nextRenewal: result.draft.date ?? d.nextRenewal,
      cancelUrl: d.cancelUrl || known?.cancelUrl || "",
      cancelNote: d.cancelNote || known?.cancelNote || "",
    }));
    // The same rule as a typed name: keep it, and say when it is too long.
    setErrors(result.draft.name.length > MAX_NAME ? { name: NAME_TOO_LONG } : {});
    const seen = result.draft.currency;
    setParsed({
      ok: true,
      message: "Filled from the message. Check the fields, then save.",
      otherCurrency: seen && seen !== activeCurrency().code ? seen : null,
    });
  };

  useEffect(() => {
    if (prefill && prefill.trim().length > 2) read(prefill);
    // Run once for the shared text that opened the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const name = draft.name.trim();
    const price = Number(draft.price);

    if (!name) next.name = "Give it a name.";
    else if (name.length > MAX_NAME) {
      next.name = NAME_TOO_LONG;
    }
    if (draft.price.trim() === "" || Number.isNaN(price) || price < 0) {
      next.price = "Enter a price of 0 or more.";
    }
    if (!draft.nextRenewal) next.nextRenewal = "Pick a date.";
    if (draft.isTrial && !draft.trialEnd) next.trialEnd = "Pick the trial end date.";

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    const status: Status = initial?.status ?? "active";
    const known = findServiceTemplate(name);
    const sub: Sub = {
      id: initial?.id ?? uid(),
      createdAt: initial?.createdAt ?? Date.now(),
      name,
      price,
      cycle: draft.cycle,
      nextRenewal: draft.isTrial ? draft.trialEnd : draft.nextRenewal,
      isTrial: draft.isTrial,
      trialEnd: draft.isTrial ? draft.trialEnd : null,
      status,
      unused: draft.unused,
      settled: initial?.settled ?? false,
      savedAmount: initial?.savedAmount ?? 0,
      cancelUrl: draft.cancelUrl || known?.cancelUrl,
      cancelNote: draft.cancelNote || known?.cancelNote,
    };
    onSave(sub);
  };

  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet rise" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--line)] bg-[var(--panel)] px-4 py-3">
          <h2 id="form-title" className="panel-title">
            {editing ? "Edit entry" : "New entry"}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close form"
          >
            Close
          </button>
        </div>

        <form onSubmit={submit} noValidate className="space-y-4 px-4 py-4">
          {!editing && (
            <details className="panel px-4 py-3" open={Boolean(prefill)}>
              <summary className="cursor-pointer text-sm font-medium text-[var(--green)]">
                Paste a payment message
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Paste a bank SMS or an email line. I read the name, price, cycle and date.
              </p>
              <textarea
                className="field mt-3"
                rows={3}
                maxLength={600}
                value={paste}
                onChange={(e) => {
                  setPaste(e.target.value);
                  setParsed(null);
                }}
                placeholder={`Netflix ${currencySymbol()}${samplePrice()}/month`}
                aria-label="Payment message"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => read(paste)}
                  disabled={paste.trim().length < 3}
                >
                  Read text
                </button>
                <span className="text-[11px] text-[var(--muted-2)]">Read on this device</span>
              </div>
              {parsed && (
                <p
                  className={`mt-2 text-xs leading-relaxed ${
                    parsed.ok ? "text-[var(--green)]" : "text-[var(--red)]"
                  }`}
                  role="status"
                >
                  {parsed.message}
                  {parsed.otherCurrency && (
                    <>
                      {" "}
                      <span className="block mt-1 text-[var(--muted)]">
                        The message shows {parsed.otherCurrency}. This app uses{" "}
                        {activeCurrency().code}.
                      </span>
                    </>
                  )}
                </p>
              )}
            </details>
          )}

          <div>
            <label className="field-label" htmlFor="name">
              Service name
            </label>
            <input
              id="name"
              ref={nameRef}
              autoFocus={!prefill}
              className="field"
              placeholder="Netflix, iCloud, Gym app…"
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <p className="mt-1 text-xs text-[var(--red)]">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="price">
                Price ({currencySymbol()})
              </label>
              <input
                id="price"
                className="field tnum"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0"
                value={draft.price}
                onChange={(e) => set("price", e.target.value)}
                aria-invalid={Boolean(errors.price)}
              />
              {errors.price && <p className="mt-1 text-xs text-[var(--red)]">{errors.price}</p>}
            </div>
            <div>
              <label className="field-label" htmlFor="cycle">
                Billing cycle
              </label>
              <select
                id="cycle"
                className="field"
                value={draft.cycle}
                onChange={(e) => set("cycle", e.target.value as Cycle)}
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="nextRenewal">
              Next renewal date
            </label>
            <input
              id="nextRenewal"
              className="field tnum"
              type="date"
              value={draft.nextRenewal}
              onChange={(e) => set("nextRenewal", e.target.value)}
              aria-invalid={Boolean(errors.nextRenewal)}
            />
            {errors.nextRenewal && (
              <p className="mt-1 text-xs text-[var(--red)]">{errors.nextRenewal}</p>
            )}
          </div>

          {draft.cancelUrl && (
            <p className="text-[11px] leading-relaxed text-[var(--muted-2)]">
              Cancel page saved. The entry gets a Go Cancel button.
            </p>
          )}

          <div className="panel px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[var(--amber)]">Free trial</p>
                <p className="text-xs text-[var(--muted)]">Warn me before it charges.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.isTrial}
                aria-label="Free trial"
                className="switch amber"
                onClick={() => set("isTrial", !draft.isTrial)}
              >
                <span className="switch-knob" />
              </button>
            </div>

            {draft.isTrial && (
              <div className="mt-3 rise">
                <label className="field-label" htmlFor="trialEnd">
                  Trial ends on
                </label>
                <input
                  id="trialEnd"
                  className="field tnum"
                  type="date"
                  value={draft.trialEnd}
                  onChange={(e) => set("trialEnd", e.target.value)}
                  aria-invalid={Boolean(errors.trialEnd)}
                />
                {errors.trialEnd && (
                  <p className="mt-1 text-xs text-[var(--red)]">{errors.trialEnd}</p>
                )}
                <p className="mt-2 text-xs text-[var(--muted)]">
                  Prices count from the trial end date.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm">Not using it</p>
              <p className="text-xs text-[var(--muted)]">Adds to your wasted money total.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.unused}
              aria-label="Not using it"
              className="switch"
              onClick={() => set("unused", !draft.unused)}
            >
              <span className="switch-knob" />
            </button>
          </div>

          <div className="flex gap-2 pt-1 pb-2">
            <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary flex-[1.6]">
              {editing ? "Save changes" : "Save entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
