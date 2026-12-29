import test from "node:test";
import assert from "node:assert/strict";
import { createMissionLaunch } from "../src/strategic/missionLaunch.ts";
import { createDiplomacy, declareWar, lootFactor, signTruce } from "../src/strategic/diplomacy.ts";
import { tickIncursion } from "../src/strategic/incursions.ts";

const planet = { planetName: "Base", specialization: "balanced", eraIndex: 2 } as const;

test("a second launch cannot replace a mission while it loads or runs", async () => {
  let launches = 0;
  const missions = createMissionLaunch(createDiplomacy(), async () => {
    launches++;
    return true;
  }, () => {}, () => assert.fail());
  const first = missions.start({ ...planet, kind: "incursion" });
  await missions.start({ ...planet, kind: "assault" });
  await first;
  await missions.start({ ...planet, kind: "space" });
  assert.equal(launches, 1);
  assert.equal(missions.finish()?.context.kind, "incursion");
});

test("failed incursion launch resumes the timer without resolving the mission", async () => {
  let failures = 0;
  const missions = createMissionLaunch(createDiplomacy(), async () => false, () => assert.fail(), () => failures++);
  const incursion = { remainingMs: 100, nextInMs: 0 };
  const tick = () => missions.defending ? null : tickIncursion(incursion, 100, true);
  const launching = missions.start({ ...planet, kind: "incursion" });
  assert.equal(tick(), null);
  await launching;
  assert.equal(failures, 1);
  assert.equal(tick(), "expired");
  assert.equal(tick(), null);
  assert.equal(missions.finish(), null);
});

test("failed assault preserves the truce and a successful retry keeps the war bonus", async () => {
  const diplomacy = createDiplomacy();
  signTruce(diplomacy);
  const before = { ...diplomacy };
  let attempts = 0;
  const missions = createMissionLaunch(diplomacy, async () => ++attempts === 2, () => declareWar(diplomacy), () => {});
  await missions.start({ ...planet, kind: "assault" }, 3);
  assert.deepEqual(diplomacy, before);
  await missions.start({ ...planet, kind: "assault" }, 3);
  assert.equal(diplomacy.stance, "war");
  const mission = missions.finish();
  assert.equal(mission?.baseIndex, 3);
  assert.equal(mission?.context.lootFactor, lootFactor(diplomacy));
  assert.equal(missions.finish(), null);
});

test("a loot bonus already on the request multiplies the war bonus instead of replacing it", async () => {
  const diplomacy = createDiplomacy();
  declareWar(diplomacy);
  const launcher = createMissionLaunch(diplomacy, async () => true, () => {}, () => {});
  const context = { planetName: "Essai", specialization: "balanced", eraIndex: 1, kind: "assault", lootFactor: 1.25 } as const;
  await launcher.start({ ...context }, 0);
  assert.equal(launcher.finish()?.context.lootFactor, lootFactor(diplomacy) * 1.25);
});
