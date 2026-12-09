// Like rules.ts, only type imports from siblings except rules.ts, so tests can load it.
import { depositTo, MISSION_COOLDOWN_MS } from "./rules.ts";
import type { PlanetStorage, SaveData } from "./types";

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

/** Deposits the loot at Home (respecting its capacity) and starts the mission cooldown. */
export function addMissionReward(data: SaveData, reward: Partial<PlanetStorage>, now: number) {
  for (const resource of ["minerals", "energy", "alloys", "tools"] as const) {
    depositTo(data.home.storage, resource, reward[resource] ?? 0, data.home.capacity);
  }
  data.missionReadyAt = now + MISSION_COOLDOWN_MS;
}

/** Used between scenes, when no live StrategicScene exists to deposit into. */
export function applyMissionRewardToSave(reward: Partial<PlanetStorage>) {
  const data = loadSaveData();
  if (!data) return;
  addMissionReward(data, reward, Date.now());
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn("[Mission] Failed to apply mission reward.", err);
  }
}
