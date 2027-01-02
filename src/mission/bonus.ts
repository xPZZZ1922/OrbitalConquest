// Pickups that appear between waves: a repair or two temporary boosts. Shared by ground and space.
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import { playSfx } from "../core/AudioManager";
import type { BonusKind } from "./missions";

const BOOST_MS = 12000;
const LIFE_MS = 25000;
const LOOKS: Record<BonusKind, { label: string; color: Color3 }> = {
  heal: { label: "Soin", color: new Color3(0.2, 1, 0.4) },
  power: { label: "Dégâts", color: new Color3(1, 0.55, 0.1) },
  speed: { label: "Vitesse", color: new Color3(0.2, 0.75, 1) },
};

export function createBonuses(scene: Scene, ui: AdvancedDynamicTexture) {
  const items: Array<{ kind: BonusKind; mesh: Mesh; label: TextBlock; ttlMs: number }> = [];
  const boosts = { power: 0, speed: 0 };
  const materials = new Map<BonusKind, StandardMaterial>();

  const remove = (index: number) => {
    items[index].mesh.dispose();
    items[index].label.dispose();
    items.splice(index, 1);
  };

  return {
    /** The pickups still lying around. */
    items,
    spawn(kind: BonusKind, at: Vector3, size: number) {
      let material = materials.get(kind);
      if (!material) {
        material = new StandardMaterial(`bonus-${kind}`, scene);
        material.emissiveColor = LOOKS[kind].color.scale(0.8);
        material.disableLighting = true;
        materials.set(kind, material);
      }
      const mesh = MeshBuilder.CreatePolyhedron(`bonus-${kind}`, { type: kind === "heal" ? 0 : 1, size }, scene);
      mesh.position.copyFrom(at);
      mesh.material = material;
      mesh.isPickable = false;
      const label = new TextBlock("bonusLabel", LOOKS[kind].label);
      label.color = "white";
      label.fontSize = 14;
      label.outlineWidth = 3;
      label.outlineColor = "#000000";
      label.height = "20px";
      label.width = "120px";
      ui.addControl(label);
      label.linkWithMesh(mesh);
      label.linkOffsetY = -34;
      items.push({ kind, mesh, label, ttlMs: LIFE_MS });
    },
    /** Advances time and returns what the player has just picked up. */
    update(dtMs: number, player: Vector3, reach: number, collector?: Vector3): BonusKind[] {
      boosts.power = Math.max(0, boosts.power - dtMs);
      boosts.speed = Math.max(0, boosts.speed - dtMs);
      const picked: BonusKind[] = [];
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        item.mesh.rotation.y += dtMs / 500;
        item.ttlMs -= dtMs;
        const taken = Vector3.Distance(item.mesh.position, player) <= reach ||
          (!!collector && Vector3.Distance(item.mesh.position,collector)<1);
        if (taken) {
          if (item.kind !== "heal") boosts[item.kind] = BOOST_MS;
          picked.push(item.kind);
          playSfx("claim");
        }
        if (taken || item.ttlMs <= 0) remove(i);
      }
      return picked;
    },
    damageFactor: () => (boosts.power > 0 ? 1.5 : 1),
    speedFactor: () => (boosts.speed > 0 ? 1.35 : 1),
    /** The boosts running, for the HUD; empty when there are none. */
    status: () =>
      [
        boosts.power > 0 ? `Dégâts + : ${Math.ceil(boosts.power / 1000)} s` : "",
        boosts.speed > 0 ? `Vitesse + : ${Math.ceil(boosts.speed / 1000)} s` : "",
      ]
        .filter(Boolean)
        .join(" · "),
  };
}
