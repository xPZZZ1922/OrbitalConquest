import type { Scene } from "@babylonjs/core/scene";
import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import "@babylonjs/core/Culling/ray";
import type { District } from "../strategic/districts";
import type { DevelopTarget, PlanetBuilding } from "../strategic/types";
import type { ColonyLife } from "../strategic/colonyLife";
import type { Civilization } from "../strategic/empire";
import { buildingCost } from "../strategic/rules";
import { serviceLots, vacant, type Lot, type Site } from "../strategic/settlements";
import { isEnglish, tr } from "../core/language";
import "./cityPlan.css";

export interface TourOptions {
  district: District;
  life: ColonyLife;
  civilization?: Civilization;
  guest?: boolean;
  queued(b: PlanetBuilding): boolean;
  build(b: PlanetBuilding): void;
}

export const label = (fr: string, en: string) => isEnglish() ? en : fr;

export function cityPlan(
  scene: Scene, cam: ArcRotateCamera, ground: Mesh, world: DevelopTarget,
  options: TourOptions, bar: HTMLElement, lots: () => Map<PlanetBuilding, Lot>,
  player: Site, refresh: () => void,
) {
  const canvas = scene.getEngine().getRenderingCanvas()!;
  const panel = document.createElement("section");
  panel.className = "oc-battle oc-city-plan";
  panel.hidden = true;
  const select = document.createElement("select");
  select.setAttribute("aria-label", label("Bâtiment", "Building"));
  const hint = document.createElement("span");
  const confirm = document.createElement("button");
  const cancel = document.createElement("button");
  cancel.textContent = label("Fermer", "Close");
  panel.append(select, hint, confirm, cancel);
  document.body.append(panel);

  const trigger = document.createElement("button");
  trigger.textContent = label("Urbanisme", "City plan");
  bar.append(trigger);
  const preview = MeshBuilder.CreateCylinder("footprint", { diameter: 7.6, height: 0.4, tessellation: 48 }, scene);
  preview.isVisible = false;
  const material = new StandardMaterial("survey", scene);
  material.alpha = 0.65;
  preview.material = material;
  let candidate: Site | undefined;
  const building = () => world.buildings[select.selectedIndex];
  const instruction = label("Touchez un terrain libre.", "Pick an open site.");
  function reset() {
    candidate = undefined;
    preview.isVisible = false;
    confirm.disabled = true;
    const b = building();
    confirm.textContent = b.level || options.queued(b) ? label("Déplacer", "Move") : label("Construire", "Build");
    hint.textContent = instruction + label(" Minerai ", " Minerals ") + Math.floor(world.storage.minerals);
  }
  function pick(e: PointerEvent) {
    if (panel.hidden || e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const hit = scene.pick(e.clientX - rect.left, e.clientY - rect.top, mesh => mesh === ground);
    reset();
    if (!hit?.pickedPoint) return;
    const { x, z } = hit.pickedPoint;
    const b = building();
    const blocked = [...serviceLots, { x: player.x, z: player.z, radius: 0.5 }];
    for (const [other, lot] of lots()) if (other !== b) blocked.push(lot);
    const valid = vacant({ x, z }, blocked);
    preview.position.set(x, 0.32, z);
    preview.isVisible = true;
    material.emissiveColor = Color3.FromHexString(valid ? "#43ecb4" : "#f85842");
    if (!valid) {
      hint.textContent = label("Zone réservée ou occupée.", "Reserved or occupied.");
      return;
    }
    if (!b.level && !options.queued(b) && world.storage.minerals < buildingCost(b, world.capacity)) {
      hint.textContent = label("Minerai insuffisant.", "Insufficient minerals.");
      return;
    }
    candidate = { x, z };
    confirm.disabled = false;
    hint.textContent = b.level || options.queued(b)
      ? label("Déplacement gratuit", "Free relocation")
      : label("Chantier actif au retour sur la carte.", "Construction runs on the map.");
  }
  confirm.onclick = () => {
    if (!candidate) return;
    const b = building();
    if (!b.level && !options.queued(b)) {
      options.build(b);
      if (!options.queued(b)) return;
    }
    (options.district.sites ??= {})[b.id] = candidate;
    refresh();
    close();
  };
  select.onchange = reset;
  let previous = [cam.alpha, cam.beta, cam.radius];
  function close() {
    if (panel.hidden) return;
    preview.isVisible = false;
    panel.hidden = true;
    bar.style.display = "";
    [cam.alpha, cam.beta, cam.radius] = previous;
    cam.attachControl(canvas, true);
  }
  cancel.onclick = close;
  trigger.onclick = () => {
    previous = [cam.alpha, cam.beta, cam.radius];
    cam.detachControl();
    bar.style.display = "none";
    panel.hidden = false;
    select.replaceChildren(...world.buildings.map(b => {
      const status = b.level ? label("Niv. ", "Lv. ") + b.level
        : options.queued(b) ? label("Chantier", "Queued")
        : buildingCost(b, world.capacity) + label(" minerais", " minerals");
      return new Option(tr(b.name) + " · " + status, b.id);
    }));
    reset();
  };
  canvas.addEventListener("pointerdown", pick);
  scene.onDisposeObservable.add(() => {
    canvas.removeEventListener("pointerdown", pick);
    panel.remove();
  });
  return {
    trigger, close,
    get active() { return !panel.hidden; },
    frame() {
      cam.target.set(0, 0, 0);
      cam.alpha = -Math.PI / 2;
      cam.beta = 0.14;
      const aspect = scene.getEngine().getAspectRatio(cam);
      const available = 1 - 2 * panel.offsetHeight / canvas.clientHeight;
      cam.radius = 62 / Math.min(1, aspect, Math.max(0.4, available));
    },
  };
}
