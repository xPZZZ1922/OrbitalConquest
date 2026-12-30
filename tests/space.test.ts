import { test } from "node:test";
import assert from "node:assert/strict";
import { bounceOff, CLEAR_RADIUS, createField, heading, segmentHits, turnTowards } from "../src/mission/spaceRules.ts";
import { planMission } from "../src/mission/missions.ts";

test("no asteroid crowds the starting point", () => {
  for (const rock of createField(200)) assert.ok(Math.hypot(rock.x, rock.y, rock.z) >= CLEAR_RADIUS + rock.radius);
});

test("a rock stops shots and pushes ships out", () => {
  const rock = { x: 0, y: 0, z: 10, radius: 3 };
  assert.ok(segmentHits({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 20 }, rock, rock.radius));
  assert.ok(!segmentHits({ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }, rock, rock.radius));
  const out = bounceOff({ x: 0, y: 0, z: 8 }, 1, [rock]);
  assert.ok(out.hit);
  assert.equal(Math.round(out.z), 6);
});

test("steering follows the nose and takes the short way round", () => {
  assert.ok(heading(0, 0).z === 1 && heading(0, 0.5).y < 0);
  assert.ok(turnTowards(3, -3, 0.1) > 3);
});

test("the space sortie has a reward that grows with the era", () => {
  const context = { planetName: "Base", specialization: "balanced" as const, eraIndex: 4, kind: "space" as const };
  const plan = planMission(context);
  assert.ok(plan.reward.minerals > planMission({ ...context, eraIndex: 0 }).reward.minerals);
  assert.equal(plan.boss, null);
});

test("each goal keeps its own ground clear of rocks", async () => {
  const { clearFor, CARGO_START, MOTHERSHIP_AT, ORE_SPOTS } = await import("../src/mission/spaceRules.ts");
  const blocking = [CARGO_START, MOTHERSHIP_AT, ...ORE_SPOTS].map((at) => ({ ...at, radius: 3 }));
  assert.equal(clearFor("fighters", blocking).length, blocking.length);
  assert.ok(!clearFor("escort", blocking).includes(blocking[0]));
  assert.ok(!clearFor("mothership", blocking).includes(blocking[1]));
  assert.deepEqual(clearFor("mining", blocking.slice(2)), []);
});

test("waves share out every enemy and every shooter", async () => {
  const { waveSizes, isRanged, guardPost } = await import("../src/mission/missions.ts");
  assert.deepEqual(waveSizes(10, 3), [4, 3, 3]);
  assert.deepEqual(waveSizes(8, 1), [8]);
  const shooters = Array.from({ length: 12 }, (_, i) => isRanged(i, 3, 12));
  assert.equal(shooters.filter(Boolean).length, 3);
  assert.ok(shooters.slice(0, 4).includes(true) && shooters.slice(8).includes(true));
  const [x, z] = guardPost([0, 9], 0);
  assert.ok(Math.abs(Math.hypot(x, z - 9) - 3.5) < 1e-9);
  const [nextX, nextZ] = guardPost([0, 9], 0, 2);
  assert.ok(Math.hypot(nextX - x, nextZ - z) > 2);
  assert.ok(Math.abs(Math.hypot(nextX, nextZ - 9) - 3.5) < 1e-9);
});

test("later waves bring the special enemies, and a shield only covers the front", async () => {
  const { roster, shielded, waveSizes } = await import("../src/mission/missions.ts");
  const kinds = roster(waveSizes(12, 3), 3);
  assert.equal(kinds.length, 12);
  assert.ok(kinds.slice(0, 4).every((kind) => kind === "melee" || kind === "ranged"));
  assert.ok(kinds.slice(4, 8).includes("shield") && kinds.slice(4, 8).includes("bomber"));
  assert.ok(kinds.slice(8).includes("sniper") && !kinds.slice(0, 8).includes("sniper"));
  assert.deepEqual(roster([8], 3).filter((kind) => kind === "shield").length, 1);
  assert.ok(shielded(0, { x: 0, z: 0 }, { x: 0, z: 5 }));
  assert.ok(!shielded(0, { x: 0, z: 0 }, { x: 5, z: 0 }));
  assert.ok(!shielded(0, { x: 0, z: 0 }, { x: 0, z: -5 }));
});

test("stars reward health and speed, and the loot follows", async () => {
  const { missionStars, withStarBonus, spaceRoster } = await import("../src/mission/missions.ts");
  assert.equal(missionStars(false, 1, 1, 60), 0);
  assert.equal(missionStars(true, 0.2, 90, 60), 1);
  assert.equal(missionStars(true, 0.9, 30, 60), 3);
  assert.deepEqual(withStarBonus({ minerals: 100, energy: 50, tools: 10 }, 3), { minerals: 120, energy: 60, tools: 12 });
  const raiders = spaceRoster([3, 3, 3]);
  assert.ok(raiders.slice(0, 3).every((kind) => kind === "fighter"));
  assert.ok(raiders.slice(3, 6).includes("bomber") && raiders.slice(3, 6).includes("interceptor"));
});

test("a weapon stays locked until its level, and the shotgun only reaches ahead", async () => {
  const { PRIMARIES, usable, inSpread } = await import("../src/mission/weapons.ts");
  assert.equal(usable("marksman", PRIMARIES, 1, "rifle"), "rifle");
  assert.equal(usable("marksman", PRIMARIES, 3, "rifle"), "marksman");
  assert.ok(inSpread({ x: 0, z: 0 }, 0, { x: 1, z: 6 }));
  assert.ok(!inSpread({ x: 0, z: 0 }, 0, { x: 0, z: -6 }));
  assert.ok(!inSpread({ x: 0, z: 0 }, 0, { x: 0, z: 20 }));
});

test("later waves bring the special foes, a swarm every second wave and a dreadnought at the end", async () => {
  const { spaceWaves, SWARM_SIZE, waveSizes } = await import("../src/mission/missions.ts");
  const waves = spaceWaves(waveSizes(10, 3));
  assert.ok(waves[0].every((kind) => kind === "fighter"));
  assert.ok(waves[1].includes("sniper") && waves[1].includes("bomber") && !waves[1].includes("drone"));
  assert.equal(waves[2].filter((kind) => kind === "drone").length, SWARM_SIZE);
  assert.equal(waves[2][0], "dreadnought");
  assert.ok(waves[2].includes("corvette"));
  // Short sorties keep a plain lineup and never get a dreadnought.
  assert.ok(!spaceWaves([2, 2]).flat().includes("dreadnought"));
  assert.deepEqual(spaceWaves([3]).flat(), ["fighter", "fighter", "fighter"]);
});

test("the new foes join the lineup after the first specials and never touch the early waves", async () => {
  const { spaceWaves, waveSizes } = await import("../src/mission/missions.ts");
  const waves = spaceWaves([3, 6, 6, 6, 6]);
  assert.ok(waves[0].every((kind) => kind === "fighter"));
  assert.ok(waves[1].includes("sniper") && waves[2].includes("corvette"));
  assert.ok(waves[3].includes("leech") && waves[3].includes("mirror"));
  assert.ok(waves[4].includes("carrier"));
});
