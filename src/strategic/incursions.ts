// Pure rules (no Babylon), so `node --test` can load this file.
// Small enemy raiding parties, met in space once the space program exists.

export const FIRST_INCURSION_MS = 180_000;
export const INCURSION_INTERVAL_MS = 240_000;
export const INCURSION_DURATION_MS = 90_000;

export interface IncursionState {
  /** Time until the next landing, while none is active. */
  nextInMs: number;
  /** Time left to repel the active landing; 0 when there is none. */
  remainingMs: number;
}

export function createIncursionState(): IncursionState {
  return { nextInMs: FIRST_INCURSION_MS, remainingMs: 0 };
}

export function endIncursion(state: IncursionState): void {
  state.remainingMs = 0;
  state.nextInMs = INCURSION_INTERVAL_MS;
}

export function tickIncursion(state: IncursionState, dtMs: number, enabled: boolean): "started" | "expired" | null {
  if (!enabled) {
    state.remainingMs = 0;
    return null;
  }
  if (state.remainingMs > 0) {
    state.remainingMs -= dtMs;
    if (state.remainingMs > 0) return null;
    endIncursion(state);
    return "expired";
  }
  state.nextInMs -= dtMs;
  if (state.nextInMs > 0) return null;
  state.remainingMs = INCURSION_DURATION_MS;
  return "started";
}
