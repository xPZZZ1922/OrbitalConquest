import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { tr } from "../core/language";
import { glass } from "./hud";
import { shipSprites } from "./shipArt";
import type { FleetBarKind } from "./fleetRules";

export function createFleetBar(ui: AdvancedDynamicTexture, labelOf: (kind: FleetBarKind) => string, onSelect: (kind: FleetBarKind) => void) {
  const buttons = new Map<FleetBarKind, Button>();
  const tooltip = Button.CreateSimpleButton("fleetHint", "");
  tooltip.isHitTestVisible = false;
  tooltip.isVisible = false;
  tooltip.widthInPixels = 146;
  tooltip.heightInPixels = 30;
  tooltip.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  tooltip.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  tooltip.fontSize = 13;
  tooltip.cornerRadius = 15;
  glass(tooltip);
  ui.addControl(tooltip);

  function create(kind: FleetBarKind) {
    const button = Button.CreateSimpleButton("fleetBar-" + kind, "");
    button.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    button.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
    button.cornerRadius = 30;
    button.hoverCursor = "pointer";
    button.fontSize = 12;
    glass(button);
    button.textBlock!.color = "#f1fffb";
    button.textBlock!.top = "24%";
    const ship = new Image("hull-" + kind, shipSprites(kind).hull);
    ship.width = ship.height = "64%";
    ship.top = "-11%";
    ship.rotation = Math.PI / 2;
    ship.isHitTestVisible = false;
    button.addControl(ship);
    button.onPointerEnterObservable.add(() => {
      tooltip.textBlock!.text = tr(labelOf(kind));
      tooltip.topInPixels = button.topInPixels + (button.heightInPixels - 30) / 2;
      tooltip.isVisible = true;
      button.background = "#186260";
    });
    button.onPointerOutObservable.add(() => {
      tooltip.isVisible = false;
      button.background = "#071e26e8";
    });
    button.onPointerClickObservable.add(() => onSelect(kind));
    ui.addControl(button);
    buttons.set(kind, button);
    return button;
  }

  return {
    update(counts: Array<{ kind: FleetBarKind; count: number }>, selected: Set<FleetBarKind>) {
      const { width, height } = ui.getSize();
      const size = width < 720 || height < 620 ? 40 : 56;
      const step = size + 6;
      const rows = Math.max(1, Math.floor((height - 214) / step));
      tooltip.leftInPixels = 12 + Math.ceil(counts.length / rows) * step;
      for (const [kind, button] of buttons) {
        if (counts.some(c => c.kind === kind)) continue;
        tooltip.isVisible = false;
        button.dispose();
        buttons.delete(kind);
      }
      counts.forEach(({ kind, count }, index) => {
        const button = buttons.get(kind) ?? create(kind);
        button.widthInPixels = button.heightInPixels = size;
        button.leftInPixels = 12 + Math.floor(index / rows) * step;
        button.topInPixels = 134 + (rows - Math.min(rows, counts.length)) * step / 2 + index % rows * step;
        button.textBlock!.text = String(count);
        button.color = selected.has(kind) ? "#bcffed" : "#67cfc3";
        button.thickness = selected.has(kind) ? 3 : 1;
      });
    },
  };
}
