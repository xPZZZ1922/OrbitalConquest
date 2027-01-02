import {factor,type Expansion} from "./expansion";
import { palette } from "./council";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { tr } from "../core/language";
import type { CombatShip } from "./types";
import { fireFactor, type Frontiers } from "./frontiers";

export function tacticalBattle(
  engine: Engine,
  fleet: CombatShip[],
  power: number,
  state: Frontiers,
  extra:Expansion,
  end: (victory: boolean, remaining: number[]) => void,
) {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.009, 0.018, 0.06, 1);
  const camera = new ArcRotateCamera(
    "orbit",
    -1.15,
    0.81,
    65,
    Vector3.Zero(),
    scene,
  );
  camera.lowerRadiusLimit = 25;
  camera.upperRadiusLimit = 105;
  camera.lowerBetaLimit = 0.15;
  camera.upperBetaLimit = 1.48;
  camera.attachControl(engine.getRenderingCanvas(), true);
  new HemisphericLight("sun", new Vector3(0.1, 1, -0.5), scene);
  const metal = (color: string) => {
    const material = new StandardMaterial(color, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.emissiveColor = material.diffuseColor.scale(0.36);
    return material;
  };
  const friendly = metal(palette[state.color]),
    hostile = metal("#ff6050"),
    steel = metal("#60718e");
  const planet = MeshBuilder.CreateSphere(
    "planet",
    { diameter: 56, segments: 40 },
    scene,
  );
  planet.position.set(0, -42, 15);
  planet.material = metal("#144a86");
  const grid: Vector3[][] = [];
  for (let i = -30; i <= 30; i += 5)
    grid.push(
      [new Vector3(i, -4, -25), new Vector3(i, -4, 25)],
      [new Vector3(-30, -4, i), new Vector3(30, -4, i)],
    );
  MeshBuilder.CreateLineSystem("grid", { lines: grid }, scene).color =
    new Color3(0.055, 0.14, 0.23);
  const star = MeshBuilder.CreateSphere(
    "star",
    { diameter: 0.22, segments: 3 },
    scene,
  );
  star.material = metal("#bfedff");
  for (let i = 0; i < 470; i++) {
    const p = i ? star.createInstance("light") : star;
    p.position.set(
      (Math.random() - 0.5) * 250,
      Math.random() * 95 - 30,
      70 + Math.random() * 50,
    );
  }
  const count = Math.max(2, Math.min(16, Math.ceil(power / 6)));
  function vessel(i: number, total: number, enemy: boolean, ship?: CombatShip) {
    const body = MeshBuilder.CreateCylinder(
      "hull",
      { height: 3, diameterTop: 0.06, diameterBottom: 1.4, tessellation: 5 },
      scene,
    );
    body.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2));
    body.rotation.x = 0;
    body.material = enemy ? hostile : friendly;
    const wing = MeshBuilder.CreateBox(
      "wing",
      { width: 3, height: 0.26, depth: 1.15 },
      scene,
    );
    wing.parent = body;
    wing.position.z = -0.55;
    wing.material = steel;
    const scale = ship?.flagship
      ? 1.7
      : ship?.carrier
        ? 1.35
        : ship?.frigate
          ? 1.1
          : 0.78;
    body.scaling.setAll(scale);
    const dir = enemy ? -1 : 1;
    const start = new Vector3(
      ((i % 7) - (Math.min(7, total) - 1) / 2) * 4,
      ((i % 3) - 1) * 1.1,
      -dir * (13 + Math.floor(i / 7) * 3),
    );
    body.position.copyFrom(start);
    return {
      body,
      start,
      hp: ship?.hp ?? Math.max(6, (power * 2) / count),
      hit: ship
        ? fireFactor(state, ship) * factor(extra,ship) * (ship.carrier ? 9 : ship.frigate ? 6 : 3)
        : 2 + (power / count) * 0.38,
      delay: Math.random(),
      enemy,
    };
  }
  const allies = fleet.map((s, i) => vessel(i, fleet.length, false, s));
  const foes = Array.from({ length: count }, (_, i) => vessel(i, count, true));
  const panel = document.createElement("section");
  panel.className = "oc-battle oc-tactics";
  let confirmUntil=0;
  document.body.append(panel);
  const status = document.createElement("strong");
  panel.append(status);
  let order = 0,
    focus = 0,
    done = false,
    elapsed = 0;
  function finish(win: boolean) {
    if (done) return;
    done = true;
    panel.remove();
    camera.detachControl();
    queueMicrotask(() => {
      scene.dispose();
      end(
        win,
        allies.map((a) => Math.max(0, a.hp)),
      );
    });
  }
  const buttons = [
    "Avancer",
    "Flanc gauche",
    "Flanc droit",
    "Repli défensif",
    "Changer de cible",
    "Quitter le combat",
  ].map((text, i) => {
    const b = document.createElement("button");
    b.textContent = tr(text);
    b.onclick = () => {
      if(i===5&&matchMedia("(pointer: coarse)").matches&&performance.now()>confirmUntil){
        confirmUntil=performance.now()+3000;
        b.textContent=tr("Confirmer");
        window.setTimeout(()=>{if(performance.now()>=confirmUntil)b.textContent=tr(text)},3050);
        return;
      }
      if (i === 5) finish(false);
      else if (i === 4) focus++;
      else order = i;
    };
    panel.append(b);
    return b;
  });
  const live = (s: (typeof allies)[number]) => s.hp > 0;
  scene.onBeforeRenderObservable.add(() => {
    if (done || document.hidden) return;
    const dt = Math.min(0.08, engine.getDeltaTime() / 1000);
    elapsed += dt;
    const a = allies.filter(live),
      b = foes.filter(live);
    if (!a.length || !b.length || elapsed > 150) {
      finish(!b.length && a.length > 0);
      return;
    }
    const target = b[focus % b.length];
    status.textContent =
      tr("Flotte") +
      " " +
      a.length +
      "  /  " +
      tr("Ennemis") +
      " " +
      b.length +
      "   ·   " +
      tr("Cible") +
      " " +
      (foes.indexOf(target) + 1);
    buttons.forEach((button, i) =>
      button.classList.toggle("active", i === order),
    );
    for (const unit of [...a, ...b]) {
      if (!live(unit)) continue;
      const pos = unit.body.position;
      const aim = unit.enemy
        ? a.reduce((h, u) =>
            Vector3.DistanceSquared(pos, h.body.position) <
            Vector3.DistanceSquared(pos, u.body.position)
              ? h
              : u,
          )
        : target;
      const dest = aim.body.position;
      unit.body.lookAt(dest);
      const goal = unit.start.clone();
      goal.z = unit.enemy
        ? Math.max(1, Math.min(14, dest.z + 10))
        : order === 3
          ? -15
          : -3;
      goal.x += unit.enemy
        ? Math.sin(elapsed * 0.7 + unit.start.x) * 4
        : order === 1
          ? -10
          : order === 2
            ? 10
            : 0;
      goal.y += Math.sin(elapsed + unit.start.x) * 0.65;
      pos.addInPlace(goal.subtract(pos).scale(Math.min(1, dt * 1.3)));
      unit.delay -= dt;
      if (unit.delay > 0 || !live(aim) || Vector3.Distance(pos, dest) > 32)
        continue;
      unit.delay = 0.7 + Math.random() * 0.5;
      const flank = !unit.enemy && Math.abs(pos.x - dest.x) > 7 && order !== 3;
      aim.hp -=
        unit.hit *
        (flank ? 1.45 : 1) *
        (order === 3 ? (unit.enemy ? 0.45 : 0.65) : 1);
      const beam = MeshBuilder.CreateLines(
        "beam",
        { points: [pos.clone(), dest.clone()] },
        scene,
      );
      beam.color = unit.enemy
        ? new Color3(1, 0.2, 0.1)
        : new Color3(0.15, 1, 0.9);
      const until = elapsed + 0.14;
      const observer = scene.onBeforeRenderObservable.add(() => {
        if (elapsed > until) {
          beam.dispose();
          observer.remove();
        }
      });
      if (!live(aim)) aim.body.setEnabled(false);
    }
  });
  return scene;
}
