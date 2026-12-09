import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import type { Scene } from "@babylonjs/core/scene";
import { createCard, label, place, THEME } from "../core/hudTheme";

const SEEN_KEY = "orbitalConquest.tutorialSeen";

export interface GuideStep {
  text: () => string;
  /** Where to click, in pixels from the centre of the screen; null hides the ring. */
  target: () => { x: number; y: number } | null;
  done: () => boolean;
}

/** A ring on the thing to click and one sentence about it, one step at a time. */
export function startGuide(ui: AdvancedDynamicTexture, scene: Scene, steps: GuideStep[]) {
  if (window.localStorage.getItem(SEEN_KEY)) return;

  const ring = new Ellipse("guideRing");
  ring.thickness = 4;
  ring.color = THEME.warning;
  ring.isHitTestVisible = false;
  ring.zIndex = 25;
  ui.addControl(ring);

  const card = createCard("guideCard", 440, 92, 12);
  card.color = THEME.warning;
  card.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  card.topInPixels = -128;
  card.zIndex = 25;
  card.isPointerBlocker = true;
  ui.addControl(card);
  const counter = place(card, label("guideCounter", 11, THEME.warning, Control.HORIZONTAL_ALIGNMENT_LEFT), 16, 8, 200, 18);
  const text = place(card, label("guideText", 13, THEME.text), 16, 28, 406, 56);
  text.textWrapping = true;

  const skip = new Button("guideSkip");
  skip.thickness = 0;
  const skipText = label("guideSkipText", 12, THEME.muted);
  skip.addControl(skipText);
  skip.onPointerUpObservable.add(finish);
  place(card, skip, 340, 6, 90, 22);

  let index = 0;
  const observer = scene.onBeforeRenderObservable.add(() => {
    while (index < steps.length && steps[index].done()) index++;
    const step = steps[index];
    counter.text = step ? `Prise en main · ${index + 1}/${steps.length}` : "Prise en main terminée";
    skipText.text = step ? "Passer" : "Fermer";
    text.text = step ? step.text() : "Vous savez l'essentiel. L'objectif en haut à gauche indique la suite.";
    const target = step?.target() ?? null;
    ring.isVisible = target !== null;
    if (!target) return;
    const size = 62 + Math.sin(performance.now() / 220) * 8;
    ring.widthInPixels = size;
    ring.heightInPixels = size;
    ring.leftInPixels = target.x;
    ring.topInPixels = target.y;
  });

  function finish() {
    window.localStorage.setItem(SEEN_KEY, "1");
    scene.onBeforeRenderObservable.remove(observer);
    ring.dispose();
    card.dispose();
  }
}
