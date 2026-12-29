// The badge around an owned planet: its colour tells how well it is defended, its shape and notches
// how developed it is, and the capital wears a crown. Pure, so `node --test` can load it.
import { DEFENCE_IDS, GROUND_DEFENCE_IDS } from "./baseCards.ts";
import { buildingLevel } from "./rules.ts";
import type { PlanetBuilding } from "./types";

export const DEFENCE_RANKS = [
  { from: 0, name: "gris", color: "#7d8aa8" },
  { from: 1, name: "vert", color: "#7fd88a" },
  { from: 2, name: "bleu", color: "#5aa8d8" },
  { from: 3, name: "violet", color: "#b48cf2" },
  { from: 4, name: "or", color: "#ffd98a" },
];
/** Building levels needed for the hexagon, then the double octagon. */
const TIERS = [0, 4, 9];
/** Building levels needed for each notch under the frame. */
const NOTCHES = [1, 3, 5, 8, 12];

/** Frame images are square, this wide, with the planet in the middle. */
export const FRAME_SIZE = 96;

/** Keep one snapshot per image. Upgrades and damage mutate the buildings in place. */
export function cachedPlanetSvg(
  target: { buildings: PlanetBuilding[] },
  draw: (buildings: PlanetBuilding[]) => string,
) {
  let previous: Pick<PlanetBuilding, "id" | "level" | "damaged">[] | undefined;
  let svg = "";
  return () => {
    const buildings = target.buildings;
    if (previous && previous.length === buildings.length) {
      let i = 0;
      for (; i < buildings.length; i++) {
        const a = buildings[i], b = previous[i];
        if (a.id !== b.id || a.level !== b.level || a.damaged !== b.damaged) break;
      }
      if (i === buildings.length) return svg;
    }
    svg = draw(buildings);
    previous = buildings.map(({ id, level, damaged }) => ({ id, level, damaged }));
    return svg;
  };
}

export interface FrameLook {
  rank: number;
  tier: number;
  notches: number;
}

/** A colour needs every defence at its level: the weakest one decides. Damaged buildings count for nothing. */
export function frameLook(buildings: PlanetBuilding[]): FrameLook {
  const defence = Math.min(...GROUND_DEFENCE_IDS.map((id) => buildingLevel(buildings, id)));
  let development = 0;
  for (const { id } of buildings) {
    if (!DEFENCE_IDS.includes(id)) development += buildingLevel(buildings, id);
  }
  return {
    rank: DEFENCE_RANKS.filter((r) => defence >= r.from).length - 1,
    tier: TIERS.filter((from) => development >= from).length - 1,
    notches: NOTCHES.filter((from) => development >= from).length,
  };
}

function polygon(radius: number, sides: number, turn: number): string {
  const points = Array.from({ length: sides }, (_, i) => {
    const angle = turn + (i * 2 * Math.PI) / sides;
    return `${(radius * Math.cos(angle)).toFixed(1)},${(radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

export function frameSvg(look: FrameLook, capital: boolean): string {
  const { color } = DEFENCE_RANKS[look.rank];
  const stroke = (d: string, width: number) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
  const outline = [
    `<circle r="29" fill="none" stroke="${color}" stroke-width="2.5"/>`,
    stroke(polygon(31, 6, -Math.PI / 2), 3),
    stroke(polygon(30, 8, Math.PI / 8), 3) + stroke(polygon(35, 8, Math.PI / 8), 1.2),
  ][look.tier];
  const notches = Array.from(
    { length: look.notches },
    (_, i) => `<rect x="${i * 9 - (look.notches * 9 - 3) / 2}" y="36" width="6" height="5" rx="1" fill="${color}"/>`
  ).join("");
  const crown = capital ? `<path d="M-11,-34l-3,-12l8,6l6,-8l6,8l8,-6l-3,12z" fill="#ffd98a" stroke="#05050f" stroke-width="1.5"/>` : "";
  const half = FRAME_SIZE / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_SIZE * 2}" height="${FRAME_SIZE * 2}" ` +
    `viewBox="${-half} ${-half} ${FRAME_SIZE} ${FRAME_SIZE}">${outline}${notches}${crown}</svg>`
  );
}

/** Where each infrastructure of the capital stands on the rim (degrees from the top) and what it looks like.
 * Shapes sit on the ground at y = 0 and are `h` tall. */
const LANDMARKS: Array<{ id: string; angle: number; color: string; shape: (h: number) => string }> = [
  { id: "habitat", angle: 55, color: "#a5f3fc", shape: (h) => `M-5,0a5,${h} 0 0 1 10,0z` },
  { id: "extractor", angle: 100, color: "#e2b45c", shape: (h) => `M-4,0L0,${-h}L4,0zM0,${-h}h5v2h-5z` },
  { id: "factory", angle: 140, color: "#cbd5e1", shape: (h) => `M-5,0v-4h4v${4 - h}h3v${h - 4}h3v4z` },
  { id: "warehouse", angle: 180, color: "#d99a6c", shape: (h) => `M-5,0v${-h * 0.7}h10v${h * 0.7}z` },
  { id: "powerplant", angle: 220, color: "#7dd3fc", shape: (h) => `M-5,0L-3,${-h}h6L5,0z` },
  { id: "generator", angle: 265, color: "#ffd56b", shape: (h) => `M-1,0v${-h}h2v${h}zM-3,${-h}h6v2h-6z` },
  { id: "farm", angle: 310, color: "#7fd88a", shape: (h) => `M-6,0q3,${-h} 6,0q3,${-h} 6,0z` },
];
const LIGHTS = [
  [-8, 2], [5, -4], [9, 7], [-11, -8], [2, 12], [12, -1], [-2, -12], [-14, 4],
  [4, 3], [8, -11], [-6, 13], [0, -3], [14, 9], [-11, 11], [2, -17], [-17, -3],
];
const PLANET_RADIUS = 22;

/** Drawn over the capital: it fills up as its infrastructures grow. Same canvas as the frame. */
export function capitalSurfaceSvg(buildings: PlanetBuilding[]): string {
  let lights = 0;
  const landmarks = LANDMARKS.map(({ id, angle, color, shape }) => {
    const building = buildings.find((b) => b.id === id);
    if (!building || building.level <= 0) return "";
    if (!building.damaged) lights += building.level;
    const height = Math.min(8, 4 + building.level);
    return (
      `<path transform="rotate(${angle}) translate(0,${2 - PLANET_RADIUS})" d="${shape(height)}" ` +
      `fill="${building.damaged ? "#e8706a" : color}" stroke="#05050f" stroke-width="0.8"/>`
    );
  }).join("");
  const dots = LIGHTS.slice(0, lights)
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#ffd56b"/>`)
    .join("");
  const half = FRAME_SIZE / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_SIZE * 2}" height="${FRAME_SIZE * 2}" ` +
    `viewBox="${-half} ${-half} ${FRAME_SIZE} ${FRAME_SIZE}">${dots}${landmarks}</svg>`
  );
}
