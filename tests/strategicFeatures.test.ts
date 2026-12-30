import { test } from "node:test";
import assert from "node:assert/strict";
import { sitesFor, surveySite, phenomena } from "../src/strategic/anomalies.ts";
import { raidOutcome } from "../src/strategic/rules.ts";

test("sites are reproducible from saved world positions and avoid celestial bodies", () => {
  const bodies = Array.from({ length: 50 }, (_, i) => ({ x: (i + 1) * 6, z: 0 }));
  const sites = sitesFor(bodies);
  assert.deepEqual(sites, sitesFor(structuredClone(bodies)));
  assert.equal(new Set(sites.map(site => site.name)).size, phenomena.length);
  assert.ok(!sitesFor([...bodies, sites[0].pos]).some(site => site.id === sites[0].id));
});

test("an anomaly can be located at sensor range but requires close approach for salvage", () => {
  const site = { x: 20, z: 0 };
  const sensor = (x: number) => ({ pos: { x, z: 0 }, range: 7 });
  assert.equal(surveySite(site, []), "unknown");
  assert.equal(surveySite(site, [sensor(12)]), "unknown");
  assert.equal(surveySite(site, [sensor(13)]), "seen");
  assert.equal(surveySite(site, [sensor(13), sensor(18)]), "collected");
});

test("station defense stacks with existing defenses independently of the commander's bonus", () => {
  const raid = { raiderPower: 20, minefield: 0, flak: 0, shield: 0, defenders: 0, shipPowerFactor: 1.25 };
  assert.equal(raidOutcome(raid).damage, 20);
  assert.equal(raidOutcome({ ...raid, stationPower: 16 }).damage, 4);
  assert.equal(raidOutcome({ ...raid, stationPower: 16, defenders: 1 }).repelled, true);
});
