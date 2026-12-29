// Top-down silhouettes in a common 96-unit frame. North is forward, exhaust starts at y=68.
export const hullColors = {
  colonist: "#7af2ad",
  cargo: "#ffc44e",
  combat: "#479bff",
  radar: "#53f1ec",
  raider: "#ff464d",
};
export type Hull = keyof typeof hullColors;

const hulls: Record<Hull, string> = {
  colonist: `
    <path fill="url(#metal)" d="M13 45 30 28 48 8 66 28 83 45 78 66 59 62 57 72H39L37 62 18 66Z"/>
    <rect x="13" y="28" width="19" height="39" rx="9" fill="url(#paint)"/>
    <rect x="64" y="28" width="19" height="39" rx="9" fill="url(#paint)"/>
    <path d="M14 51H31M65 51H82M34 57H62"/>
    <path fill="url(#glass)" d="M33 36Q48 2 63 36L58 48H38Z"/>
    <path stroke="white" d="M39 32 45 26"/> `,
  cargo: `
    <path fill="url(#metal)" d="M33 13H63L71 27V60L60 72H36L25 60V27Z"/>
    <path fill="url(#glass)" d="M35 19H61L65 29H31Z"/>
    <path fill="url(#paint)" d="M12 30H40V65H12ZM56 30H84V65H56Z"/>
    <path d="M12 47H40M56 47H84M48 36V63"/>
    <path stroke="#fff1b1" d="M18 37H32M18 54H32M62 37H76M62 54H76"/> `,
  combat: `
    <path fill="url(#paint)" d="M48 5 60 34 85 58 86 75 60 63 58 72H38L36 63 10 75 11 58 36 34Z"/>
    <path fill="url(#metal)" stroke-width="2" d="M48 7 57 40 62 58 48 53 34 58 39 40Z"/>
    <path fill="url(#glass)" stroke-width="2" d="M48 24 55 43 48 48 41 43Z"/>
    <path stroke="#b5eaff" d="M17 60 31 47M79 60 65 47"/>
    <path stroke="#8cfdff" d="M41 65H55"/> `,
  radar: `
    <path fill="url(#metal)" d="M6 39H90V51H6ZM37 30H59V68H37Z"/>
    <path fill="url(#paint)" d="M5 30H24V63H5ZM72 30H91V63H72Z"/>
    <path d="M5 46H24M72 46H91"/>
    <path fill="url(#glass)" d="M24 21Q48 39 72 21Q48 75 24 21Z"/>
    <path stroke="#ccffff" d="M48 11V34M41 13H55M42 56H54"/> `,
  raider: `
    <path fill="url(#paint)" d="M8 15 30 39 41 32 48 16 55 32 66 39 88 15 81 57 63 78 56 67H40L33 78 15 57Z"/>
    <path fill="#b1153c" stroke-width="2" d="M48 22 63 50 48 65 33 50Z"/>
    <path fill="#ffe684" d="M30 40 48 47 66 40 48 57Z"/>
    <path stroke="#ffbb90" d="M17 35 22 53 31 63M79 35 74 53 65 63"/> `,
};

function svg(body: string): string {
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 96 96">${body}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(source);
}

function gradient(id: string, start: string, end: string) {
  return `<linearGradient id="${id}" x2="30%" y2="100%"><stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/></linearGradient>`;
}

const sprites = new Map<Hull, { hull: string; exhaust: string }>();
const shadow: Record<Hull, string> = {
  colonist: "#058359", cargo: "#e77710", combat: "#1344e0", radar: "#058388", raider: "#bc093b",
};
export function shipSprites(role: Hull) {
  const cached = sprites.get(role);
  if (cached) return cached;
  const hot = role === "raider";
  const hull = svg(`<defs>
    ${gradient("metal", "#ffffff", "#91b0d1")}
    ${gradient("paint", hullColors[role], shadow[role])}
    ${gradient("glass", "#8fffff", "#005599")}
    </defs><g stroke="#08162a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${hulls[role]}</g>`);
  const exhaust = svg(`<defs>${gradient("jet", "#ffffff", hot ? "#ff6200" : "#1adaff")}</defs>
    <path fill="${hot ? "#ff451a" : "#008fff"}" opacity=".65" d="M32 65H64L48 96Z"/>
    <path fill="url(#jet)" d="M37 66H59L48 91Z"/>`);
  const art = { hull, exhaust };
  sprites.set(role, art);
  return art;
}

/** Screen y increases with map z. Keep the last heading when parked. */
export function shipHeading(x: number, z: number, target: { x: number; z: number } | null) {
  if (!target || (target.x === x && target.z === z)) return null;
  return Math.atan2(target.x - x, z - target.z);
}
