import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import type { Scene } from "@babylonjs/core/scene";
import { createCard, label, place, THEME } from "../core/hudTheme";
import { isEnglish } from "../core/language";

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

  const mobile=matchMedia("(pointer: coarse)").matches;
  const host = mobile ? document.querySelector<HTMLElement>(".oc-mobile:has([data-tip=base])") : null;
  const en = isEnglish();
  const tips = en ? [
    "Tap Base. Hold a ship or planet for quick actions.",
    "Open the extractor, then tap Build.",
    "Close the panel, then tap the highlighted deposit.",
    "Tap More, then Tech to view the next era.",
  ] : [
    "Touche Base. Un appui long sur un astre ou un vaisseau ouvre ses actions.",
    "Ouvre l’extracteur puis touche Construire.",
    "Ferme le panneau puis touche le gisement indiqué.",
    "Ouvre Plus puis Tech pour voir la prochaine ère.",
  ];
  let lit: HTMLElement | null = null;
  function hint(index: number, target: ReturnType<GuideStep["target"]>) {
    if (!host) return;
    const page = host.dataset.page;
    const find = (key: string) => host!.querySelector<HTMLElement>('[data-tip="' + key + '"]');
    let key = "close";
    if (!page) key = index < 2 ? "base" : index === 2 ? target ? "" : "fleet" : index === 3 ? "more" : "";
    else if (page === "base" && index === 1) key = find("buy-extractor") ? "buy-extractor" : find("extractor") ? "extractor" : "buildings";
    else if (page === "more" && index === 3) key = "tech";
    else if (page === "fleet" && index === 2 && !target) key = "scout";
    const next = key ? find(key) : null;
    if (next !== lit) {
      lit?.classList.remove("oc-hint");
      next?.classList.add("oc-hint");
      lit = next;
    }
  }
  const width=mobile?Math.min(410,innerWidth-16):440;
  const card = createCard("guideCard", width, 92, 12);
  card.color = THEME.warning;
  card.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  card.topInPixels = -128;
  card.zIndex = 25;
  card.isPointerBlocker = true;
  ui.addControl(card);
  const counter = place(card, label("guideCounter", 11, THEME.warning, Control.HORIZONTAL_ALIGNMENT_LEFT), 16, 8, 200, 18);
  const text = place(card, label("guideText", 13, THEME.text), 16, 28, width-32, 56);
  text.textWrapping = true;

  const skip = new Button("guideSkip");
  skip.thickness = 0;
  const skipText = label("guideSkipText", 12, THEME.muted);
  skip.addControl(skipText);
  skip.onPointerUpObservable.add(finish);
  place(card, skip, width-100, 0, 90, mobile?40:22);

  let index = 0;
  const observer = scene.onBeforeRenderObservable.add(() => {
    if(mobile){
      const {width:w,height:h}=ui.getSize();
      const wide=w>h;
      const cardWidth=wide?Math.max(216,Math.min(310,w/2-64)):Math.min(410,w-16);
      card.widthInPixels=cardWidth;
      card.leftInPixels=wide?(cardWidth-w)/2+8:0;
      const orderVisible=host?.querySelector(".oc-order:not([hidden])");
      card.topInPixels=wide?(orderVisible?-124:-74):-182;
      counter.widthInPixels=cardWidth-122;
      skip.leftInPixels=cardWidth-100;
      text.widthInPixels=cardWidth-32;
    }
    while (index < steps.length && steps[index].done()) index++;
    const step = steps[index];
    counter.text = step ? `Prise en main · ${index + 1}/${steps.length}` : "Prise en main terminée";
    skipText.text = step ? "Passer" : "Fermer";
    const target = step?.target() ?? null;
    text.text = mobile && step ? index === 2 && !target
      ? en ? "Choose a scout, then tap open space to find a deposit." : "Choisis un éclaireur puis touche le vide pour chercher un gisement."
      : tips[index] : step ? step.text() : "Vous savez l'essentiel. L'objectif en haut à gauche indique la suite.";
    hint(index, target);
    ring.isVisible = (!mobile || (index === 2 && !host?.dataset.page)) && target !== null;
    if (!target) return;
    const size = 62 + Math.sin(performance.now() / 220) * 8;
    ring.widthInPixels = size;
    ring.heightInPixels = size;
    ring.leftInPixels = target.x;
    ring.topInPixels = target.y;
  });

  function finish() {
    lit?.classList.remove("oc-hint");
    window.localStorage.setItem(SEEN_KEY, "1");
    scene.onBeforeRenderObservable.remove(observer);
    ring.dispose();
    card.dispose();
  }
}
