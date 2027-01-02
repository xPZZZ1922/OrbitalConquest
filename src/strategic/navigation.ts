import { Control } from "@babylonjs/gui/2D/controls/control";
import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";
import type { ColonistShip } from "./types";
import { BASE_SCALE } from "./config";
import { SURVEY_RADIUS } from "./surveyRules";

type Waypoint = { x: number; z: number };
type Vessel = ColonistShip;
export interface Sensor { pos: Waypoint; range: number }
export const inSight = (point: Waypoint, sensors: Sensor[]) =>
  sensors.some(({ pos, range }) => (point.x - pos.x) ** 2 + (point.z - pos.z) ** 2 <= range ** 2);

export class Navigation extends Control {
  constructor(private selectedShips: () => Vessel[], private rangeOf: (ship: Vessel) => number,
    private velocity: (ship: Vessel) => number, private waypoints: (ship: Vessel) => Waypoint[],
    private surveyArea: (ship: Vessel) => Waypoint | undefined) {
    super("navigation");
    this.isHitTestVisible = false;
    this.clipContent = false;
  }

  override _draw(ctx: ICanvasRenderingContext) {
    const scale = this.parent!.scaleX;
    const unit = 1 / scale;
    ctx.save();
    ctx.translate(this.centerX, this.centerY);
    ctx.lineWidth = 1.3 * unit;
    let label = true;
    const drawn = new Set<string>();
    for (const ship of this.selectedShips()) {
      const area = this.surveyArea(ship);
      if (area && !drawn.has(area.x+","+area.z)) {
        drawn.add(area.x+","+area.z);
        ctx.setLineDash([7*unit,5*unit]);
        ctx.beginPath();
        ctx.arc(area.x*BASE_SCALE,area.z*BASE_SCALE,SURVEY_RADIUS*BASE_SCALE,0,Math.PI*2);
        ctx.strokeStyle="#ffda79";
        ctx.stroke();
      }
      const start = ship.mapPosition;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(start.x * BASE_SCALE, start.z * BASE_SCALE, this.rangeOf(ship) * BASE_SCALE, 0, Math.PI * 2);
      ctx.fillStyle = "#57f8e009";
      ctx.strokeStyle = "#75e6ff8c";
      ctx.fill();
      ctx.stroke();
      if (!ship.target) continue;
      let from: Waypoint = start;
      let distance = 0;
      for (const point of [ship.target, ...this.waypoints(ship)]) {
        distance += Math.hypot(point.x - from.x, point.z - from.z);
        const x = point.x * BASE_SCALE, y = point.z * BASE_SCALE;
        ctx.strokeStyle = "#a2fff0";
        ctx.beginPath();
        ctx.setLineDash([5 * unit, 5 * unit]);
        ctx.moveTo(from.x * BASE_SCALE, from.z * BASE_SCALE);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(x, y, 5 * unit, 0, Math.PI * 2);
        ctx.stroke();
        if (label) {
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(unit, unit);
          ctx.fillStyle = "#051822ef";
          ctx.fillRect(8, -24, 53, 19);
          ctx.font = "12px sans-serif";
          ctx.fillStyle = "#a2fff0";
          ctx.fillText(Math.ceil(distance / this.velocity(ship)) + " s", 13, -10);
          ctx.restore();
        }
        from = point;
      }
      label = false;
    }
    ctx.restore();
  }
}
