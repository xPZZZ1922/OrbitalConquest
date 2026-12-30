// Rough pacing check: `npm run balance`. A greedy player who never waits for nothing.
import {
  AI_BASE_COUNT,
  AI_BASE_RAID_COOLDOWN_MS,
  AI_RAIDER_POWER,
  BUILDING_BASE_DURATION_MS,
  BUILDING_DURATION_PER_LEVEL_MS,
  createDefaultBuildings,
  ERAS,
  HOME_INTEGRITY_MAX,
  HOME_STORAGE_CAPACITY,
  MINERALS_PER_TICK,
  MOON_STORAGE_CAPACITY,
  PASSIVE_TICK_MS,
  SPACE_AGE_ERA_INDEX,
} from "../src/strategic/config.ts";
import { DIFFICULTIES } from "../src/strategic/profile.ts";
import { buildingCost, buildingLevel, buildingToolsCost, canAffordFrom, computeProduction, depositTo, raidOutcome, spendFrom } from "../src/strategic/rules.ts";

const WAREHOUSE_BONUS = 200;
const minutes = (ms: number) => `${Math.floor(ms / 60000)} min ${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}`;

function eraTimes(nodes: number) {
  const buildings = createDefaultBuildings();
  const storage = { minerals: 300, energy: 150, alloys: 0, tools: 0 };
  const pending: Array<{ at: number; apply: () => void; key: string }> = [];
  let capacity = HOME_STORAGE_CAPACITY;
  let era = 0;
  const reached: string[] = [];
  const build = (id: string, now: number) => {
    const b = buildings.find((x) => x.id === id)!;
    if (pending.some((p) => p.key === id)) return;
    const cost = { minerals: buildingCost(b, capacity), tools: buildingToolsCost(b) };
    if (cost.minerals > capacity && id !== "warehouse") return build("warehouse", now);
    if (!spendFrom(storage, cost)) return;
    pending.push({
      key: id,
      at: now + BUILDING_BASE_DURATION_MS + b.level * BUILDING_DURATION_PER_LEVEL_MS,
      apply: () => {
        b.level++;
        if (id === "warehouse") capacity += WAREHOUSE_BONUS;
      },
    });
  };

  for (let now = 0; now < 3_600_000 && era < SPACE_AGE_ERA_INDEX; now += PASSIVE_TICK_MS) {
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].at <= now) pending.splice(i, 1)[0].apply();
    }
    const output = computeProduction(buildings, "balanced", era >= 1);
    output.minerals += nodes * MINERALS_PER_TICK;
    for (const resource of ["minerals", "energy", "alloys", "tools"] as const) depositTo(storage, resource, output[resource], capacity);

    if (pending.some((p) => p.key === "era")) continue;
    const next = ERAS[era];
    const missing = (next.requiredBuildings ?? []).find((r) => buildingLevel(buildings, r.id) < r.level);
    if (!missing && canAffordFrom(storage, next.cost)) {
      spendFrom(storage, next.cost);
      pending.push({
        key: "era",
        at: now + next.durationMs,
        apply: () => {
          era++;
          reached.push(`${next.name} : ${minutes(now + next.durationMs)}`);
        },
      });
      continue;
    }
    if (Object.values(next.cost).some((need) => need > capacity)) build("warehouse", now);
    if (missing) build(missing.id, now);
    if (buildingLevel(buildings, "extractor") < 3) build("extractor", now);
    if (next.cost.energy && buildingLevel(buildings, "powerplant") < 2) build("powerplant", now);
  }
  return reached;
}

for (const nodes of [0, 2]) {
  console.log(`\nEnchaînement des ères avec ${nodes} gisement(s)`);
  for (const line of eraTimes(nodes)) console.log(`  ${line}`);
}

console.log("\nRaids à l'âge spatial : temps avant la défaite si rien n'est reconstruit");
for (const [id, difficulty] of Object.entries(DIFFICULTIES)) {
  const power = Math.round(AI_RAIDER_POWER * difficulty.raidPowerFactor);
  const every = (AI_BASE_RAID_COOLDOWN_MS * difficulty.raidIntervalFactor) / AI_BASE_COUNT;
  for (const [label, flak, defenders] of [["sans défense", 0, 0], ["1 chasseur", 0, 1], ["1 chasseur + DCA", 1, 1]] as const) {
    const { damage } = raidOutcome({ raiderPower: power, minefield: 0, flak, shield: 0, defenders });
    const survival = damage > 0 ? minutes(Math.ceil(HOME_INTEGRITY_MAX / damage) * every) : "indéfiniment";
    console.log(`  ${id.padEnd(7)} ${label.padEnd(18)} ${survival}`);
  }
}

const tooBig = createDefaultBuildings().filter((b) => b.baseCost > MOON_STORAGE_CAPACITY);
console.log(`\nBâtiments impossibles sur une lune (stock ${MOON_STORAGE_CAPACITY}) : ${tooBig.map((b) => b.name).join(", ") || "aucun"}`);
