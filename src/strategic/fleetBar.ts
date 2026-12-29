import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { tr } from "../core/language";
import { THEME } from "../core/hudTheme";
import type { FleetBarKind } from "./fleetRules";

const ROW_HEIGHT = 24;
const WIDTH = 168;

/** A small list down the left edge: one row per kind of ship, a click selects them all. */
export function createFleetBar(ui: AdvancedDynamicTexture, labelOf: (kind: FleetBarKind) => string, onSelect: (kind: FleetBarKind) => void) {
  const panel = new Rectangle("fleetBar");
  panel.widthInPixels = WIDTH;
  panel.thickness = 1;
  panel.color = THEME.border;
  panel.background = THEME.panel;
  panel.cornerRadius = 8;
  panel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  panel.leftInPixels = 12;
  panel.topInPixels = -190;
  panel.isVisible = false;
  ui.addControl(panel);
  const stack = new StackPanel("fleetBarStack");
  stack.paddingTop = "4px";
  stack.paddingBottom = "4px";
  panel.addControl(stack);

  let signature = "";
  return {
    panel,
    /** Rebuilt only when a count changes. */
    update(counts: Array<{ kind: FleetBarKind; count: number }>) {
      const next = counts.map((c) => `${c.kind}:${c.count}`).join(",");
      if (next === signature) return;
      signature = next;
      stack.clearControls();
      for (const { kind, count } of counts) {
        const row = Button.CreateSimpleButton(`fleetBar-${kind}`, `${tr(labelOf(kind))} ×${count}`);
        row.widthInPixels = WIDTH - 10;
        row.heightInPixels = ROW_HEIGHT;
        row.thickness = 0;
        row.background = "transparent";
        row.color = THEME.text;
        row.fontSize = 12;
        row.hoverCursor = "pointer";
        row.onPointerEnterObservable.add(() => (row.background = "#1d2c4a"));
        row.onPointerOutObservable.add(() => (row.background = "transparent"));
        row.onPointerClickObservable.add(() => onSelect(kind));
        stack.addControl(row);
      }
      panel.heightInPixels = counts.length * ROW_HEIGHT + 8;
      panel.isVisible = counts.length > 0;
    },
  };
}
