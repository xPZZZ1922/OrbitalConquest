import test from "node:test";
import assert from "node:assert/strict";
import { createWeather } from "../src/mission/weather.ts";
import { BIOMES } from "../src/strategic/biomes.ts";

test("weather fronts build and disperse without blocking visibility", () => {
  for (const { id } of BIOMES) {
    const weather = createWeather(id, 0.025);
    let peak = 0, cleared = false;
    for (let i = 0; i < 3600; i++) {
      const state = weather(1 / 60);
      assert.ok(state.intensity >= 0 && state.intensity <= 1);
      assert.ok(state.fog >= 0.02 && state.fog <= 0.034);
      assert.ok(state.sunlight > 0.65 && state.sunlight <= 1);
      peak = Math.max(peak, state.intensity);
      if (peak > 0.75 && state.intensity < 0.2) cleared = true;
    }
    assert.ok(cleared, id);
  }
});

test("pausing freezes the weather and frame rate does not change its pace", () => {
  const a = createWeather("oceanic", 0.021);
  const b = createWeather("oceanic", 0.021);
  const before = { ...a(8) };
  for (let i = 0; i < 480; i++) b(1 / 60);
  assert.deepEqual(a(0), before);
  assert.ok(Math.abs(b(0).intensity - before.intensity) < 1e-10);
});
