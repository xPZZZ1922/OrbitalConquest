/** Procedurally-synthesized SFX via WebAudio oscillators — the project ships no audio assets
 * (no music/SFX files anywhere under public/assets), so every cue here is generated at runtime
 * rather than sourced from external files. Simple, short, non-musical beeps/blips only. */

export type SfxKind =
  | "claim"
  | "build"
  | "colonize"
  | "era"
  | "raidWarning"
  | "raidRepelled"
  | "raidDamage"
  | "victory"
  | "defeat"
  | "click"
  | "shot"
  | "plasma"
  | "hit"
  | "enemyDown"
  | "hurt"
  | "bossIntro"
  | "bossCharge"
  | "blink";

const VOLUME_STORAGE_KEY = "orbitalConquest.audio.volume";
const MUTED_STORAGE_KEY = "orbitalConquest.audio.muted";

let audioCtx: AudioContext | null = null;
let masterVolume = Number(localStorage.getItem(VOLUME_STORAGE_KEY) ?? "0.5");
let muted = localStorage.getItem(MUTED_STORAGE_KEY) === "1";

export function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  return audioCtx;
}

/** One oscillator "note": frequency glide from `from` to `to` over `durationMs`, simple decay envelope. */
function tone(ctx: AudioContext, startAt: number, from: number, to: number, durationMs: number, type: OscillatorType, gain: number) {
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, startAt);
  osc.frequency.linearRampToValueAtTime(to, startAt + durationMs / 1000);
  gainNode.gain.setValueAtTime(gain * masterVolume, startAt);
  gainNode.gain.exponentialRampToValueAtTime(0.001, startAt + durationMs / 1000);
  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + durationMs / 1000 + 0.02);
}

const SFX_RECIPES: Record<SfxKind, (ctx: AudioContext) => void> = {
  claim: (ctx) => tone(ctx, ctx.currentTime, 440, 660, 90, "sine", 0.25),
  build: (ctx) => {
    tone(ctx, ctx.currentTime, 300, 500, 120, "triangle", 0.2);
    tone(ctx, ctx.currentTime + 0.1, 500, 700, 120, "triangle", 0.2);
  },
  colonize: (ctx) => {
    tone(ctx, ctx.currentTime, 392, 523, 160, "sine", 0.28);
    tone(ctx, ctx.currentTime + 0.14, 523, 784, 220, "sine", 0.28);
  },
  era: (ctx) => {
    [392, 523, 659, 784].forEach((freq, i) => tone(ctx, ctx.currentTime + i * 0.1, freq, freq, 150, "triangle", 0.22));
  },
  raidWarning: (ctx) => {
    tone(ctx, ctx.currentTime, 220, 180, 180, "sawtooth", 0.22);
    tone(ctx, ctx.currentTime + 0.22, 220, 180, 180, "sawtooth", 0.22);
  },
  raidRepelled: (ctx) => tone(ctx, ctx.currentTime, 523, 659, 140, "square", 0.2),
  raidDamage: (ctx) => tone(ctx, ctx.currentTime, 200, 90, 260, "sawtooth", 0.3),
  victory: (ctx) => {
    [392, 523, 659, 784, 1046].forEach((freq, i) => tone(ctx, ctx.currentTime + i * 0.12, freq, freq, 220, "triangle", 0.25));
  },
  defeat: (ctx) => {
    [392, 330, 261, 196].forEach((freq, i) => tone(ctx, ctx.currentTime + i * 0.18, freq, freq, 260, "sawtooth", 0.25));
  },
  click: (ctx) => tone(ctx, ctx.currentTime, 600, 600, 40, "square", 0.12),
  shot: (ctx) => tone(ctx, ctx.currentTime, 900, 220, 70, "square", 0.1),
  plasma: (ctx) => {
    tone(ctx, ctx.currentTime, 160, 720, 120, "sawtooth", 0.18);
    tone(ctx, ctx.currentTime + 0.1, 500, 60, 260, "triangle", 0.28);
  },
  hit: (ctx) => tone(ctx, ctx.currentTime + 0.04, 260, 200, 50, "triangle", 0.18),
  enemyDown: (ctx) => tone(ctx, ctx.currentTime + 0.04, 320, 50, 240, "sawtooth", 0.2),
  hurt: (ctx) => tone(ctx, ctx.currentTime, 130, 70, 140, "square", 0.22),
  bossIntro: (ctx) => {
    [98, 92, 73].forEach((freq, i) => tone(ctx, ctx.currentTime + i * 0.3, freq, freq, 420, "sawtooth", 0.3));
  },
  bossCharge: (ctx) => tone(ctx, ctx.currentTime, 70, 240, 450, "sawtooth", 0.25),
  blink: (ctx) => tone(ctx, ctx.currentTime, 1500, 300, 160, "sine", 0.2),
};

export function playSfx(kind: SfxKind) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  try {
    SFX_RECIPES[kind](ctx);
  } catch {
    // Audio is a nice-to-have — never let a synthesis failure interrupt gameplay.
  }
}

export function getMasterVolume(): number {
  return masterVolume;
}

export function setMasterVolume(volume: number) {
  masterVolume = Math.max(0, Math.min(1, volume));
  localStorage.setItem(VOLUME_STORAGE_KEY, String(masterVolume));
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  localStorage.setItem(MUTED_STORAGE_KEY, muted ? "1" : "0");
}

/** A continuous engine drone; `set` takes 0 (silent) to 1 (full boost). */
export function createEngineHum() {
  const ctx = getContext();
  if (!ctx) return { set: (_level: number) => {}, stop: () => {} };
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  const voices = [55, 55.7].map((frequency) => {
    const voice = ctx.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.value = frequency;
    voice.connect(filter);
    voice.start();
    return voice;
  });
  filter.connect(gain);
  gain.connect(ctx.destination);
  return {
    set(level: number) {
      const now = ctx.currentTime;
      gain.gain.setTargetAtTime(muted ? 0 : 0.09 * level * masterVolume, now, 0.15);
      filter.frequency.setTargetAtTime(160 + 340 * level, now, 0.2);
      voices.forEach((voice, i) => voice.frequency.setTargetAtTime((45 + 30 * level) * (1 + i * 0.012), now, 0.2));
    },
    stop() {
      for (const voice of voices) voice.stop();
      gain.disconnect();
    },
  };
}
