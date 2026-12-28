import { useEffect, useRef, useState } from "react";
import { CURRENCIES, hasSavedBudget, loadBudget, loadSubs, saveBudget, saveSubs } from "./lib";
import { convertAmounts } from "./convert";
import { downloadBackup, importBackup } from "./backup";
import { useBackClose } from "./useBackClose";
import type { NotifyState } from "./notify";
import SoundSetting from "./SoundPicker";

export function notifyLabel(state: NotifyState, on: boolean): string {
  if (state === "unsupported") return "This browser has no notifications.";
  if (state === "blocked") return "Blocked. Allow notifications for this site in your browser.";
  if (state === "granted") return on ? "On for this device." : "Off.";
  return "Off. Turn on to get a reminder before a charge.";
}

/** The currency the saved amounts still use, kept so the offer comes back. */
const CONVERT_FROM_KEY = "subguard.convertFrom";

function loadConvertFrom(): string | null {
  try {
    return localStorage.getItem(CONVERT_FROM_KEY);
  } catch {
    return null;
  }
}

function saveConvertFrom(code: string | null): void {
  try {
    if (code) localStorage.setItem(CONVERT_FROM_KEY, code);
    else localStorage.removeItem(CONVERT_FROM_KEY);
  } catch {
    // Storage blocked: the offer still shows for this visit.
  }
}

function CheckIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}

export default function InfoSheet({
  onClose,
  notifyState,
  notifyOn,
  currency,
  onCurrency,
}: {
  onClose: () => void;
  notifyState: NotifyState;
  notifyOn: boolean;
  currency: string;
  onCurrency: (code: string) => void;
}) {
  /** The currency the saved amounts still use. Null hides the offer. */
  const [base, setBase] = useState<string | null>(() => loadConvertFrom());
  const [converted, setConverted] = useState(false);
  const [backupNote, setBackupNote] = useState<string | null>(null);
  const [backupBad, setBackupBad] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportJson = () => {
    const done = downloadBackup();
    setBackupBad(!done);
    setBackupNote(done ? "Backup file saved to your downloads." : "The browser blocked the file.");
  };

  const readFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = importBackup(String(reader.result ?? ""));
      if (!result.ok) {
        setBackupBad(true);
        setBackupNote(result.reason);
        return;
      }
      setBackupBad(false);
      setBackupNote(`Loaded ${result.count} entries. Opening the app again…`);
      window.setTimeout(() => window.location.reload(), 900);
    };
    reader.onerror = () => {
      setBackupBad(true);
      setBackupNote("The file could not be read.");
    };
    reader.readAsText(file);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // The back button closes this sheet; the page stays.
  useBackClose(true, onClose);

  const pick = (code: string) => {
    if (code === currency) return;
    const seen = base ?? currency;
    setBase(seen);
    saveConvertFrom(seen === code ? null : seen);
    setConverted(false);
    onCurrency(code);
  };

  /** One tap: change the saved prices and the budget with fixed rates. */
  const convert = () => {
    if (!base || base === currency) return;
    const withBudget = hasSavedBudget();
    const done = convertAmounts(loadSubs() ?? [], loadBudget(), base, currency, withBudget);
    saveSubs(done.subs);
    if (withBudget) saveBudget(done.budget);
    setBase(null);
    saveConvertFrom(null);
    setConverted(true);
    // Read the new numbers back from this device.
    window.location.reload();
  };

  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet rise" role="dialog" aria-modal="true" aria-labelledby="info-title">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--line)] bg-[var(--panel)] px-4 py-3">
          <h2 id="info-title" className="panel-title">
            Your data
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <div className="space-y-4 px-4 py-4">
          <div className="panel px-4 py-3">
            <p className="text-sm font-medium text-white">Currency</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Every amount uses this currency. Saved on this device.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {CURRENCIES.map((option) => {
                const on = option.code === currency;
                return (
                  <button
                    key={option.code}
                    type="button"
                    className={`cur-chip ${on ? "is-on" : ""}`}
                    aria-pressed={on}
                    aria-label={`Use ${option.code}`}
                    onClick={() => pick(option.code)}
                  >
                    <span className="cur-sym">{option.symbol}</span>
                    <span className="cur-code">{option.code}</span>
                  </button>
                );
              })}
            </div>
            {converted && (
              <p className="mt-3 text-xs leading-relaxed text-[var(--green)]" role="status">
                Saved amounts now use {currency}.
              </p>
            )}
            {base && base !== currency && (
              <div className="mt-3 border-t border-[var(--line)] pt-3">
                <p className="text-xs leading-relaxed text-[var(--muted)]">
                  Your saved amounts still use {base}.
                </p>
                <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={convert}>
                  Convert my saved amounts to {currency}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <p className="fact">
              <span className="fact-icon">
                <CheckIcon />
              </span>
              Your entries stay in this browser on this device. They are not sent anywhere.
            </p>
            <p className="fact">
              <span className="fact-icon">
                <CheckIcon />
              </span>
              No account and no sign-in. There is no server behind Sub Guard.
            </p>
            <p className="fact">
              <span className="fact-icon">
                <CheckIcon />
              </span>
              No ads, no analytics, no tracking. The page loads no other scripts.
            </p>
            <p className="fact">
              <span className="fact-icon">
                <CheckIcon />
              </span>
              Works offline after the first open. Icons and sounds come from this app, not from a
              network.
            </p>
            <p className="fact">
              <span className="fact-icon">
                <CheckIcon />
              </span>
              A sound you add is kept in this browser. It is only played as audio, never run.
            </p>
            <p className="fact">
              <span className="fact-icon">
                <CheckIcon />
              </span>
              Reminders use your phone's own notification system. They show while the app is
              installed and the phone allows them.
            </p>
          </div>

          <div className="panel px-4 py-3">
            <p className="text-sm font-medium text-white">Install</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Open the browser menu and pick "Add to Home screen" or "Install app". It then opens
              full screen and works offline.
            </p>
          </div>

          <div className="panel px-4 py-3">
            <p className="text-sm font-medium text-white">Backup</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Save a copy of every entry as one file. Load it again on this phone or a new one.
              No account is needed.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm" onClick={exportJson}>
                Export JSON
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => fileRef.current?.click()}
              >
                Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                aria-label="Backup file"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) readFile(file);
                }}
              />
            </div>
            {backupNote && (
              <p
                className={`mt-2 text-xs leading-relaxed ${
                  backupBad ? "text-[var(--red)]" : "text-[var(--green)]"
                }`}
                role="status"
              >
                {backupNote}
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted-2)]">
              An import replaces the entries on this device.
            </p>
          </div>

          <div className="panel px-4 py-3">
            <p className="text-sm font-medium text-white">Notifications</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              {notifyLabel(notifyState, notifyOn)}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted-2)]">
              Allow notifications in the browser to change this.
            </p>
          </div>

          <SoundSetting />

          <p className="text-xs leading-relaxed text-[var(--muted-2)]">
            Clearing this site's data in the browser erases every entry and your sound. There is
            no copy anywhere else.
          </p>

          <button type="button" className="btn btn-primary w-full" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
