import { useEffect, useState } from "react";
import { useBackClose } from "./useBackClose";
import { MAX_BUDGET, currencySymbol, minBudget, money0, quickBudgets } from "./lib";

/** Small sheet to set the monthly budget in the chosen currency. Saved on this device. */
export default function BudgetSheet({
  value,
  onClose,
  onSave,
}: {
  value: number;
  onClose: () => void;
  onSave: (next: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const [error, setError] = useState<string | null>(null);

  // The back button closes this sheet; the page stays.
  useBackClose(true, onClose);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = () => {
    const next = Number(text.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(next) || next < minBudget()) {
      setError(`Use an amount from ${money0(minBudget())} up.`);
      return;
    }
    onSave(Math.min(MAX_BUDGET, Math.round(next)));
  };

  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet rise" role="dialog" aria-modal="true" aria-labelledby="budget-title">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--line)] bg-[var(--panel)] px-4 py-3">
          <h2 id="budget-title" className="panel-title">
            Monthly budget
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="space-y-4 px-4 py-4">
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            The ring fills against this amount. It is a guide on this device, not a bank limit.
          </p>

          <label className="budget-input">
            <span className="budget-input-sign">{currencySymbol()}</span>
            <input
              type="number"
              inputMode="decimal"
              min={minBudget()}
              max={MAX_BUDGET}
              step={1}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setError(null);
              }}
              aria-label="Monthly budget"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            {quickBudgets().map((amount) => (
              <button
                key={amount}
                type="button"
                className={`btn btn-sm ${Number(text) === amount ? "btn-amber" : ""}`}
                onClick={() => {
                  setText(String(amount));
                  setError(null);
                }}
              >
                {money0(amount)}
              </button>
            ))}
          </div>

          {error && (
            <p className="text-xs leading-relaxed text-[var(--red)]" role="alert">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button type="button" className="btn btn-primary flex-1" onClick={save}>
              Save budget
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-[var(--muted-2)]">
            Saved on this device with your entries. {money0(minBudget())} is the smallest amount.
          </p>
        </div>
      </div>
    </div>
  );
}
