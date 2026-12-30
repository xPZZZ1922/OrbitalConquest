import type { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { createCharacter, createLook } from "./characters";
import { isEnglish } from "../core/language";
import type { DevelopTarget } from "../strategic/types";

/** Compact, explorable ship deck. Wreck objectives must be performed in order. */
export function interior(
  engine: Engine,
  world: DevelopTarget,
  mode: "ship" | "wreck",
  exit: (completed: boolean) => void,
) {
  const scene = new Scene(engine),
    wreck = mode === "wreck";
  const text = (fr: string, en: string) => (isEnglish() ? en : fr);
  scene.clearColor = new Color4(0.015, 0.025, 0.045, 1);
  new HemisphericLight("interiorLight", new Vector3(0, 1, 0), scene).intensity =
    wreck ? 0.45 : 0.85;
  const cam = new ArcRotateCamera(
    "deckCamera",
    -Math.PI / 2,
    1.05,
    7,
    new Vector3(0, 1, 0),
    scene,
  );
  cam.attachControl(engine.getRenderingCanvas(), true);
  cam.lowerRadiusLimit = 3;
  cam.upperRadiusLimit = 10;
  cam.upperBetaLimit = 1.45;
  cam.panningSensibility = 0;
  cam.keysDown = [];
  cam.keysUp = [];
  cam.keysLeft = [];
  cam.keysRight = [];
  const material = (hex: string, glow = false) => {
    const m = new StandardMaterial(hex, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    if (glow) m.emissiveColor = m.diffuseColor;
    return m;
  };
  const steel = material("#26394b"),
    wall = material("#43596b"),
    light = material(wreck ? "#ff8855" : "#62e6ff", true);
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m = wall,
  ) => {
    const b = MeshBuilder.CreateBox(
      "deck",
      { width: w, height: h, depth: d },
      scene,
    );
    b.position.set(x, y, z);
    b.material = m;
    return b;
  };
  box(0, -0.2, 0, 18, 0.4, 46, steel);
  for (const x of [-9, 9]) box(x, 1.5, 0, 0.3, 3, 46);
  for (const z of [-23, 23]) box(0, 1.5, z, 18, 3, 0.3);
  for (const z of [-12, 0, 12])
    for (const x of [-5.5, 5.5]) {
      box(x, 1.5, z, 7, 3, 0.2);
      box(x, 2.9, z, 7, 0.1, 0.3, light);
    }
  for (let z = -21; z <= 21; z += 3)
    for (const x of [-8.7, 8.7]) box(x, 0.3, z, 0.12, 0.12, 1.5, light);
  const rooms = [
    text("Hangar", "Hangar"),
    text("Équipage", "Crew quarters"),
    text("Armurerie", "Armory"),
    text("Cockpit", "Cockpit"),
  ];
  for (let i = 0; i < 4; i++) {
    const z = -18 + i * 12;
    box(5, 1, z, 3, 2, 2, steel);
    box(5, 2.1, z, 2, 0.15, 1, light);
    if (i === 0) {
      box(-4, 0.8, z, 3, 1.3, 5);
      box(-4, 1.6, z, 1.5, 0.4, 2, light);
    }
    if (i === 1)
      for (let j = 0; j < 3; j++) {
        box(-5, 0.5, z - 2 + j * 2, 3, 0.6, 1.3);
        const crew = createCharacter(
          scene,
          "crew" + j,
          createLook(scene, "crew" + j, Color3.Gray(), Color3.Teal()),
          false,
        );
        crew.hitbox.position.set(-2, 1, z - 2 + j * 2);
      }
    if (i === 2)
      for (let j = 0; j < 4; j++) box(-6 + j, 1.3, z, 0.18, 1.6, 0.4, light);
  }
  const body = createCharacter(
      scene,
      "boarder",
      createLook(scene, "boarder", Color3.White(), Color3.Teal()),
      false,
    ),
    p = body.hitbox;
  p.position.set(0, 1, -20);
  const bar = document.createElement("section");
  bar.className = "oc-battle";
  const title = document.createElement("b"),
    status = document.createElement("span");
  bar.append(title, status);
  document.body.append(bar);
  const keys = new Set<string>();
  let stage = 0,
    finished = false;
  const points = [
    new Vector3(5, 1, -6),
    new Vector3(5, 1, 18),
    new Vector3(0, 1, -20),
  ];
  const objective = () =>
    [
      text("Rétablir le courant · équipage", "Restore power · crew quarters"),
      text("Récupérer les données · cockpit", "Recover data · cockpit"),
      text("Évacuer · hangar", "Evacuate · hangar"),
    ][stage];
  function leave() {
    if (finished) return;
    finished = true;
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
    bar.remove();
    scene.dispose();
    exit(stage === 3);
  }
  const interact = () => {
    if (!wreck) {
      status.textContent = text(
        "Systèmes opérationnels. Équipage prêt au départ.",
        "Systems operational. Crew ready for departure.",
      );
      return;
    }
    if (Vector3.Distance(p.position, points[stage]) > 3) {
      status.textContent = text(
        "Approchez le terminal indiqué.",
        "Move closer to the marked terminal.",
      );
      return;
    }
    stage++;
    if (stage === 3) {
      world.storage.minerals = Math.min(
        world.capacity,
        world.storage.minerals + 60,
      );
      world.storage.tools = Math.min(world.capacity, world.storage.tools + 15);
      leave();
    }
  };
  const down = (e: KeyboardEvent) => {
    if (e.key === "Escape") leave();
    else if (e.key.toLowerCase() === "e" && !e.repeat) interact();
    else keys.add(e.key.toLowerCase());
  };
  const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()),
    clear = () => keys.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  for (const [caption, key] of [
    ["←", "a"],
    ["↑", "w"],
    ["↓", "s"],
    ["→", "d"],
    [text("Interagir [E]", "Interact [E]"), "e"],
    [text("Retour en orbite", "Return to orbit"), ""],
  ]) {
    const b = document.createElement("button");
    b.textContent = caption;
    bar.append(b);
    if (key === "e") b.onclick = interact;
    else if (!key) b.onclick = leave;
    else {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        keys.add(key);
      };
      b.onlostpointercapture = () => keys.delete(key);
    }
  }
  const marker = MeshBuilder.CreateTorus(
    "objective",
    { diameter: 2, thickness: 0.1 },
    scene,
  );
  marker.material = light;
  marker.isVisible = wreck;
  scene.onBeforeRenderObservable.add(() => {
    if (document.hidden || finished) return;
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000),
      held = (...k: string[]) => Number(k.some((x) => keys.has(x)));
    const f = held("w", "z", "arrowup") - held("s", "arrowdown"),
      r = held("d", "arrowright") - held("a", "q", "arrowleft");
    const move = new Vector3(
      -Math.cos(cam.alpha) * f - Math.sin(cam.alpha) * r,
      0,
      -Math.sin(cam.alpha) * f + Math.cos(cam.alpha) * r,
    );
    if (f || r) {
      move.normalize().scaleInPlace(5 * dt);
      const n = p.position.add(move);
      if (
        Math.abs(n.x) < 8 &&
        Math.abs(n.z) < 22 &&
        ![-12, 0, 12].some(
          (z) => Math.abs(n.z - z) < 0.65 && Math.abs(n.x) > 1.35,
        ) &&
        !(
          Math.abs(n.x - 5) < 2 &&
          [-18, -6, 6, 18].some((z) => Math.abs(n.z - z) < 1.6)
        )
      )
        p.position.copyFrom(n);
      p.rotation.y = Math.atan2(move.x, move.z);
    }
    body.animate(dt, !!(f || r));
    cam.target.copyFrom(p.position);
    title.textContent =
      rooms[Math.min(3, Math.max(0, Math.floor((p.position.z + 24) / 12)))] +
      " · WASD / ZQSD";
    if (wreck) {
      marker.position.copyFrom(points[stage]);
      marker.position.y = 0.1;
      status.textContent =
        objective() +
        " · " +
        text("60 minerais + 15 outils", "60 minerals + 15 tools");
    }
  });
  return scene;
}
