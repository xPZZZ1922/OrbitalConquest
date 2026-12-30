// Top-down silhouettes in a common 96-unit frame. North is forward, exhaust starts at y=68.
export const hullColors = {
  colonist: "#7af2ad",
  cargo: "#ffc44e",
  combat: "#479bff",
  radar: "#53f1ec",
  raider: "#ff464d",
  frigate: "#6a82ff",
  repair: "#f2fff6",
  drill: "#ff9a3c",
  saboteur: "#b266ff",
  scout: "#ffe84a",
  interceptor: "#ff8a4a",
  carrier: "#5a8fd8",
  titan: "#d9ae55",
  jammer: "#9aa6ff",
  diplomat: "#e8e8f0",
  minelayer: "#d0a040",
  builder: "#c0c860",
  troop: "#9fc84a",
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
  frigate: `
    <path fill="url(#paint)" d="M48 3 62 22 70 44 87 56 85 77 62 70 58 85H38L34 70 11 77 9 56 26 44 34 22Z"/>
    <path fill="url(#metal)" stroke-width="2" d="M48 10 57 34 60 62 48 71 36 62 39 34Z"/>
    <circle cx="48" cy="30" r="5" fill="url(#glass)" stroke-width="2"/>
    <path fill="#08162a" d="M20 58H30V66H20ZM66 58H76V66H66Z"/>
    <path stroke="#c8d4ff" d="M16 52 28 46M80 52 68 46M48 40V60"/> `,
  repair: `
    <path fill="url(#metal)" d="M30 16H66L80 34V64L66 80H30L16 64V34Z"/>
    <path fill="#19a85a" stroke-width="3" d="M41 26H55V41H70V55H55V70H41V55H26V41H41Z"/>
    <path fill="url(#paint)" stroke-width="2" d="M6 40H18V62H6ZM78 40H90V62H78Z"/>
    <path stroke="#7bff9d" d="M48 7V15M44 11H52"/> `,
  drill: `
    <path fill="url(#metal)" d="M28 36H68L75 62 62 79H34L21 62Z"/>
    <path fill="url(#paint)" d="M34 8 48 36 62 8 66 40H30Z"/>
    <path fill="#08162a" stroke-width="2" d="M44 8H52L48 28Z"/>
    <path fill="url(#paint)" d="M8 48 24 44 26 60 10 62ZM88 48 72 44 70 60 86 62Z"/>
    <path stroke="#ffe0b0" d="M40 56H56M40 66H56"/> `,
  saboteur: `
    <path fill="url(#paint)" d="M48 5 69 40 89 73 63 62 48 82 33 62 7 73 27 40Z"/>
    <path fill="#1a0f2e" stroke-width="2" d="M48 19 59 46 48 58 37 46Z"/>
    <path fill="url(#glass)" stroke-width="2" d="M48 27 53 42 48 47 43 42Z"/>
    <path stroke="#e6c4ff" d="M29 52 39 62M67 52 57 62M48 62V74"/> `,
  scout: `
    <path fill="url(#paint)" d="M48 4 58 30 90 62 64 60 58 78H38L32 60 6 62 38 30Z"/>
    <path fill="url(#metal)" stroke-width="2" d="M48 12 54 40 48 58 42 40Z"/>
    <path fill="url(#glass)" stroke-width="2" d="M48 20 52 36 48 42 44 36Z"/>
    <path stroke="#fff6b0" d="M12 62 36 54M84 62 60 54"/> `,
  troop: `
    <path fill="url(#metal)" d="M26 12H70L82 30V70L70 84H26L14 70V30Z"/>
    <path fill="url(#paint)" d="M18 34H78V66H18Z"/>
    <path d="M30 34V66M48 34V66M66 34V66"/>
    <path fill="url(#glass)" stroke-width="2" d="M34 14H62L66 26H30Z"/>
    <path fill="#08162a" d="M40 70H56V82H40Z"/> `,
  interceptor: `
    <path fill="url(#paint)" d="M48 3 55 30 64 44 92 70 64 66 58 80H38L32 66 4 70 32 44 41 30Z"/>
    <path fill="url(#metal)" stroke-width="2" d="M48 9 53 38 48 62 43 38Z"/>
    <path fill="url(#glass)" stroke-width="2" d="M48 17 51 31 48 36 45 31Z"/>
    <path stroke="#ffd2b0" d="M18 66 34 50M78 66 62 50M42 70H54"/> `,
  titan: `
    <path fill="url(#metal)" d="M48 3 64 26 84 38 91 67 67 61 60 75H36L29 61 5 67 12 38 32 26Z"/>
    <path fill="url(#paint)" d="M48 5 59 25 56 66H40L37 25Z"/>
    <g stroke-width="2.4">
    <path fill="#152842" d="M12 42 29 33V58L9 62ZM84 42 67 33V58L87 62Z"/>
    <path stroke="#ffe5a4" d="M16 46 24 42M15 51 24 47M80 46 72 42M81 51 72 47"/>
    <path fill="url(#metal)" d="M24 15H31V30H24ZM65 15H72V30H65Z"/>
    <path fill="url(#glass)" d="M41 30 48 22 55 30V42L48 47 41 42Z"/>
    <path stroke="#8bffff" d="M14 66H25M71 66H82M39 71H57"/>
    <circle fill="#a7eaff" cx="48" cy="55" r="5"/></g>`,
  carrier: `
    <path fill="url(#metal)" d="M30 6H66L78 22V80L66 90H30L18 80V22Z"/>
    <path fill="url(#paint)" d="M6 24H26V76H6ZM70 24H90V76H70Z"/>
    <path fill="#08162a" stroke-width="2" d="M34 28H62V64H34Z"/>
    <path d="M34 40H62M34 52H62M48 28V64"/>
    <path fill="url(#glass)" stroke-width="2" d="M38 10H58L61 20H35Z"/>
    <path stroke="#c8dcff" d="M10 34H22M10 66H22M74 34H86M74 66H86"/> `,
  jammer: `
    <path fill="url(#metal)" d="M32 30H64L72 52 62 76H34L24 52Z"/>
    <path fill="url(#paint)" d="M44 8H52L54 32H42Z"/>
    <circle cx="48" cy="48" r="9" fill="url(#glass)" stroke-width="2"/>
    <path fill="none" d="M26 30Q48 4 70 30M16 30Q48 -8 80 30"/>
    <path fill="url(#paint)" d="M8 50H24V68H8ZM72 50H88V68H72Z"/> `,
  diplomat: `
    <path fill="url(#metal)" d="M48 6 66 24 70 56 60 78H36L26 56 30 24Z"/>
    <path fill="url(#paint)" d="M48 14 60 28 62 52 48 62 34 52 36 28Z"/>
    <path fill="#ffffff" stroke-width="2" d="M48 26V52M38 34 48 28 58 34"/>
    <path fill="url(#glass)" stroke-width="2" d="M40 54H56L52 66H44Z"/>
    <path stroke="#ffffff" d="M16 50H26M70 50H80"/> `,
  minelayer: `
    <path fill="url(#metal)" d="M28 14H68L78 34V66L66 82H30L18 66V34Z"/>
    <path fill="url(#paint)" d="M24 36H72V62H24Z"/>
    <circle cx="36" cy="49" r="6" fill="#08162a"/><circle cx="48" cy="49" r="6" fill="#08162a"/><circle cx="60" cy="49" r="6" fill="#08162a"/>
    <path stroke="#ffe39a" d="M36 43V38M48 43V38M60 43V38M30 22H66"/> `,
  builder: `
    <path fill="url(#metal)" d="M20 40H76L84 66 70 82H26L12 66Z"/>
    <path fill="url(#paint)" d="M38 8H58L58 40H38Z"/>
    <path fill="none" d="M48 8 20 24M48 8 76 22"/>
    <path fill="url(#paint)" d="M30 46H66V66H30Z"/>
    <path fill="url(#glass)" stroke-width="2" d="M40 50H56V60H40Z"/>
    <path stroke="#fff6b0" d="M18 62H30M66 62H78"/> `,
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
  frigate: "#2a3fd0", repair: "#7fd8a0", drill: "#d15a08", saboteur: "#5a1fb0", scout: "#d1a008", troop: "#5a7a1a",
  interceptor: "#c24a08", carrier: "#2a509a", titan: "#90521e", jammer: "#4a56c8", diplomat: "#9a9aae", minelayer: "#9a6e10", builder: "#7a8a20",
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
