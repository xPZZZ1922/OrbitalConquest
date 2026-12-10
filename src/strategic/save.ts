// Type imports only, so tests can load it.
import type { SaveData } from "./types";

export const SAVE_KEY = "orbitalConquest.save.v1";

export function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as SaveData;
    return data.version === 1 ? data : null;
  } catch {
    return null;
  }
}

/** Whether a file chosen by the player holds a whole game, not just the right version number. */
export function isCompleteSave(raw: string): boolean {
  const data = parseSave(raw);
  return (
    !!data &&
    typeof data.currentEraIndex === "number" &&
    typeof data.home?.storage === "object" &&
    [data.planets, data.solarSystem, data.discovered, data.aiBases].every(Array.isArray)
  );
}

export function loadSaveData(): SaveData | null {
  return parseSave(window.localStorage.getItem(SAVE_KEY));
}
