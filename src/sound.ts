/** Alert sounds made in the app with Web Audio. No audio files, no network. */

export type ToneId = "chime" | "ping" | "bell" | "knock" | "silent" | "custom";

export const TONES: { id: ToneId; label: string; hint: string }[] = [
  { id: "chime", label: "Chime", hint: "Two rising notes" },
  { id: "ping", label: "Ping", hint: "One clear tone" },
  { id: "bell", label: "Bell", hint: "A soft overtone" },
  { id: "knock", label: "Knock", hint: "Two low taps" },
  { id: "silent", label: "Silent", hint: "No sound" },
];

const CHOICE_KEY = "subguard.sound";
const DB_NAME = "subguard-media";
const STORE = "sounds";
const CUSTOM_KEY = "alert";
export const MAX_SOUND_BYTES = 5 * 1024 * 1024;

/** Full level on the output. Each tone stays under this, so it never clips. */
const MASTER_GAIN = 0.9;

/**
 * Level for your own sound file. Below full scale, so a quiet file stays quiet
 * and the phone's own media volume still sets how loud it is.
 */
const CUSTOM_VOLUME = 0.6;

let audioContext: AudioContext | null = null;
let master: GainNode | null = null;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function ensureAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioContext) {
    try {
      audioContext = new Ctor();
      master = audioContext.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(audioContext.destination);
    } catch {
      return null;
    }
  }
  if (audioContext.state === "suspended") {
    void audioContext.resume().catch(() => undefined);
  }
  return audioContext;
}

function tone(
  frequency: number,
  start: number,
  duration: number,
  type: OscillatorType = "sine",
  peak = 0.28,
): void {
  const ctx = ensureAudio();
  if (!ctx || !master) return;
  const at = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(at);
  osc.stop(at + duration + 0.05);
}

/** Play one of the built-in tones. Must follow a tap by the user. */
export function playTone(id: ToneId): void {
  if (id === "silent" || id === "custom") return;
  const ctx = ensureAudio();
  if (!ctx) return;
  switch (id) {
    case "chime":
      tone(659, 0, 0.18, "sine", 0.24);
      tone(880, 0.16, 0.3, "sine", 0.26);
      break;
    case "ping":
      tone(988, 0, 0.32, "sine", 0.3);
      tone(1976, 0, 0.16, "sine", 0.07);
      break;
    case "bell":
      tone(660, 0, 0.6, "sine", 0.28);
      tone(990, 0, 0.45, "sine", 0.09);
      break;
    case "knock":
      tone(190, 0, 0.09, "triangle", 0.34);
      tone(165, 0.17, 0.09, "triangle", 0.34);
      break;
    default:
      break;
  }
}

/** Kept in memory too, so a browser with blocked storage still plays your sound. */
let sessionChoice: ToneId | null = null;

export function getChoice(): ToneId {
  try {
    const raw = localStorage.getItem(CHOICE_KEY);
    if (
      raw === "chime" ||
      raw === "ping" ||
      raw === "bell" ||
      raw === "knock" ||
      raw === "silent" ||
      raw === "custom"
    ) {
      return raw;
    }
  } catch {
    // Storage blocked: the choice made in this session still counts.
    if (sessionChoice) return sessionChoice;
  }
  return sessionChoice ?? "chime";
}

export function setChoice(id: ToneId): void {
  sessionChoice = id;
  try {
    localStorage.setItem(CHOICE_KEY, id);
  } catch {
    // Storage blocked: the choice still works for this session.
  }
}

export function toneLabel(id: ToneId, customName?: string | null): string {
  if (id === "custom") return customName ? `My sound · ${customName}` : "My sound";
  return TONES.find((t) => t.id === id)?.label ?? "Chime";
}

/* ---------- Own sound, kept in IndexedDB ---------- */

export interface CustomSound {
  name: string;
  size: number;
  blob: Blob;
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, 1);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export async function getCustomSound(): Promise<CustomSound | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(CUSTOM_KEY);
      request.onsuccess = () => {
        const value = request.result as CustomSound | undefined;
        resolve(value && value.blob instanceof Blob ? value : null);
      };
      request.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export interface SoundSaveResult {
  ok: boolean;
  reason?: string;
}

export async function saveCustomSound(file: File): Promise<SoundSaveResult> {
  if (file.size === 0) return { ok: false, reason: "That file is empty." };
  if (file.size > MAX_SOUND_BYTES) {
    return { ok: false, reason: "That file is over 5 MB. Pick a smaller one." };
  }
  const type = file.type || "";
  if (type && !type.startsWith("audio/")) {
    return { ok: false, reason: "That is not an audio file. Pick an audio file." };
  }
  const db = await openDb();
  if (!db) {
    return { ok: false, reason: "This browser will not keep the file. Pick a smaller file." };
  }
  try {
    const value: CustomSound = { name: file.name.slice(0, 60), size: file.size, blob: file };
    const ok = await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, CUSTOM_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
    if (!ok) {
      return { ok: false, reason: "The file could not be stored. Try a smaller file." };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "The file could not be stored. Try a smaller file." };
  } finally {
    db.close();
  }
}

export async function removeCustomSound(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(CUSTOM_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
  if (getChoice() === "custom") setChoice("chime");
}

/* ---------- Playing the stored file ---------- */

let customAudio: HTMLAudioElement | null = null;
let customUrl: string | null = null;

function forgetCustom(): void {
  if (customAudio) {
    try {
      customAudio.pause();
    } catch {
      // Nothing loaded: nothing to pause.
    }
    customAudio.removeAttribute("src");
    customAudio = null;
  }
  if (customUrl) {
    const old = customUrl;
    customUrl = null;
    // Keep the old URL alive for a while: a player may still be reading it.
    window.setTimeout(() => URL.revokeObjectURL(old), 30000);
  }
}

/**
 * Keep the stored file ready in an audio element, so a tap can start it at
 * once. Some phones block sound that starts after a long wait.
 */
export function primeCustomSound(blob: Blob | null): void {
  forgetCustom();
  if (!blob) return;
  let url = "";
  try {
    url = URL.createObjectURL(blob);
  } catch {
    return;
  }
  const audio = new Audio();
  audio.preload = "auto";
  audio.volume = CUSTOM_VOLUME;
  audio.setAttribute("playsinline", "");
  audio.setAttribute("aria-hidden", "true");
  audio.src = url;
  customUrl = url;
  customAudio = audio;
  try {
    audio.load();
  } catch {
    // The element still tries to play on demand.
  }
}

function mediaMessage(audio: HTMLAudioElement, err?: unknown): string {
  const name =
    err && typeof err === "object" && "name" in err ? String((err as { name?: string }).name) : "";
  if (name === "NotAllowedError") return "The phone blocked the sound. Tap Test sound again.";
  if (name === "NotSupportedError") {
    return "This phone cannot play that audio format. Pick a different file.";
  }
  const code = audio.error?.code ?? 0;
  if (code === 1) return "The sound stopped early. Tap Test sound again.";
  if (code === 2) return "This phone cannot read that audio file. Pick a different file.";
  if (code === 3) return "That audio file looks damaged. Pick a different file.";
  if (code === 4) return "This phone cannot play that audio format. Pick a different file.";
  return "This phone could not play that file. Pick a different file.";
}

async function playCustom(): Promise<PlayResult> {
  if (!customAudio) {
    const stored = await getCustomSound();
    if (!stored) {
      return { ok: false, message: "Your sound is not in this browser now. Pick it again." };
    }
    primeCustomSound(stored.blob);
  }
  const audio = customAudio;
  if (!audio) return { ok: false, message: "This browser cannot play a saved file." };
  audio.volume = CUSTOM_VOLUME;
  try {
    audio.currentTime = 0;
  } catch {
    // Some formats cannot seek: play from the start anyway.
  }
  try {
    await audio.play();
    return { ok: true };
  } catch (err) {
    // No fallback tone and no change of the saved choice: say what happened.
    return { ok: false, message: mediaMessage(audio, err) };
  }
}

export interface PlayResult {
  ok: boolean;
  /** True when the choice is Silent, so nothing was supposed to play. */
  silent?: boolean;
  message?: string;
}

/** Play whatever the user picked. Reads the choice back from storage first. */
export async function playSelected(): Promise<PlayResult> {
  const choice = getChoice();
  if (choice === "silent") return { ok: false, silent: true };
  if (choice === "custom") return playCustom();
  playTone(choice);
  return { ok: true };
}
