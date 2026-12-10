// Fixed-scale overview of the whole system, independent of the main view's zoom and pan.
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { THEME } from "../core/hudTheme";

const SIZE = 170;
const MARGIN = 10;

interface MinimapContext {
  bodies: Array<{ pos: Vector3; mineable: boolean }>;
  /** Distance from the star to the farthest body. */
  radius: number;
  /** Lets a dot appear when its body is discovered. */
  register: (index: number, control: Control) => void;
  jumpTo: (mapX: number, mapZ: number) => void;
}

export function createMinimap(ui: AdvancedDynamicTexture, scene: Scene, canvas: HTMLCanvasElement, context: MinimapContext) {
  const scale = (SIZE / 2 - MARGIN) / context.radius;

  const panel = new Rectangle("minimapPanel");
  panel.widthInPixels = SIZE;
  panel.heightInPixels = SIZE;
  panel.cornerRadius = 10;
  panel.thickness = 1;
  panel.color = THEME.border;
  panel.background = THEME.panel;
  panel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  panel.leftInPixels = 12;
  panel.topInPixels = -12;
  ui.addControl(panel);
  // No room for it on a phone.
  scene.onBeforeRenderObservable.add(() => (panel.isVisible = ui.getSize().width >= 700));

  function dot(name: string, size: number, color: string) {
    const control = new Ellipse(name);
    control.widthInPixels = size;
    control.heightInPixels = size;
    control.thickness = 0;
    control.background = color;
    control.isHitTestVisible = false;
    panel.addControl(control);
    return control;
  }

  context.bodies.forEach((body, i) => {
    const control = dot(`minimapDot-${i}`, body.mineable ? 5 : 4, body.mineable ? "#ffd98a" : "#6a7a94");
    control.leftInPixels = body.pos.x * scale;
    control.topInPixels = body.pos.z * scale;
    context.register(i, control);
  });
  dot("minimapHomeDot", 7, "#4ae2d0");

  // Click anywhere on it to recentre the main view there, at the current zoom level.
  panel.isPointerBlocker = true;
  panel.onPointerDownObservable.add((evt) => {
    const centreX = 16 + SIZE / 2;
    const centreY = (canvas.clientHeight || 800) - 16 - SIZE / 2;
    context.jumpTo((evt.x - centreX) / scale, (evt.y - centreY) / scale);
  });
}
