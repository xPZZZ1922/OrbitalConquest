import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { block, createCard, createIcon, iconSource, label, place, THEME, type IconName } from "../core/hudTheme";

export interface TechEra {
  name: string;
  /** Short line under the node: what the era brings. */
  unlock: string;
  icon: IconName;
}

export interface TechRequirement {
  icon: IconName;
  label: string;
  have: number;
  need: number;
}

export interface TechTreeState {
  /** Index of the era already reached; the next one is the research target. */
  currentIndex: number;
  requirements: TechRequirement[];
  button: string;
  ready: boolean;
  hint: string;
}

const PANEL_WIDTH = 700;
const PANEL_HEIGHT = 310;
const NODE_SPACING = 84;
const FIRST_NODE_X = 56;
const SLOTS = 6;

/** Horizontal timeline of the eras, with the requirements of the next one underneath. */
export function createTechTreePanel(ui: AdvancedDynamicTexture, eras: TechEra[], onResearch: () => void) {
  const panel = createCard("techTreePanel", PANEL_WIDTH, PANEL_HEIGHT, 12);
  panel.zIndex = 12;
  panel.isPointerBlocker = true;
  panel.isVisible = false;
  ui.addControl(panel);
  // The card's border takes one pixel on each side.
  const content = block("techTreeContent", "transparent");
  place(panel, content, 0, 0, PANEL_WIDTH - 2, PANEL_HEIGHT - 2);

  const title = place(content, label("techTitle", 16, THEME.text), 0, 12, PANEL_WIDTH, 22);
  title.text = "Technologies";

  const close = new Button("techClose");
  close.thickness = 0;
  close.background = "transparent";
  close.addControl(createIcon("close", THEME.muted, 18));
  close.onPointerUpObservable.add(() => (panel.isVisible = false));
  place(content, close, PANEL_WIDTH - 42, 8, 30, 30);

  const lineWidth = NODE_SPACING * (eras.length - 1);
  place(content, block("techLine", THEME.border), FIRST_NODE_X, 75, lineWidth, 3);
  const doneLine = place(content, block("techLineDone", THEME.gain), FIRST_NODE_X, 75, 0, 3);

  const nodes = eras.map((era, i) => {
    const x = FIRST_NODE_X + i * NODE_SPACING;
    const circle = block(`techNode-${i}`, THEME.panel, 22);
    circle.thickness = 2;
    place(content, circle, x - 22, 54, 44, 44);
    const icon = new Image(`techNodeIcon-${i}`);
    icon.widthInPixels = 20;
    icon.heightInPixels = 20;
    circle.addControl(icon);
    const name = place(content, label(`techName-${i}`, 12, THEME.muted), x - 42, 104, 84, 16);
    name.text = era.name;
    const unlock = place(content, label(`techUnlock-${i}`, 11, THEME.muted), x - 41, 121, 82, 30);
    unlock.textWrapping = true;
    unlock.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
    unlock.text = era.unlock;
    return { circle, icon, name };
  });

  const detail = createCard("techDetail", PANEL_WIDTH - 40, 134);
  detail.background = "#0b1324";
  place(content, detail, 19, 158, PANEL_WIDTH - 40, 134);

  const heading = place(detail, label("techNext", 14, THEME.warning, Control.HORIZONTAL_ALIGNMENT_LEFT), 14, 8, 600, 20);

  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const root = block(`techReq-${i}`, "transparent");
    place(detail, root, 14 + (i % 3) * 214, 34 + Math.floor(i / 3) * 30, 200, 26);
    const icon = place(root, new Image(`techReqIcon-${i}`), 0, 2, 14, 14);
    const name = place(root, label(`techReqName-${i}`, 12, THEME.text, Control.HORIZONTAL_ALIGNMENT_LEFT), 20, 0, 120, 18);
    const value = place(root, label(`techReqValue-${i}`, 12, THEME.text, Control.HORIZONTAL_ALIGNMENT_RIGHT), 100, 0, 100, 18);
    place(root, block(`techReqTrack-${i}`, THEME.border, 2), 0, 20, 200, 4);
    const fill = place(root, block(`techReqFill-${i}`, THEME.gain, 2), 0, 20, 0, 4);
    return { root, icon, name, value, fill };
  });

  const hint = place(detail, label("techHint", 11, THEME.muted, Control.HORIZONTAL_ALIGNMENT_LEFT), 14, 98, 420, 28);
  hint.textWrapping = true;

  const research = Button.CreateSimpleButton("techResearch", "");
  research.fontSize = 13;
  research.color = THEME.text;
  research.cornerRadius = 8;
  research.thickness = 1;
  research.onPointerUpObservable.add(onResearch);
  place(detail, research, 442, 96, 200, 30);

  /** Safe to call every frame: Babylon only redraws the properties that actually change. */
  function update(state: TechTreeState) {
    const next = state.currentIndex + 1;
    doneLine.widthInPixels = NODE_SPACING * Math.min(state.currentIndex, eras.length - 1);
    nodes.forEach((node, i) => {
      const done = i <= state.currentIndex;
      const color = done ? THEME.gain : i === next ? THEME.warning : "#5d6b86";
      node.circle.color = color;
      node.circle.background = done ? "#16342a" : i === next ? "#3a3018" : "#151e30";
      node.name.color = color;
      node.icon.source = iconSource(done ? "check" : eras[i].icon, color);
    });

    const target = eras[next];
    heading.text = target ? `Prochaine ère : ${target.name}` : "Toutes les ères sont acquises.";
    heading.color = target ? THEME.warning : THEME.gain;
    slots.forEach((slot, i) => {
      const req = state.requirements[i];
      slot.root.isVisible = Boolean(req);
      if (!req) return;
      const met = req.have >= req.need;
      const color = met ? THEME.gain : THEME.warning;
      slot.icon.source = iconSource(req.icon, color);
      slot.name.text = req.label;
      slot.value.text = `${Math.floor(Math.min(req.have, req.need))}/${req.need}`;
      slot.value.color = color;
      slot.fill.background = color;
      slot.fill.widthInPixels = Math.round(200 * Math.min(1, req.have / req.need));
    });
    hint.text = state.hint;
    research.isVisible = Boolean(target);
    research.background = state.ready ? THEME.active : "#2a3246";
    research.color = state.ready ? THEME.activeBorder : THEME.border;
    if (research.textBlock) {
      research.textBlock.text = state.button;
      research.textBlock.color = state.ready ? THEME.text : THEME.muted;
    }
  }

  return { panel, update };
}
