/** Sound effects. Shots, impacts and explosions play recorded samples (public/assets/audio, CC0); the interface
 * cues, and any sample not loaded yet or not decodable, are synthesized with WebAudio oscillators. */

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
  | "explosion"
  | "step"
  | "sniper"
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

/** White noise, for footsteps and wind. */
function noise(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** The planet's wind: filtered noise that swells and falls; `set` takes 0 (silent) to 1. */
export function createWind() {
  const ctx = getContext();
  if (!ctx) return { set: (_level: number) => {}, stop: () => {} };
  const source = ctx.createBufferSource();
  source.buffer = noise(ctx, 4);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 380;
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  return {
    set(level: number) {
      const now = ctx.currentTime;
      const gust = 0.75 + 0.25 * Math.sin(now * 0.7) * Math.sin(now * 0.23);
      gain.gain.setTargetAtTime(muted ? 0 : 0.11 * level * gust * masterVolume, now, 0.4);
      filter.frequency.setTargetAtTime(300 + 200 * gust, now, 0.5);
    },
    stop() {
      source.stop();
      gain.disconnect();
    },
  };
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
  explosion: (ctx) => tone(ctx, ctx.currentTime, 220, 40, 400, "sawtooth", 0.25),
  step: (ctx) => {
    // A soft crunch of boots: a very short burst of low noise.
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx, 0.07);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 500 + Math.random() * 300;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * masterVolume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  },
  sniper: (ctx) => tone(ctx, ctx.currentTime, 700, 1400, 350, "sine", 0.2),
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

/** The recordings standing in for each cue (one picked at random), and how loud. */
const SAMPLES: Partial<Record<SfxKind, { files: string[]; gain: number }>> = {
  shot: { files: ["laserSmall_000", "laserSmall_001", "laserSmall_002"], gain: 0.35 },
  plasma: { files: ["laserLarge_000"], gain: 0.6 },
  hit: { files: ["impactMetal_000", "impactMetal_001"], gain: 0.5 },
  hurt: { files: ["impactMetal_002", "impactMetal_003"], gain: 0.8 },
  enemyDown: { files: ["explosionCrunch_000", "explosionCrunch_001"], gain: 0.6 },
  explosion: { files: ["explosionCrunch_002", "lowFrequency_explosion_000"], gain: 0.8 },
  blink: { files: ["forceField_000"], gain: 0.5 },
  sniper: { files: ["computerNoise_000"], gain: 0.7 },
};

/** The engine's recorded loop. */
const ENGINE_LOOP = "spaceEngineLow_000";

const buffers = new Map<string, AudioBuffer>();
let samplesRequested = false;

function loadSamples(ctx: AudioContext) {
  if (samplesRequested) return;
  samplesRequested = true;
  for (const file of [ENGINE_LOOP, ...Object.values(SAMPLES).flatMap((sample) => sample.files)]) {
    fetch(`assets/audio/${file}.ogg`)
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => buffers.set(file, buffer))
      // The synthesized cue stays in its place.
      .catch(() => {});
  }
}

function playSample(ctx: AudioContext, kind: SfxKind): boolean {
  const sample = SAMPLES[kind];
  const buffer = sample && buffers.get(sample.files[Math.floor(Math.random() * sample.files.length)]);
  if (!buffer) return false;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = sample.gain * masterVolume;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  return true;
}

export function playSfx(kind: SfxKind) {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  try {
    loadSamples(ctx);
    if (!playSample(ctx, kind)) SFX_RECIPES[kind](ctx);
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

/** A continuous engine; `set` takes 0 (silent) to 1 (full boost). The recorded loop, or a drone until it is in. */
export function createEngineHum() {
  const ctx = getContext();
  if (!ctx) return { set: (_level: number) => {}, stop: () => {} };
  loadSamples(ctx);
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  let source: AudioBufferSourceNode | OscillatorNode | null = null;
  let recorded = false;
  return {
    set(level: number) {
      const buffer = buffers.get(ENGINE_LOOP);
      if (!source || (buffer && !recorded)) {
        source?.stop();
        if (buffer) {
          const loop = ctx.createBufferSource();
          loop.buffer = buffer;
          loop.loop = true;
          source = loop;
          recorded = true;
        } else {
          source = ctx.createOscillator();
          source.type = "triangle";
        }
        source.connect(gain);
        source.start();
      }
      const now = ctx.currentTime;
      gain.gain.setTargetAtTime(muted ? 0 : (recorded ? 0.5 : 0.05) * level * masterVolume, now, 0.15);
      // Higher and louder as the ship is pushed.
      if ("playbackRate" in source) source.playbackRate.setTargetAtTime(0.75 + 0.55 * level, now, 0.2);
      else source.frequency.setTargetAtTime(45 + 30 * level, now, 0.2);
    },
    stop() {
      source?.stop();
      gain.disconnect();
    },
  };
}
