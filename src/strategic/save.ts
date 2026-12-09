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

export function loadSaveData(): SaveData | null {
  return parseSave(window.localStorage.getItem(SAVE_KEY));
}
