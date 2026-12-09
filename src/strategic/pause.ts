import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { createCard, label, THEME } from "../core/hudTheme";

/**
 * The map is paused by the player, held by a dialog, or automatically while the tab is hidden.
 * `onResume` receives when the pause began, so date-based countdowns can be pushed back.
 */
export function createPause(ui: AdvancedDynamicTexture, onChange: (paused: boolean, since: number) => void) {
  let userPaused = false;
  let held = false;
  let pausedAt: number | null = null;

  const banner = createCard("pauseBanner", 260, 34, 17);
  banner.color = THEME.warning;
  banner.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  banner.topInPixels = -86;
  banner.zIndex = 14;
  banner.isVisible = false;
  banner.isHitTestVisible = false;
  const text = label("pauseText", 13, THEME.warning);
  text.text = "Jeu en pause · P pour reprendre";
  banner.addControl(text);
  ui.addControl(banner);

  function apply() {
    const wanted = userPaused || held || document.hidden;
    banner.isVisible = userPaused;
    if (wanted === (pausedAt !== null)) return;
    const since = pausedAt ?? Date.now();
    pausedAt = wanted ? Date.now() : null;
    onChange(wanted, since);
  }
  document.addEventListener("visibilitychange", apply);

  return {
    isPaused: () => pausedAt !== null,
    /** Clock for countdowns, frozen during a pause. */
    now: () => pausedAt ?? Date.now(),
    toggle() {
      userPaused = !userPaused;
      apply();
      return userPaused;
    },
    hold(value: boolean) {
      held = value;
      apply();
    },
  };
}
