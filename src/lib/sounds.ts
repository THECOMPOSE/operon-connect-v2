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
