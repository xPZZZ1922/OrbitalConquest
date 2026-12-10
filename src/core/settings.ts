// Comfort settings, kept apart from the saved game: they belong to the machine.
const SENSITIVITY_KEY = "orbitalConquest.mouseSensitivity";
const QUALITY_KEY = "orbitalConquest.lowQuality";

export const MIN_SENSITIVITY = 0.4;
export const MAX_SENSITIVITY = 2.5;

/** Multiplies the missions' mouse look. */
export const mouseSensitivity = () => Number(localStorage.getItem(SENSITIVITY_KEY)) || 1;
export function setMouseSensitivity(value: number) {
  localStorage.setItem(SENSITIVITY_KEY, String(Math.max(MIN_SENSITIVITY, Math.min(MAX_SENSITIVITY, value))));
}

/** Missions with the light models and scenery, for modest computers. */
export const isLowQuality = () => localStorage.getItem(QUALITY_KEY) === "1";
export function setLowQuality(value: boolean) {
  localStorage.setItem(QUALITY_KEY, value ? "1" : "0");
}
