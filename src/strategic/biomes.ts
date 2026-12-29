import type { PlanetStorage } from "./types";

export type BiomeId = "volcanic" | "oceanic" | "glacial" | "desert";

export interface Biome {
  readonly id: BiomeId;
  readonly name: string;
  readonly rareResource: string;
  readonly bonus: keyof PlanetStorage;
  readonly penalty: keyof PlanetStorage;
}

// Order determines the biome of existing worlds. Keep it stable across releases.
export const BIOMES: readonly Biome[] = [
  { id: "volcanic", name: "Volcanique", rareResource: "Obsidienne", bonus: "minerals", penalty: "energy" },
  { id: "oceanic", name: "Océanique", rareResource: "Perle abyssale", bonus: "energy", penalty: "alloys" },
  { id: "glacial", name: "Glaciaire", rareResource: "Cryocristal", bonus: "alloys", penalty: "tools" },
  { id: "desert", name: "Désertique", rareResource: "Verre solaire", bonus: "tools", penalty: "minerals" },
];

/** Coordinates survive renames, colonization and loading saves from before biomes existed. */
export function biomeAt(x: number, z: number): Biome {
  const cellX = Math.round(x * 100);
  const cellZ = Math.round(z * 100);
  const mixed = (Math.imul(cellX, 73856093) ^ Math.imul(cellZ, 19349663)) >>> 0;
  return BIOMES[((mixed ^ (mixed >>> 16)) >>> 0) % BIOMES.length];
}

/** Keep fractional production until deposit so low yields also receive the full modifier. */
export function applyBiomeProduction(rates: PlanetStorage, biome: Biome): PlanetStorage {
  const output = { ...rates };
  output[biome.bonus] *= 1.25;
  output[biome.penalty] *= 0.75;
  return output;
}
