import type { Scene } from "@babylonjs/core/scene";
import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { DevelopTarget } from "../strategic/types";
import { distance, polar, type Site } from "../strategic/settlements";
import { label, type TourOptions } from "./cityPlan";

type Box = (x: number, y: number, z: number, w: number, h: number, d: number, m?: StandardMaterial) => Mesh;
type Tower = (x: number, y: number, z: number, d: number, h: number, m?: StandardMaterial, top?: number) => Mesh;

export function groundEvents(
  scene: Scene, world: DevelopTarget, options: TourOptions | undefined, bar: HTMLElement,
  box: Box, tower: Tower, mat: (hex: string, lit?: boolean) => StandardMaterial, refresh: () => void,
) {
  const index = Number(world.key.split("-")[1]);
  const native = options?.civilization ?? (options?.guest || index % 3 === 0
    ? (["consortium", "synod", "dominion"] as const)[(index + Math.floor(index / 3)) % 3] : undefined);
  const crisis = options?.guest ? undefined : options?.life;
  const action = document.createElement("button");
  action.hidden = true;
  bar.append(action);
  let time = 0;
  let visitors: ((p: Site) => void) | undefined;
  if (native) {
    const traders = native === "consortium", mystics = native === "synod";
    const name = traders ? label("Consortium d’Hélice", "Helix Consortium")
      : mystics ? label("Synode de Véga", "Vega Synod") : label("Dominion de Khar", "Khar Dominion");
    const message = traders ? label("Nos convois livrent des outils.", "Our convoys deliver tools.")
      : mystics ? label("Nous étudions les étoiles.", "We study the stars.")
      : label("Nos sentinelles surveillent les mines.", "Our sentries guard the mines.");
    const glow = mat(traders ? "#ffbc56" : mystics ? "#da8bff" : "#ff604a", true);
    const shell = mat(traders ? "#a26e34" : mystics ? "#6358a3" : "#65373e");
    const dark = mat("#182836");
    for (let i = 0; i < 12; i++) {
      const { x, z } = polar(i * Math.PI / 6, 30);
      const h = 5 + (i % 3) * 2;
      tower(x, -2, z, 9, 5, dark);
      if (traders) {
        for (let j = 0; j < 3; j++) {
          tower(x, 1 + j * h / 3, z, 7 - j, 1, shell, 4);
          tower(x, 1.6 + j * h / 3, z, 4, 0.25, glow);
          tower(x, 1 + j * h / 3, z, 3, h / 2, dark);
        }
      } else if (mystics) {
        tower(x, h / 2, z, 5, h, shell, 0.2);
        tower(x, h + 1, z, 0, 2, glow, 2);
        tower(x, h + 3, z, 2, 2, glow, 0);
      } else {
        for (const s of [-1, 1]) {
          box(x + s * 2, h / 2, z, 2, h, 4, shell);
          box(x + s * 2, h - 1, z, 2.1, 0.35, 4.1, glow);
        }
        box(x, h * 0.65, z, 6, 1, 3, dark);
      }
    }
    const residents = Array.from({ length: 4 }, (_, i) => {
      const root = new TransformNode("envoy", scene);
      const width = mystics ? 0.6 : traders ? 0.92 : 1.3;
      tower(0, 0.9, 0, width, 1.15, shell, mystics ? 0.15 : 0.85).parent = root;
      tower(0, 1.7, 0, width, 0.55, dark, mystics ? 0 : width).parent = root;
      for (const side of [-1, 1]) {
        box(side * 0.15, 1.7, 0.38 * width, 0.11, 0.12, 0.15, glow).parent = root;
        box(side * width * 0.55, 1.27, 0, 0.18, 0.7, 0.22, glow).parent = root;
        if (!mystics) box(side * 0.22, 0.29, 0, 0.24, 0.5, 0.28, dark).parent = root;
      }
      if (traders) box(0, 1, 0.6, 0.85, 0.6, 0.6, dark).parent = root;
      return { root, angle: i * Math.PI / 2 };
    });
    let talk = false;
    action.onclick = () => { talk = !talk; };
    visitors = p => {
      let near = false;
      residents.forEach(({ root, angle }, i) => {
        const a = angle + time * (traders ? 0.33 : mystics ? -0.21 : 0.55);
        const base = polar(a, 3.7);
        const gap = distance(base, p);
        const approach = traders ? Math.max(0, Math.min(0.7, 1 - gap / 8)) : 0;
        root.position.set(base.x + (p.x - base.x) * approach,
          mystics ? 1.25 + Math.sin(time * 2 + i) * 0.48 : 0.12 + 0.07 * Math.abs(Math.sin(time * 7)),
          base.z + (p.z - base.z) * approach);
        if (distance(root.position, p) < 5) {
          near = true;
          root.lookAt(new Vector3(p.x, root.position.y, p.z));
        } else root.rotation.y = a + Math.PI / 2;
      });
      if (!near) talk = false;
      action.hidden = false;
      action.disabled = !near;
      const title = talk ? message : name + (near ? label(" · Parler", " · Talk") : "");
      if (action.textContent !== title) action.textContent = title;
    };
  }

  let rescue: ((p: Site, cam: ArcRotateCamera) => void) | undefined;
  if (crisis?.disaster) {
    bar.classList.add("rescuing");
    const kind = crisis.kind;
    const hazard = [label("Incendie", "Fire"), label("Séisme", "Quake"), label("Éruption", "Eruption")][kind];
    const verb = [label("Éteindre", "Extinguish"), label("Étayer", "Brace"), label("Colmater", "Seal")][kind];
    const heat = mat(kind === 1 ? "#947e72" : "#fc481c", kind !== 1);
    const warning = mat("#ffbf44", true);
    const target = new TransformNode("distress", scene);
    tower(0, 0.22, 0, 2.4, 0.22, warning).parent = target;
    tower(0, 6, 0, 0.02, 1.5, warning, 1.5).parent = target;
    if (kind === 2) tower(0, 0.6, 0, 2.5, 1.2, heat, 1.1).parent = target;
    const debris = Array.from({ length: 9 }, (_, i) => {
      const { x, z } = polar(i * 2.4, 0.32 + i * 0.05);
      const m = kind === 0 ? tower(x, 1.1, z, 0.64, 2.4, i % 2 ? warning : heat, 0)
        : box(x, 0.7, z, 0.65, 0.9, 0.75, heat);
      m.parent = target;
      return m;
    });
    let stage = 0;
    function advance() {
      // Search along an unobstructed ray from the landing point, even on dense maps.
      let best = 1.5;
      let point = polar(stage * 2.1, best);
      const sites = Object.values(options?.district.sites ?? {});
      for (let i = -6; i <= 6; i++) {
        const a = stage * 2.1 + i * 0.1;
        for (let r = 2; r <= 10; r += 0.5) {
          const next = polar(a, r);
          if (sites.some(s => distance(s, next) < 4.6)) break;
          if (r > best) { best = r; point = next; }
        }
      }
      target.position.set(point.x, 0, point.z);
    }
    advance();
    action.classList.add("oc-relief");
    action.onclick = () => {
      if (action.disabled || !crisis.disaster) return;
      action.disabled = true;
      if (++stage < 3) { advance(); return; }
      target.dispose();
      crisis.disaster = 0;
      crisis.happiness = Math.min(100, crisis.happiness + 25);
      for (const b of world.buildings) if (b.damaged) {
        b.damaged = false;
        b.repairGrace = 180;
      }
      action.textContent = label("Colonie secourue", "Colony saved");
      bar.classList.remove("rescuing");
      refresh();
      rescue = undefined;
    };
    rescue = (p, cam) => {
      const d = distance(p, target.position);
      const delta = Math.atan2(target.position.x - p.x, target.position.z - p.z) + cam.alpha + Math.PI / 2;
      const arrow = ["↑","↗","→","↘","↓","↙","←","↖"][(Math.round(delta * 4 / Math.PI) + 800) % 8];
      action.disabled = d > 2.9;
      action.hidden = false;
      const title = hazard + " · " + (stage + 1) + "/3 · " + (action.disabled ? arrow + " " + Math.ceil(d) + " m" : verb);
      if (action.textContent !== title) action.textContent = title;
      debris.forEach((m, i) => {
        if (kind === 0) m.scaling.y = 1.2 + 0.45 * Math.sin(time * 11 + i);
        else if (kind === 1) m.rotation.z = i + 0.2 * Math.sin(time * 20 + i);
        else {
          const t = (time + i * 0.23) % 1;
          m.position.y = 1 + 14 * t * (1 - t);
          m.rotation.x = i + time * 4;
        }
      });
    };
  }
  return (dt: number, player: Site, hidden: boolean, camera: ArcRotateCamera) => {
    time += dt;
    if (hidden) { action.hidden = true; return; }
    if (rescue) rescue(player, camera);
    else visitors?.(player);
  };
}
