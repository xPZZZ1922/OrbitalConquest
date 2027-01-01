/** Four ternary choices, encoded as a compact optional save field. */
export type Outfit = [number, number, number, number];
export const encodeOutfit = ([h, w, m, g]: Outfit) =>
  1 + h + 3 * w + 9 * m + 27 * g;
export function readOutfit(code?: number): Outfit {
  const n =
    code && Number.isInteger(code) && code >= 1 && code <= 81 ? code - 1 : 0;
  return [
    n % 3,
    Math.floor(n / 3) % 3,
    Math.floor(n / 9) % 3,
    Math.floor(n / 27),
  ];
}
export function crewGrade(xp = 0) {
  return Number(xp >= 2) + Number(xp >= 5) + Number(xp >= 10);
}
export function shipStats(u: { outfit?: number; veterancy?: number }) {
  const [h, w, m, g] = readOutfit(u.outfit),
    grade = crewGrade(u.veterancy);
  return {
    speed:
      1 +
      [0, 0.12, -0.1][h] +
      [0, 0.09, -0.06][w] +
      [0, 0.15, -0.05][m] +
      (grade >= 1 ? 0.06 : 0),
    damage: 1 + [0, 0.09, 0.15][g] + (grade >= 2 ? 0.08 : 0),
    received:
      1 +
      [0, 0.08, -0.15][h] +
      [0, 0.04, -0.07][w] +
      [0, 0.06, -0.06][m] +
      (grade >= 3 ? -0.08 : 0),
  };
}
export const prototypes = [
  { range: 25, cost: 60, power: 36, targets: 1 },
  { range: 90, cost: 100, power: 25, targets: 2 },
  { range: 35, cost: 90, power: 0, targets: 6 },
  { range: 50, cost: 160, power: 65, targets: 1 },
];
export function prototypeTargets<
  T extends {
    mapPosition: { x: number; z: number };
    image: { isVisible: boolean };
  },
>(p: { x: number; z: number }, targets: T[], i: number) {
  const spec = prototypes[i],
    range = (u: T) => Math.hypot(u.mapPosition.x - p.x, u.mapPosition.z - p.z);
  return targets
    .filter((u) => u.image.isVisible && range(u) <= spec.range)
    .sort((a, b) => range(a) - range(b))
    .slice(0, spec.targets);
}
export function customHull(code: number) {
  const [h, w, m, g] = readOutfit(code);
  const wing = [
    "M36 30L12 57V65L40 58",
    "M39 28L6 41 4 66 38 51",
    "M36 20L13 23 8 54 17 69 39 58",
  ][w];
  const body = [
    "M48 6L65 41 59 70H37L31 41Z",
    "M48 2L58 45 54 68H42L38 45Z",
    "M48 6L68 26 70 58 59 72H37L26 58 28 26Z",
  ][h];
  const gun = ["M22 48V26", "M19 50V22M25 50V22", "M19 48V18H25V48Z"][g];
  const jet = [
    "M35 58H44V72H35Z",
    "M30 56H43V77H30Z",
    "M32 55H44V70H32ZM19 57H27V69H19Z",
  ][m];
  const side =
    '<path fill="#477695" d="' +
    wing +
    '"/><path stroke="#8bf2ff" fill="#1d5373" d="' +
    gun +
    '"/><path fill="#78e3fb" d="' +
    jet +
    '"/>';
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><g stroke="#091827" stroke-width="2.6" stroke-linejoin="round">' +
        side +
        '<g transform="translate(96 0) scale(-1 1)">' +
        side +
        '</g><path fill="#d0e6ed" d="' +
        body +
        '"/><path fill="#159cb4" d="M48 17L55 40 48 48 41 40Z"/><path fill="#39577b" d="M40 53H56V63H40Z"/><path stroke="#ffa54a" d="M44 57H52"/></g></svg>',
    )
  );
}
