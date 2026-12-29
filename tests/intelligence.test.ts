import test from "node:test";
import assert from "node:assert/strict";
import { alertTier, probeSeconds, intelRemaining, intercept } from "../src/strategic/intelligence.ts";

test("repeated scans raise vigilance, stealth compensates and alert decays in game time", () => {
  const base = { alive: true };
  for (const seconds of [60, 45, 30, 15, 15]) {
    assert.equal(probeSeconds(base, 0, 0), seconds);
    intercept(base, 0, "probe");
  }
  assert.equal(alertTier(base, 0), 3);
  assert.equal(probeSeconds(base, 0, 1), 30);
  assert.equal(probeSeconds(base, 0, 3), 60);
  assert.equal(alertTier(base, 120000), 2);
  assert.equal(alertTier(base, 360000), 0);
  assert.equal(intelRemaining(base, 0), 60000);
});

test("infiltration raises vigilance but a subsequent scan cannot truncate the stolen feed", () => {
  const base = { alive: true };
  intercept(base, 0, "infiltration");
  assert.equal(alertTier(base, 1000), 1);
  intercept(base, 1000, "probe");
  assert.equal(intelRemaining(base, 1000), 179000);
});

test("probe coverage expires after one minute of simulated play", () => {
  const base = { alive: true };
  assert.equal(intelRemaining(base, 5000), 0);
  assert.ok(intercept(base, 5000, "probe"));
  assert.equal(intelRemaining(base, 64000), 1000);
  assert.equal(intelRemaining(base, 65000), 0);
});

test("a late probe cannot shorten infiltration or monitor a destroyed base", () => {
  const base = { alive: true };
  intercept(base, 1000, "infiltration");
  intercept(base, 2000, "probe");
  assert.equal(intelRemaining(base, 2000), 179000);
  base.alive = false;
  assert.equal(intercept(base, 3000, "probe"), false);
  assert.equal(intelRemaining(base, 3000), 0);
});
