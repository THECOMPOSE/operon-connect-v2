export interface SoundboardItem {
  id: string;
  label: string;
}

export const SOUNDBOARD_ITEMS: SoundboardItem[] = [
  { id: "chime", label: "Chime" },
  { id: "pop", label: "Pop" },
  { id: "ding", label: "Ding" },
  { id: "horn", label: "Horn" },
  { id: "chord", label: "Warm Chord" },
  { id: "alert", label: "Signal" },
];

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedCtx) sharedCtx = new AudioCtor();
  if (sharedCtx.state === "suspended") {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  offset = 0,
  endFreq?: number,
): void {
  const start = ctx.currentTime + offset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playSoundboardEffect(soundId: string): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (soundId) {
    case "chime":
      playTone(ctx, 523.25, 0.35, "sine", 0.14, 0);
      playTone(ctx, 659.25, 0.4, "sine", 0.12, 0.09);
      playTone(ctx, 783.99, 0.5, "sine", 0.1, 0.18);
      break;
    case "pop":
      playTone(ctx, 260, 0.12, "sine", 0.2, 0, 620);
      break;
    case "ding":
      playTone(ctx, 1046.5, 0.5, "triangle", 0.15, 0);
      break;
    case "horn":
      playTone(ctx, 220, 0.28, "sawtooth", 0.08, 0);
      playTone(ctx, 277.18, 0.28, "sawtooth", 0.08, 0);
      playTone(ctx, 329.63, 0.28, "sawtooth", 0.08, 0);
      break;
    case "chord":
      playTone(ctx, 261.63, 0.65, "triangle", 0.1, 0);
      playTone(ctx, 329.63, 0.65, "triangle", 0.08, 0.03);
      playTone(ctx, 392.0, 0.65, "triangle", 0.08, 0.06);
      playTone(ctx, 493.88, 0.7, "sine", 0.07, 0.09);
      break;
    case "alert":
      playTone(ctx, 660, 0.14, "sine", 0.12, 0);
      playTone(ctx, 880, 0.2, "sine", 0.12, 0.16);
      break;
    default:
      playTone(ctx, 440, 0.18, "sine", 0.1, 0);
      break;
  }
}

export const RINGTONE_OPTIONS: Array<{ id: "signal" | "warm_bell" | "minimal_chime" | "soft_arpeggio"; label: string; desc: string }> = [
  { id: "signal", label: "Signal Pulse", desc: "Crisp two-note call tone tuned for headphones." },
  { id: "warm_bell", label: "Warm Bell", desc: "Gentle harmonic bell suitable for quiet workspaces." },
  { id: "minimal_chime", label: "Minimal Chime", desc: "Clean single ascending interval." },
  { id: "soft_arpeggio", label: "Soft Arpeggio", desc: "Balanced four-note studio motif." },
];

export function playStartupSound(volume = 65): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const scale = Math.max(0, Math.min(1, volume / 100));
  if (scale <= 0.01) return;
  playTone(ctx, 220, 0.55, "sine", 0.09 * scale, 0);
  playTone(ctx, 329.63, 0.65, "triangle", 0.07 * scale, 0.08);
  playTone(ctx, 440, 0.75, "sine", 0.08 * scale, 0.16);
  playTone(ctx, 659.25, 0.9, "sine", 0.06 * scale, 0.28);
}

export function playRingtone(
  id: "signal" | "warm_bell" | "minimal_chime" | "soft_arpeggio",
  volume = 65,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const scale = Math.max(0, Math.min(1, volume / 100));
  if (scale <= 0.01) return;
  switch (id) {
    case "warm_bell":
      playTone(ctx, 523.25, 0.45, "triangle", 0.14 * scale, 0);
      playTone(ctx, 783.99, 0.55, "sine", 0.1 * scale, 0.18);
      break;
    case "minimal_chime":
      playTone(ctx, 587.33, 0.25, "sine", 0.12 * scale, 0);
      playTone(ctx, 880, 0.4, "sine", 0.1 * scale, 0.14);
      break;
    case "soft_arpeggio":
      playTone(ctx, 392.0, 0.22, "sine", 0.09 * scale, 0);
      playTone(ctx, 493.88, 0.24, "sine", 0.09 * scale, 0.12);
      playTone(ctx, 587.33, 0.26, "sine", 0.09 * scale, 0.24);
      playTone(ctx, 783.99, 0.45, "triangle", 0.09 * scale, 0.36);
      break;
    case "signal":
    default:
      playTone(ctx, 659.25, 0.18, "sine", 0.12 * scale, 0);
      playTone(ctx, 880.0, 0.26, "sine", 0.12 * scale, 0.22);
      break;
  }
}

