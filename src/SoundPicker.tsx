import { useEffect, useRef, useState } from "react";
import {
  MAX_SOUND_BYTES,
  TONES,
  getChoice,
  getCustomSound,
  playSelected,
  playTone,
  primeCustomSound,
  removeCustomSound,
  saveCustomSound,
  setChoice,
  toneLabel,
  type CustomSound,
  type ToneId,
} from "./sound";
import { notificationState, showTestNotification } from "./notify";

/** Name of the saved file, kept small so the row shows it before the sheet opens. */
const NAME_KEY = "subguard.sound.name";

function readName(): string | null {
  try {
    return localStorage.getItem(NAME_KEY);
  } catch {
    return null;
  }
}

function writeName(name: string | null): void {
  try {
    if (name) localStorage.setItem(NAME_KEY, name);
    else localStorage.removeItem(NAME_KEY);
  } catch {
    // Storage blocked: the name shows after the file is read instead.
  }
}

/** Alert sound picker: built-in tones plus one sound from the user's phone. */
export default function SoundSetting() {
  const [choice, setChoiceState] = useState<ToneId>(() => getChoice());
  const [custom, setCustom] = useState<CustomSound | null>(null);
  const [savedName, setSavedName] = useState<string | null>(() => readName());
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    void getCustomSound().then((stored) => {
      if (!alive) return;
      setCustom(stored);
      // Keep the file ready, and read the saved choice back from storage.
      primeCustomSound(stored ? stored.blob : null);
      setChoiceState(getChoice());
      if (stored) {
        setSavedName(stored.name);
        writeName(stored.name);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => () => primeCustomSound(null), []);

  const choose = (id: ToneId) => {
    setChoice(id);
    setChoiceState(id);
    setError(null);
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNote(null);
    const result = await saveCustomSound(file);
    if (!result.ok) {
      setError(result.reason ?? "The file could not be stored.");
      return;
    }
    const stored = await getCustomSound();
    setCustom(stored);
    primeCustomSound(stored ? stored.blob : null);
    const name = stored?.name ?? file.name;
    setSavedName(name);
    writeName(name);
    choose("custom");
    setNote("Your sound is saved on this device. Press Test sound to hear it.");
  };

  const drop = async () => {
    await removeCustomSound();
    setCustom(null);
    setSavedName(null);
    writeName(null);
    primeCustomSound(null);
    setChoiceState(getChoice());
    setNote("Your sound is removed. Chime is used now.");
  };

  const test = async () => {
    setError(null);
    setNote(null);
    const result = await playSelected();
    if (!result.ok) {
      // The saved choice never changes here. Only the reason is shown.
      if (result.silent) setNote("This sound is set to Silent.");
      else setError(result.message ?? "The sound did not play.");
      return;
    }
    const state = notificationState();
    if (state === "granted") {
      await showTestNotification();
      setNote("Sound and a sample notification sent.");
      return;
    }
    setNote("Sound played. Turn notifications on for a sample notification.");
  };

  return (
    <div className="panel px-4 py-3">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>
          <span className="block text-sm font-medium text-white">Alert sound</span>
          <span className="mt-0.5 block text-xs text-[var(--muted)]">
            {toneLabel(choice, custom?.name ?? savedName)}
          </span>
        </span>
        <span className="text-xs text-[var(--green)]">{open ? "Hide" : "Change"}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          <ul className="space-y-1">
            {TONES.map((t) => {
              const on = choice === t.id;
              return (
                <li key={t.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose(t.id)}
                    className={`flex flex-1 items-baseline gap-2 rounded-xl px-3 py-2 text-left ${
                      on ? "bg-[rgba(127,242,195,0.12)]" : ""
                    }`}
                  >
                    <span className={`text-sm ${on ? "text-[var(--green)]" : "text-white"}`}>
                      {t.label}
                    </span>
                    <span className="text-[11px] text-[var(--muted-2)]">{t.hint}</span>
                  </button>
                  {t.id !== "silent" && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => playTone(t.id)}
                      aria-label={`Play ${t.label}`}
                    >
                      Play
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="border-t border-[var(--line)] pt-3">
            <p className="text-sm text-white">Use my own sound</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              An audio file from this phone, up to 5 MB. It stays on this device.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
                Choose a file
              </button>
              {custom && (
                <>
                  <button
                    type="button"
                    className={`btn btn-sm ${choice === "custom" ? "btn-amber" : ""}`}
                    onClick={() => {
                      choose("custom");
                      setNote("Your sound is used for reminders.");
                    }}
                  >
                    Use my sound
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={drop}>
                    Remove
                  </button>
                </>
              )}
            </div>
            {custom && (
              <p className="mt-2 truncate text-[11px] text-[var(--muted-2)]">
                {custom.name} · {Math.max(1, Math.round(custom.size / 1024))} KB
              </p>
            )}
            <p className="mt-1 text-[11px] text-[var(--muted-2)]">
              The file is played as audio only. It is never run as code.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
            <button type="button" className="btn btn-sm" onClick={test}>
              Test sound
            </button>
            <span className="text-[11px] text-[var(--muted-2)]">
              Limit {Math.round(MAX_SOUND_BYTES / (1024 * 1024))} MB
            </span>
          </div>

          {note && (
            <p className="text-xs leading-relaxed text-[var(--green)]" role="status">
              {note}
            </p>
          )}
          {error && (
            <p className="text-xs leading-relaxed text-[var(--red)]" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
