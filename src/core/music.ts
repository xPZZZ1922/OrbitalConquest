/** Background music generated on the fly, like the sound effects: no audio files. */
import { getContext, getMasterVolume, isMuted } from "./AudioManager";

const STORAGE_KEY = "orbitalConquest.audio.music";
let enabled = localStorage.getItem(STORAGE_KEY) !== "0";

export const isMusicOn = () => enabled;
export function setMusicOn(value: boolean) {
  enabled = value;
  localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
}

interface Mood {
  /** Root note in Hz. */
  root: number;
  /** Semitones above the root. */
  scale: number[];
  beatMs: number;
  wave: OscillatorType;
}

// Earthy and slow in the first ages, clearer once aircraft fly, wide open in space.
const MOODS: Mood[] = [
  { root: 110, scale: [0, 3, 5, 7, 10], beatMs: 900, wave: "triangle" },
  { root: 130.8, scale: [0, 2, 3, 7, 9], beatMs: 760, wave: "triangle" },
  { root: 146.8, scale: [0, 2, 4, 6, 7, 11], beatMs: 840, wave: "sine" },
];
const BATTLE: Mood = { root: 98, scale: [0, 1, 3, 7, 8], beatMs: 300, wave: "square" };

function moodFor(era: number): Mood {
  return MOODS[era < 3 ? 0 : era < 4 ? 1 : 2];
}

function play(ctx: AudioContext, frequency: number, seconds: number, wave: OscillatorType, level: number) {
  const now = ctx.currentTime;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = wave;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(level * getMasterVolume() + 0.0001, now + seconds * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds + 0.05);
}

export function startMusic(state: () => { era: number; mission: boolean }) {
  let beat = 0;
  let step = 0;
  const tick = () => {
    const { era, mission } = state();
    const mood = mission ? BATTLE : moodFor(era);
    window.setTimeout(tick, mood.beatMs);
    // Browsers keep audio suspended until the first click.
    const ctx = enabled && !isMuted() && !document.hidden ? getContext() : null;
    if (!ctx) return;
    if (ctx.state !== "running") {
      ctx.resume().catch(() => {});
      return;
    }
    const note = (index: number, octave: number) => mood.root * 2 ** (octave + mood.scale[index % mood.scale.length] / 12);
    if (beat % 8 === 0) {
      const seconds = (mood.beatMs * 8) / 1000;
      play(ctx, note(0, 0), seconds, "sine", 0.07);
      play(ctx, note(2, 0), seconds, "sine", 0.045);
    }
    if (mission) {
      play(ctx, note(beat % 2 === 0 ? 0 : 3, 0), 0.18, mood.wave, 0.025);
    } else if (Math.random() < 0.6) {
      // A wandering melody: neighbouring notes of the scale, never the same pattern twice.
      step = Math.max(0, Math.min(mood.scale.length * 2 - 1, step + Math.floor(Math.random() * 5) - 2));
      play(ctx, note(step, step < mood.scale.length ? 1 : 2), (mood.beatMs * 2.2) / 1000, mood.wave, 0.035);
    }
    beat++;
  };
  tick();
}
