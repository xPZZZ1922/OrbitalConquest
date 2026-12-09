// Short-lived shots and explosions drawn on the map where a fight happens.
import type { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Line } from "@babylonjs/gui/2D/controls/line";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { BASE_SCALE } from "./config";

interface Effect {
  control: Control;
  /** Seconds before it appears, so a volley is not a single flash. */
  delay: number;
  age: number;
  life: number;
  grow: number;
}

const SHOTS = 5;
/** Shortest exchange of fire, in map pixels: a raid ends right on top of its target. */
const MIN_REACH = 90;

export function createBattleFx(mapRoot: Container) {
  const effects: Effect[] = [];
  let counter = 0;

  function add(control: Control, delay: number, life: number, grow = 0) {
    control.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    control.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    control.isHitTestVisible = false;
    control.isVisible = false;
    mapRoot.addControl(control);
    effects.push({ control, delay, age: 0, life, grow });
  }

  function blast(at: Vector3, color: string, size: number, delay: number) {
    const ring = new Ellipse(`blast-${counter++}`);
    ring.widthInPixels = size;
    ring.heightInPixels = size;
    ring.thickness = 3;
    ring.color = color;
    add(ring, delay, 0.45, size * 3);
    ring.leftInPixels = at.x * BASE_SCALE;
    ring.topInPixels = at.z * BASE_SCALE;
  }

  /** Both sides trade fire between the two points; `won` says which end blows up. */
  function skirmish(attacker: Vector3, defender: Vector3, won: boolean) {
    // Ships sitting on top of each other would give invisible, zero-length shots.
    const scatter = () => (Math.random() - 0.5) * 36;
    let ax = attacker.x * BASE_SCALE;
    let ay = attacker.z * BASE_SCALE;
    const dx = defender.x * BASE_SCALE;
    const dy = defender.z * BASE_SCALE;
    if (Math.hypot(ax - dx, ay - dy) < MIN_REACH) {
      const angle = Math.random() * Math.PI * 2;
      ax = dx + Math.cos(angle) * MIN_REACH;
      ay = dy + Math.sin(angle) * MIN_REACH;
    }
    for (let i = 0; i < SHOTS * 2; i++) {
      const outgoing = i % 2 === 0;
      const [fromX, fromY, toX, toY] = outgoing ? [ax, ay, dx, dy] : [dx, dy, ax, ay];
      // Unlike the other controls, a line is measured from the top-left corner of its container.
      const centreX = mapRoot.widthInPixels / 2;
      const centreY = mapRoot.heightInPixels / 2;
      const line = new Line(`shot-${counter++}`);
      line.x1 = centreX + fromX + scatter();
      line.y1 = centreY + fromY + scatter();
      line.x2 = centreX + toX + scatter() / 2;
      line.y2 = centreY + toY + scatter() / 2;
      line.lineWidth = 2;
      line.color = outgoing ? "#ff6a5a" : "#6ae2ff";
      mapRoot.addControl(line);
      line.isHitTestVisible = false;
      line.isVisible = false;
      effects.push({ control: line, delay: i * 0.07, age: 0, life: 0.12, grow: 0 });
    }
    blast(won ? attacker : defender, won ? "#ffd27a" : "#ff6a5a", 22, SHOTS * 0.14);
  }

  function update(dt: number) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const effect = effects[i];
      if (effect.delay > 0) {
        effect.delay -= dt;
        continue;
      }
      effect.control.isVisible = true;
      effect.age += dt;
      if (effect.age >= effect.life) {
        effect.control.dispose();
        effects.splice(i, 1);
        continue;
      }
      const progress = effect.age / effect.life;
      effect.control.alpha = 1 - progress * 0.7;
      if (effect.grow) {
        effect.control.widthInPixels += (effect.grow * dt) / effect.life;
        effect.control.heightInPixels += (effect.grow * dt) / effect.life;
      }
    }
  }

  return { skirmish, blast: (at: Vector3, color = "#ffd27a") => blast(at, color, 26, 0), update };
}
