import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { isEnglish } from "../core/language";

interface Options {
  position(): Vector3;
  active(): boolean;
  block?(x: number, z: number, radius: number): void;
  shoot?(position: Vector3): void;
  extract?(): void;
}
/** A sortie carries 120 construction units. A generator powers nearby equipment. */
export function outposts(scene: Scene, o: Options) {
  const label = (fr: string, en: string) => (isEnglish() ? en : fr);
  const touch=matchMedia("(pointer: coarse)").matches;
  const panel = document.createElement("section");
  panel.className = "oc-battle oc-outposts";
  panel.style.top = "80px";
  panel.style.bottom = "auto";
  panel.style.maxWidth = "95vw";
  const title = document.createElement("b");
  panel.append(title);
  document.body.append(panel);
  const costs = [40, 15, 30, 35],
    names = [
      label("Tourelle", "Turret"),
      label("Mur", "Wall"),
      label("Extracteur", "Extractor"),
      label("Générateur", "Generator"),
    ];
  let supply = 120,
    elapsed = 0;
  const built: { kind: number; at: Vector3 }[] = [];
  const buttons: HTMLButtonElement[] = [];
  const update = () => {
    title.textContent =
      label("Avant-poste · matériel ", "Outpost · supplies ") + supply;
    buttons.forEach(
      (b, i) => (b.disabled = supply < costs[i] || built.length >= 12),
    );
  };
  const place = (kind: number) => {
    if (!o.active() || supply < costs[kind] || built.length >= 12) return;
    const at = o.position().clone();
    at.z += 3;
    if (built.some((b) => Vector3.Distance(b.at, at) < 3)) {
      title.textContent = label(
        "Emplacement occupé : déplacez-vous.",
        "Site occupied: move to another location.",
      );
      return;
    }
    supply -= costs[kind];
    built.push({ kind, at });
    const m = new StandardMaterial("outpost", scene);
    m.diffuseColor = Color3.FromHexString(
      ["#7ec8db", "#a2a9b5", "#e6ae52", "#72dcb8"][kind],
    );
    m.emissiveColor = m.diffuseColor.scale(0.15);
    const base = MeshBuilder.CreateBox(
      names[kind],
      {
        width: kind === 1 ? 4 : 2,
        height: kind === 1 ? 2 : 1,
        depth: kind === 1 ? 0.65 : 2,
      },
      scene,
    );
    base.position.copyFrom(at);
    base.position.y = kind === 1 ? 1 : 0.5;
    base.material = m;
    if (kind !== 1) {
      const top = MeshBuilder.CreateCylinder(
        "equipment",
        { height: 2, diameter: kind === 0 ? 0.6 : 1.2, tessellation: 12 },
        scene,
      );
      top.position.copyFrom(at);
      top.position.y = 2;
      top.material = m;
      if (kind === 0) {
        top.rotation.x = Math.PI / 2;
        top.position.z += 0.8;
      }
    }
    o.block?.(at.x, at.z, kind === 1 ? 2 : 1.3);
    update();
  };
  const shortcuts = ["7", "8", "9", "0"];
  names.forEach((n, i) => {
    const b = document.createElement("button");
    b.textContent = n + (touch?" · ":" [" + shortcuts[i] + "] · ") + costs[i];
    b.onclick = () => place(i);
    panel.append(b);
    buttons.push(b);
  });
  const toggle = document.createElement("button");
  toggle.textContent = touch?label("Construire","Build"):label("Construction [B]", "Build [B]");
  panel.prepend(toggle);
  let expanded = false;
  const visibility = () => {
    panel.classList.toggle("expanded",expanded);
    buttons.forEach((b) => (b.hidden = !expanded));
    title.hidden = !expanded;
  };
  toggle.onclick = () => {
    expanded = !expanded;
    visibility();
  };
  const key = (e: KeyboardEvent) => {
    if (e.repeat || !o.active()) return;
    if (e.key.toLowerCase() === "b") {
      expanded = !expanded;
      visibility();
    } else if (expanded && shortcuts.includes(e.key))
      place(shortcuts.indexOf(e.key));
  };
  window.addEventListener("keydown", key);
  update();
  visibility();
  scene.onBeforeRenderObservable.add(() => {
    if (!o.active() || document.hidden) return;
    elapsed += Math.min(0.1, scene.getEngine().getDeltaTime() / 1000);
    if (elapsed < 2) return;
    elapsed = 0;
    for (const b of built) {
      const powered = built.some(
        (g) => g.kind === 3 && Vector3.Distance(g.at, b.at) < 12,
      );
      if (!powered) continue;
      if (b.kind === 0) o.shoot?.(b.at);
      if (b.kind === 2) o.extract?.();
    }
  });
  scene.onDisposeObservable.add(() => {
    panel.remove();
    window.removeEventListener("keydown", key);
  });
}
