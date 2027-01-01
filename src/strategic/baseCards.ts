// What each card of the base panel says. Type imports and pure rules only.
import type { BaseCard } from "./baseView";
import { buildingDisplayName, CREW_PER_SHIP, formatCost, PASSIVE_TICK_MS } from "./config.ts";
import { repairCost } from "./repairs.ts";
import { buildingCost, buildingEffect, buildingToolsCost, canAffordFrom } from "./rules.ts";
import type { DevelopTarget, PlanetBuilding, ShipDef, ShipKind } from "./types";

const SHIP_LOOKS: Record<ShipKind, { icon: BaseCard["icon"]; role: string }> = {
  transport: { icon: "rocket", role: "Colonise une planète" },
  cargo: { icon: "cargo", role: "Transporte le fret" },
  combat: { icon: "plane", role: "Combat et défense" },
  radar: { icon: "radar", role: "Alerte des raids" },
  frigate: { icon: "shield", role: "Vaut 3 chasseurs" },
  repair: { icon: "heart", role: "Soigne les chasseurs" },
  drill: { icon: "tools", role: "Mine un gisement" },
  saboteur: { icon: "sword", role: "Affaiblit une base" },
  scout: { icon: "fit", role: "Explore et surveille" },
  troop: { icon: "flag", role: "Appuie les assauts" },
  carrier: { icon: "crown", role: "Vaut 5 chasseurs" },
  interceptor: { icon: "plane", role: "Freine les raids" },
  jammer: { icon: "radar", role: "Égare les raids" },
  diplomat: { icon: "journal", role: "Prolonge la trêve" },
  minelayer: { icon: "building", role: "Mines contre raids" },
  builder: { icon: "tools", role: "Accélère chantiers" },
};

export const GROUND_DEFENCE_IDS = ["shield", "flak", "minefield", "missileBattery"];
export const DEFENCE_IDS = [...GROUND_DEFENCE_IDS, "satellite"];

export function buildingCard(target: DevelopTarget, b: PlanetBuilding, busy: boolean, alloysDiscovered: boolean): BaseCard {
  if (b.damaged) {
    const price = repairCost(b);
    return {
      id: b.id,
      image: b.icon, level:b.level,
      name: buildingDisplayName(b),
      detail: `Niveau ${b.level}`,
      effect: b.id === "extractor" ? "Endommagé : production réduite à 50 %" : "Endommagé : hors service",
      cost: formatCost({ minerals: price }).join(" · "),
      action: "Réparer",
      state: target.storage.minerals >= price ? "ok" : "no",
    };
  }
  const cost = buildingCost(b, target.capacity);
  const tools = buildingToolsCost(b);
  let action = b.level === 0 ? "Construire" : "Améliorer";
  if (Math.max(cost, tools) > target.capacity) action = "Stockage insuffisant";
  if (busy) action = "En cours…";
  return {
    id: b.id,
    image: b.icon, level:b.level,
    name: buildingDisplayName(b),
    detail: `Niveau ${b.level}`,
    effect: buildingEffect(target.buildings, b.id, target.specialization, alloysDiscovered, 60_000 / PASSIVE_TICK_MS, target.biome, target.samples),
    cost: formatCost({ minerals: cost, tools }).join(" · "),
    action,
    state: busy ? "busy" : canAffordFrom(target.storage, { minerals: cost, tools }) ? "ok" : "no",
  };
}

export function shipCard(target: DevelopTarget, def: ShipDef, busy: boolean, lockedUntil: string | null): BaseCard {
  const look = SHIP_LOOKS[def.kind];
  const card = { id: def.kind, icon: look.icon, color: def.color, name: def.label, detail: look.role };
  if (lockedUntil) return { ...card, effect: lockedUntil, cost: "", action: "Verrouillé", state: "locked" };
  let action = `Construire (${Math.round(def.buildMs / 1000)} s)`;
  if (Object.values(def.cost).some((need) => need > target.capacity)) action = "Stockage insuffisant";
  if (busy) action = "En cours…";
  const affordable = target.population >= CREW_PER_SHIP && canAffordFrom(target.storage, def.cost);
  return {
    ...card,
    effect: `${CREW_PER_SHIP} citoyen d'équipage`,
    cost: formatCost(def.cost).join(" · "),
    action,
    state: busy ? "busy" : affordable ? "ok" : "no",
  };
}
