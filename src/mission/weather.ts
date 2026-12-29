import type { BiomeId } from "../strategic/biomes";

// Periods in seconds. Short gusts ride on a slower weather front.
const fronts = {
  volcanic: { period: 26, gust: 5, shade: 0.16, haze: 0.44 },
  oceanic: { period: 35, gust: 8, shade: 0.32, haze: 0.36 },
  glacial: { period: 42, gust: 7, shade: 0.19, haze: 0.56 },
  desert: { period: 31, gust: 4, shade: 0.24, haze: 0.38 },
};

export function createWeather(biome: BiomeId, baseFog: number) {
  const front = fronts[biome];
  let elapsed = 0;
  const state = { intensity: 0, fog: baseFog, sunlight: 1, wind: 1 };
  return (dt: number) => {
    if (Number.isFinite(dt) && dt > 0) elapsed += dt;
    const phase = elapsed * 2 * Math.PI;
    const swell = (1 - Math.cos(phase / front.period)) / 2;
    const gust = Math.sin(phase / front.gust) * Math.cos(phase / 13);
    const intensity = 0.18 + swell * (0.7 + 0.12 * gust);
    state.intensity = intensity;
    state.fog = baseFog * (0.8 + front.haze * intensity);
    state.sunlight = 1 - front.shade * intensity;
    state.wind = 0.45 + intensity * 0.75;
    return state;
  };
}
