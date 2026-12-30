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
  const outline = stroke(polygon(39, 5, -Math.PI / 2), 0.75 + look.tier * 0.18);
  const notches = Array.from(
    { length: look.notches },
    (_, i) => `<rect x="${i * 9 - (look.notches * 9 - 3) / 2}" y="38" width="6" height="3" rx="1" fill="${color}"/>`
  ).join("");
  const crown = capital ? `<path d="M-8,-38l-2,-8l6,4l4,-5l4,5l6,-4l-2,8z" fill="#ffd98a" stroke="#05050f" stroke-width="1.5"/>` : "";
  const half = FRAME_SIZE / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_SIZE * 2}" height="${FRAME_SIZE * 2}" ` +
    `viewBox="${-half} ${-half} ${FRAME_SIZE} ${FRAME_SIZE}">${outline}${notches}${crown}</svg>`
  );
}

// Source contours in the 1536 × 1024 concept sheet. The anchors are in
// planet diameters, so these districts follow the map's continuous zoom.
export const districts: [string, number, number, string][] = [
  ["generator",704,235,"M666 191L720 171L733 195L723 232L672 246L671 230L677 229Z"],
  ["satellite",836,233,"M808 171L815 162L840 176L852 172L860 165L857 188L883 201L877 211L846 196L836 221L864 235L859 246L809 232L818 218L826 216L841 184Z"],
  ["habitat",769,228,"M721 229L725 207L729 211L738 178L744 198L752 152L758 166L768 107L778 165L785 151L791 192L799 174L805 205L816 219L813 232Z"],
  ["extractor",939,365,"M905 365L911 311L921 316L937 321L969 301L966 320L951 340L962 364L939 376Z"],
  ["factory",969,420,"M926 410L932 381L964 373L969 343L975 343L977 378L983 342L995 322L1004 328L991 347L996 391L1001 404L986 417Z"],
  ["warehouse",930,456,"M904 451L914 416L923 408L936 410L953 414L970 411L980 417L987 449L951 463L914 456Z"],
  ["powerplant",365,598,"M322 588L324 554L340 534L365 519L395 533L411 573L402 591L377 604L340 600Z"],
  ["farm",612,451,"M536 421L540 372L560 361L564 334L580 322L598 330L613 313L618 388L629 445L611 459L555 453L551 431Z"],
  ["flak",694,595,"M646 549L648 543L690 547L717 553L730 579L737 591L689 605L667 596L670 581L686 569L658 560L658 554Z"],
  ["missileBattery",853,599,"M806 591L845 535L847 550L861 532L859 552L874 536L864 577L875 586L872 600L840 615L809 607Z"],
  ["shield",768,581,"M724 576L735 548L747 534L771 527L794 535L810 562L818 566L812 582L740 585Z"],
  ["minefield",766,638,"M732 626L737 598L746 603L751 583L759 593L769 574L780 598L792 583L811 625L770 645Z"],
];

export const districtScale = (level: number) => level <= 0 ? 0 : 0.48 + Math.min(level, 10) * 0.052;
export const atlasIds = ["generator", "habitat", "satellite", "extractor", "factory", "warehouse",
  "farm", "powerplant", "missileBattery", "shield", "flak", "minefield"];
