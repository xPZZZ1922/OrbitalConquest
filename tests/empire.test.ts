import assert from "node:assert/strict";
import test from "node:test";
import { CIVILIZATIONS, PROJECTS, convoyPosition, createEmpire, influenceAt } from "../src/strategic/empire.ts";
import type { EmpireColony, EmpireWorld } from "../src/strategic/empire.ts";

function colony(key: string, x: number): EmpireColony {
  return {
    key, getName: () => key, mapPosition: { x, z: 0 }, capacity: 1000, specialization: "balanced",
    storage: { minerals: 850, energy: 850, alloys: 850, tools: 850 },
  };
}

function world(index: number, x: number, specialization: EmpireWorld["specialization"], visible = true): EmpireWorld {
  return { index, name: `World ${index}`, pos: { x, z: 0 }, specialization, visible, colonized: false, reserved: false };
}

test("orbital construction pays locally once and expands the colony's influence on completion", () => {
  const home = colony("home", 0);
  const empire = createEmpire();
  assert.equal(empire.build(home, "station", 3), false);
  assert.equal(empire.build(home, "swarm", 5), false);
  assert.equal(empire.build(home, "station", 4), true);
  assert.equal(empire.build(home, "station", 4), false);
  assert.equal(home.storage.minerals, 850 - PROJECTS.station.cost.minerals);
  assert.equal(influenceAt({ x: 16, z: 0 }, empire.borders([home], [])), undefined);
  empire.update(PROJECTS.station.seconds, 4, home, [home], []);
  assert.equal(influenceAt({ x: 16, z: 0 }, empire.borders([home], [])), "player");
});

test("a saved megastructure resumes construction and produces energy in completed stages", () => {
  const home = colony("home", 0);
  const empire = createEmpire();
  empire.build(home, "station", 5);
  empire.update(PROJECTS.station.seconds, 5, home, [home], []);
  assert.equal(empire.build(home, "swarm", 5), true);
  empire.update(12, 5, home, [home], []);
  const restored = createEmpire(JSON.parse(JSON.stringify(empire.save())));
  restored.update(PROJECTS.swarm.seconds - 12, 5, home, [home], []);
  assert.equal(restored.project("home", "swarm")?.complete, 1);
  assert.equal(home.storage.energy, 856);
  assert.equal(empire.project("home", "swarm")?.remaining, PROJECTS.swarm.seconds - 12);
});

test("trade cargo is removed on departure, moves on the map and delivers once after reload", () => {
  const home = colony("home", 0);
  const outpost = colony("outpost", 120);
  const empire = createEmpire();
  empire.build(outpost, "station", 4);
  const stockAfterBuild = { ...outpost.storage };
  empire.update(PROJECTS.station.seconds, 4, home, [home, outpost], []);
  const [flight] = empire.state.convoys;
  assert.ok(flight);
  assert.equal(outpost.storage[flight.resource] + flight.amount, stockAfterBuild[flight.resource]);
  empire.update(12, 4, home, [home, outpost], []);
  assert.deepEqual(convoyPosition(flight, home.mapPosition), { x: 60, z: 0 });
  const restored = createEmpire(empire.save());
  assert.equal(home.storage[flight.resource], 850);
  restored.update(12, 4, home, [home, outpost], []);
  assert.equal(home.storage[flight.resource], 850 + flight.amount);
});

test("independent civilizations settle specialized worlds and contact respects discovery", () => {
  const home = colony("home", 0);
  const empire = createEmpire();
  const hidden = world(0, 52, "industrial", false);
  const visible = [world(1, 72, "energy"), world(2, 92, "mining"), world(3, 73, "energy")];
  empire.update(2, 4, home, [home], [hidden, ...visible]);
  assert.equal(empire.isClaimed(hidden.index), true);
  assert.equal(empire.contact("consortium", [hidden, ...visible]), undefined);
  assert.equal(empire.borders([home], [hidden, ...visible]).some((border) => border.owner === "consortium"), false);
  assert.deepEqual(empire.contact("synod", visible)?.claims, [1]);
  assert.deepEqual(empire.contact("dominion", visible)?.claims, [2]);
  assert.equal(empire.signPact("synod", visible, home), false);
  empire.build(home, "station", 4);
  empire.update(PROJECTS.station.seconds, 4, home, [home], [hidden, ...visible]);
  const alloys = home.storage.alloys;
  assert.equal(empire.signPact("synod", visible, home), true);
  assert.equal(home.storage.alloys, alloys - CIVILIZATIONS.synod.price);
  empire.update(2, 4, home, [home], [hidden, ...visible]);
  assert.equal(empire.state.convoys[0]?.resource, "energy");
});

test("specialized stations provide mining, defense and surveillance only after completion", () => {
  const home = colony("home", 0);
  home.specialization = "mining";
  const empire = createEmpire();
  for (const kind of ["mining", "defense", "observatory"] as const) assert.equal(empire.build(home, kind, 4), true);
  const minerals = home.storage.minerals;
  assert.equal(empire.defensePower("home"), 0);
  assert.equal(empire.surveillanceRange("home"), 0);
  empire.update(PROJECTS.defense.seconds, 4, home, [home], []);
  assert.equal(home.storage.minerals, minerals + 12);
  assert.equal(empire.defensePower("home"), 16);
  assert.equal(empire.surveillanceRange("home"), 10);
});

test("orbital shipyards speed shipbuilding and jump gates require two completed endpoints", () => {
  const home = colony("home", 0);
  const remote = colony("remote", 150);
  const empire = createEmpire();
  for (const site of [home, remote]) assert.equal(empire.build(site, "station", 6), true);
  empire.update(PROJECTS.station.seconds, 6, home, [home, remote], []);
  assert.equal(empire.shipTimeFactor("home"), 1);
  assert.equal(empire.build(home, "foundry", 6), true);
  const alloys = home.storage.alloys;
  empire.update(PROJECTS.foundry.seconds, 6, home, [home, remote], []);
  assert.equal(empire.shipTimeFactor("home"), 0.88);
  assert.ok(home.storage.alloys >= alloys + 3);
  const colonies = [home, remote];
  const destination = { x: 147, z: 3 };
  for (let phase = 0; phase < PROJECTS.gate.stages; phase++) {
    for (const site of colonies) {
      Object.assign(site.storage, { minerals: 850, energy: 850, alloys: 850, tools: 850 });
      assert.equal(empire.build(site, "gate", 6), true);
    }
    assert.equal(empire.portalArrival(home.mapPosition, destination, colonies), undefined);
    empire.update(PROJECTS.gate.seconds, 6, home, colonies, []);
  }
  assert.deepEqual(empire.portalArrival(home.mapPosition, destination, colonies), remote.mapPosition);
  assert.equal(empire.portalArrival({ x: 6, z: 0 }, destination, colonies), undefined);
});
