// Fixed-scale overview of the whole system, independent of the main view's zoom and pan.
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";
import { GRID, type createExploration } from "./exploration";
import { glass } from "./hud";

const SIZE = 204;
const MARGIN = 10;

interface MinimapContext {
  bodies: Array<{ pos: Vector3; mineable: boolean }>;
  /** Distance from the star to the farthest body. */
  radius: number;
  exploration: ReturnType<typeof createExploration>;
  groups: ReadonlyArray<ReadonlyArray<{ mapPosition: Vector3 }>>;
  /** Lets a dot appear when its body is discovered. */
  register: (index: number, control: Control) => void;
  view: () => { x: number; z: number; width: number; height: number };
  contacts: () => Array<{x: number; z: number; color: string}>;
  order: (x: number, z: number) => void;
  jumpTo: (mapX: number, mapZ: number) => void;
}

/** Cache the permanent survey independently of the moving ship beacons. */
class SurveyLayer extends Control {
  private readonly bitmap = document.createElement("canvas");
  private readonly pixels: ImageData;
  private revision = -1;
  private readonly survey: MinimapContext;

  constructor(survey: MinimapContext) {
    super("radarSurvey");
    this.survey = survey;
    this.isHitTestVisible = false;
    this.bitmap.width = this.bitmap.height = GRID;
    this.pixels = new ImageData(GRID, GRID);
  }

  override _draw(ctx: ICanvasRenderingContext) {
    const { exploration, groups, radius } = this.survey;
    if (this.revision !== exploration.revision) {
      const data = this.pixels.data;
      for (let i = 0; i < GRID * GRID; i++) {
        if (!exploration.known(i)) continue;
        data[i * 4] = 20;
        data[i * 4 + 1] = 152;
        data[i * 4 + 2] = 150;
        data[i * 4 + 3] = 255;
      }
      this.bitmap.getContext("2d")!.putImageData(this.pixels, 0, 0);
      this.revision = exploration.revision;
    }
    const size = SIZE - 2 * MARGIN;
    const { left, top, width, height } = this._currentMeasure;
    const x = left + width / 2;
    const y = top + height / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, SIZE / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(this.bitmap, x - size / 2, y - size / 2, size, size);
    for (const group of groups) {
      for (const { mapPosition } of group) {
        const sx = x + mapPosition.x * size / (2 * radius);
        const sy = y + mapPosition.z * size / (2 * radius);
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
    }
    const factor = size / (2 * radius);
    for (const p of this.survey.contacts()) {
      ctx.fillStyle = p.color;
      ctx.fillRect(x + p.x * factor - 2, y + p.z * factor - 2, 4, 4);
    }
    const view = this.survey.view();
    ctx.strokeStyle = "#d4fff4d9";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + (view.x - view.width / 2) * factor, y + (view.z - view.height / 2) * factor,
      view.width * factor, view.height * factor);
    ctx.restore();
  }
}

export function createMinimap(ui: AdvancedDynamicTexture, scene: Scene, context: MinimapContext) {
  const scale = (SIZE / 2 - MARGIN) / context.radius;

  const panel = new Rectangle("minimapPanel");
  panel.widthInPixels = SIZE;
  panel.heightInPixels = SIZE;
  panel.cornerRadius = SIZE / 2;
  panel.thickness = 1;
  glass(panel);
  panel.background = "#030b16";
  panel.addControl(new SurveyLayer(context));
  panel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  panel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  panel.leftInPixels = -16;
  panel.topInPixels = -16;
  ui.addControl(panel);
  scene.onBeforeRenderObservable.add(() => {
    const { width, height } = ui.getSize();
    panel.isVisible = width >= 720 && height >= (width < 1060 ? 590 : 530);
    panel.topInPixels = width < 1060 ? -84 : -16;
  });

  for (const diameter of [64, 128, 192]) {
    const ring = new Ellipse("range" + diameter);
    ring.widthInPixels = ring.heightInPixels = diameter;
    ring.thickness = 1;
    ring.color = "#67cfc349";
    ring.isHitTestVisible = false;
    panel.addControl(ring);
  }
  for (const horizontal of [true, false]) {
    const axis = new Rectangle("radarAxis");
    axis.widthInPixels = horizontal ? 198 : 1;
    axis.heightInPixels = horizontal ? 1 : 198;
    axis.background = "#67cfc33a";
    axis.thickness = 0;
    axis.isHitTestVisible = false;
    panel.addControl(axis);
  }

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
    const control = dot(`minimapDot-${i}`, body.mineable ? 4 : 3, body.mineable ? "#ffd98a" : "#b1ffed");
    control.leftInPixels = body.pos.x * scale;
    control.topInPixels = body.pos.z * scale;
    context.register(i, control);
  });
  dot("minimapHomeDot", 5, "#86ffcb");

  // Click anywhere on it to recentre the main view there, at the current zoom level.
  panel.isPointerBlocker = true;
  let dragging = false;
  function point(evt: {x: number; y: number}, order: boolean) {
    const x = (evt.x - panel.centerX)/panel.scaleX;
    const y = (evt.y - panel.centerY)/panel.scaleY;
    if (Math.hypot(x, y) > SIZE / 2 - MARGIN) return;
    if (order) context.order(x / scale, y / scale);
    else context.jumpTo(x / scale, y / scale);
  }
  panel.onPointerDownObservable.add(evt => {
    dragging = evt.buttonIndex === 0;
    point(evt, evt.buttonIndex === 2);
  });
  panel.onPointerMoveObservable.add(evt => { if (dragging) point(evt, false); });
  panel.onPointerUpObservable.add(() => dragging = false);
  panel.onPointerOutObservable.add(() => dragging = false);
  return panel;
}
