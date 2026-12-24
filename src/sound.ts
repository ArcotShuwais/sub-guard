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
      master.gain.value = 0.32; // quiet by design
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
  peak = 0.07,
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
      tone(659, 0, 0.18);
      tone(880, 0.16, 0.3);
      break;
    case "ping":
      tone(988, 0, 0.32);
      tone(1976, 0, 0.16, "sine", 0.02);
      break;
    case "bell":
      tone(660, 0, 0.6);
      tone(990, 0, 0.45, "sine", 0.022);
      break;
    case "knock":
      tone(190, 0, 0.09, "triangle", 0.09);
      tone(165, 0.17, 0.09, "triangle", 0.09);
      break;
    default:
      break;
  }
}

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
    // Storage blocked: fall back to the default tone.
  }
  return "chime";
}

export function setChoice(id: ToneId): void {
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
    return { ok: false, reason: "This browser will not keep the file. The default tone is used." };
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
      return { ok: false, reason: "The file could not be stored. The default tone is used." };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "The file could not be stored. The default tone is used." };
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

/** Play a stored blob through an audio element. Data only, never code. */
function playBlob(blob: Blob): Promise<boolean> {
  return new Promise((resolve) => {
    let url = "";
    try {
      url = URL.createObjectURL(blob);
    } catch {
      resolve(false);
      return;
    }
    const audio = new Audio();
    audio.src = url;
    audio.volume = 0.5;
    const done = (ok: boolean) => {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve(ok);
    };
    audio.onended = () => done(true);
    audio.onerror = () => done(false);
    audio.play().then(
      () => undefined,
      () => done(false),
    );
  });
}

/** Play whatever the user picked. Returns false when nothing plays. */
export async function playSelected(): Promise<boolean> {
  const choice = getChoice();
  if (choice === "silent") return false;
  if (choice === "custom") {
    const stored = await getCustomSound();
    if (stored && (await playBlob(stored.blob))) return true;
    playTone("chime");
    return true;
  }
  playTone(choice);
  return true;
}
