import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { createCharacter, createLook } from "./characters";
import { SUITS, type createWardrobe } from "./astronaut";
import { machine } from "./vehicles";

type Target = { health: number; mesh: Mesh };
export function invasion<T extends Target>(
  scene: Scene,
  enemies: T[],
  active: () => boolean,
  move: (x: number, z: number, r: number) => { x: number; z: number },
  strike: (target: T, amount: number) => void,
  dress: ReturnType<typeof createWardrobe> | null,
) {
  const armor = createLook(
    scene,
    "marines",
    Color3.FromHexString("#245c76"),
    Color3.FromHexString("#36ffef"),
  );
  const glow = new StandardMaterial("friendlyTracer", scene);
  glow.emissiveColor = Color3.FromHexString("#36ffef");
  glow.disableLighting = true;
  const squad = Array.from({ length: 12 }, (_, i) => {
    const jet = i >= 10,
      tank = i >= 8 && !jet;
    const soldier =
      i < 8 ? createCharacter(scene, "marine" + i, armor, true) : undefined;
    if (soldier) dress?.(soldier, SUITS.ally, true);
    const mesh =
      soldier?.hitbox ??
      MeshBuilder.CreateBox("alliedHull", { size: 0.06 }, scene);
    mesh.isPickable = false;
    const landing = move(
      (i % 2 ? 1 : -1) * (tank ? 8 : 2 + Math.floor(i / 2) * 1.5),
      tank ? 3 : 1 + (i % 3) * 1.6,
      tank ? 1.3 : 0.45,
    );
    mesh.position.set(landing.x, 1, landing.z);
    const roll = tank ? machine(scene, mesh, 2) : undefined;
    if (jet) {
      for (const [width, height, depth, z] of [
        [1, 0.7, 4, 0],
        [4.8, 0.2, 1.2, -0.5],
        [0.7, 0.5, 1.7, 1],
        [0.3, 1, 0.9, -1.6],
      ]) {
        const part = MeshBuilder.CreateBox(
          "gunship",
          { width, height, depth },
          scene,
        );
        part.parent = mesh;
        part.position.set(0, height * 0.5, z);
        part.material = armor.armor;
        part.isPickable = false;
      }
      for (const side of [-1, 1]) {
        const jetLight = MeshBuilder.CreateBox(
          "afterburner",
          { width: 0.45, height: 0.3, depth: 0.8 },
          scene,
        );
        jetLight.parent = mesh;
        jetLight.position.set(side * 1.6, 0, -1.25);
        jetLight.material = glow;
        jetLight.isPickable = false;
      }
      mesh.position.y = 8;
    }
    const laser = MeshBuilder.CreateBox(
      "coverFire",
      { width: tank ? 0.1 : 0.04, height: 0.04, depth: 1 },
      scene,
    );
    laser.material = glow;
    laser.isPickable = false;
    laser.isVisible = false;
    return {
      mesh,
      soldier,
      roll,
      laser,
      tank,
      jet,
      delay: 1 + i * 0.32,
      flash: 0,
    };
  });
  let time = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (!active() || document.hidden) return;
    const dt = Math.min(0.08, scene.getEngine().getDeltaTime() / 1000);
    time += dt;
    const targets = enemies.filter((e) => e.health > 0 && !e.mesh.isDisposed());
    squad.forEach((unit, i) => {
      const { jet, tank, mesh, soldier, roll, laser } = unit,
        p = mesh.position;
      unit.flash -= dt;
      laser.isVisible = unit.flash > 0;
      unit.delay -= dt;
      if (jet) {
        const a = time * 0.58 + i * Math.PI;
        p.set(Math.sin(a) * 16, 8 + Math.sin(2 * a), Math.cos(a) * 16);
        mesh.rotation.set(0, a + Math.PI / 2, -0.3);
      }
      let goal: T | undefined,
        range = Infinity;
      for (const e of targets) {
        const d = Vector3.Distance(p, e.mesh.position);
        if (d < range && e.health > 0) {
          goal = e;
          range = d;
        }
      }
      if (!goal) {
        soldier?.animate(dt, false);
        return;
      }
      const delta = goal.mesh.position.subtract(p);
      if (!jet) mesh.rotation.y = Math.atan2(delta.x, delta.z);
      const walking = !jet && range > (tank ? 12 : 6 + (i % 4));
      if (walking) {
        const step = dt * (tank ? 2 : 3.1);
        const q = move(
          p.x + (step * delta.x) / range,
          p.z + (step * delta.z) / range,
          tank ? 1.3 : 0.45,
        );
        p.x = q.x;
        p.z = q.z;
        roll?.(step);
      }
      soldier?.animate(dt, walking);
      if (unit.delay > 0 || range > (jet ? 21 : tank ? 17 : 12)) return;
      const start = soldier?.muzzle?.() ?? p.clone();
      laser.position.copyFrom(Vector3.Center(start, goal.mesh.position));
      laser.scaling.z = Vector3.Distance(start, goal.mesh.position);
      laser.lookAt(goal.mesh.position);
      unit.flash = 0.12;
      laser.isVisible = true;
      soldier?.fire?.();
      unit.delay = jet ? 4 : tank ? 3 : 2.5;
      // Support fire cannot deliver the final blow to the commander.
      if (goal.health > 12) strike(goal, jet ? 5 : tank ? 6 : 2);
    });
  });
}
