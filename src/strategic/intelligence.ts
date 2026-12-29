import type { AiBase } from "./types";

type Contact = Pick<AiBase, "alive" | "intelUntil" | "alertUntil">;

export const stealthCosts = [
  { minerals: 120, energy: 80 },
  { minerals: 240, energy: 160 },
  { minerals: 360, energy: 240 },
];

// Each interception adds one alert tier. One tier dissipates every two simulated minutes.
export function alertTier(base: Contact, playMs: number) {
  return Math.max(0, Math.min(3, Math.ceil(((base.alertUntil ?? 0) - playMs) / 120_000)));
}

export function probeSeconds(base: Contact, playMs: number, stealth: number) {
  return 60 - 15 * Math.max(0, alertTier(base, playMs) - stealth);
}

export function intelRemaining(base: Contact, playMs: number) {
  return base.alive ? Math.max(0, (base.intelUntil ?? 0) - playMs) : 0;
}

export function intercept(base: Contact, playMs: number, source: "probe" | "infiltration", stealth = 0) {
  if (!base.alive) return false;
  const duration = source === "probe" ? probeSeconds(base, playMs, stealth) * 1000 : 180_000;
  base.alertUntil = Math.min(playMs + 360_000, Math.max(playMs, base.alertUntil ?? 0) + 120_000);
  base.intelUntil = playMs + Math.max(duration, intelRemaining(base, playMs));
  return true;
}
