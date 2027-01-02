// Secret systems, prisoners, counter-espionage, AI memory and the federation.
// Pure rules: the scene and the council apply the consequences.

/** One site per recovered ancient archive, in that order. */
export const SECRET_SITES = [
  { name: "Sanctuaire d’Ilios", x: 118, z: 92, credits: 400 },
  { name: "Arsenal oublié", x: -152, z: -84, credits: 600 },
  { name: "Berceau des Anciens", x: 64, z: -171, credits: 900 },
];

export const MAX_PRISONERS = 6;
export const SPY_INTERVAL = 180;
export const GUARD_DURATION = 360;
export const FEDERATION_COST = 500;

const EMPIRES = 3;
const zeros = () => [0, 0, 0];

export function freshIntrigue() {
  return {
    claimed: [false, false, false],
    /** Captured commanders, as the index of their empire. */
    prisoners: [] as number[],
    guard: 0,
    spyClock: 0,
    betrayals: zeros(),
    aids: zeros(),
    federation: false,
    fleetGiven: false,
  };
}
export type Intrigue = ReturnType<typeof freshIntrigue>;

const count = (n: unknown, max: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;

export function readIntrigue(raw?: Partial<Intrigue>): Intrigue {
  const s = freshIntrigue();
  if (!raw || typeof raw !== "object") return s;
  s.claimed = s.claimed.map((_, i) => raw.claimed?.[i] === true);
  if (Array.isArray(raw.prisoners))
    s.prisoners = raw.prisoners.filter((i) => Number.isInteger(i) && i >= 0 && i < EMPIRES).slice(0, MAX_PRISONERS);
  s.guard = count(raw.guard, GUARD_DURATION);
  s.spyClock = count(raw.spyClock, SPY_INTERVAL);
  s.betrayals = s.betrayals.map((_, i) => count(raw.betrayals?.[i], 99));
  s.aids = s.aids.map((_, i) => count(raw.aids?.[i], 99));
  s.federation = raw.federation === true;
  s.fleetGiven = raw.fleetGiven === true;
  return s;
}

/** Marks and returns the revealed site a ship has just reached. */
export function claimSecret(s: Intrigue, archives: number, ships: readonly { x: number; z: number }[]) {
  const i = SECRET_SITES.findIndex((site, n) =>
    n < archives && !s.claimed[n] && ships.some((p) => Math.hypot(p.x - site.x, p.z - site.z) <= 5));
  if (i < 0) return;
  s.claimed[i] = true;
  return SECRET_SITES[i];
}

export function capture(s: Intrigue, empire: number) {
  if (s.prisoners.length >= MAX_PRISONERS) return false;
  s.prisoners.push(empire);
  return true;
}

/** Removes a prisoner and returns their empire. */
export function takePrisoner(s: Intrigue, n: number): number | undefined {
  return s.prisoners.splice(n, 1)[0];
}

export const ransomFor = (reserve: number) => Math.min(150, Math.max(0, Math.floor(reserve)));

export type SpyEvent = { empire: number; caught: boolean };

/** Enemy agents strike at a steady pace while someone is at war with the player. */
export function spyTick(s: Intrigue, dt: number, hostiles: readonly number[]): SpyEvent | undefined {
  if (dt <= 0 || !Number.isFinite(dt)) return;
  const guarded = s.guard > 0;
  s.guard = Math.max(0, s.guard - dt);
  if (!hostiles.length) return;
  s.spyClock += dt;
  if (s.spyClock < SPY_INTERVAL) return;
  s.spyClock = 0;
  const empire = hostiles[0];
  if (guarded) capture(s, empire);
  return { empire, caught: guarded };
}

/** Consortium (0) buys forgiveness, the Synod (1) never trusts a traitor easily,
 *  the Dominion (2) only raises its price. */
export function attitude(s: Intrigue, i: number) {
  const betrayals = s.betrayals[i], aids = s.aids[i];
  const grudge = Math.max(0, betrayals * 2 - aids * (i === 0 ? 2 : 1));
  const refuses = i === 1 && grudge > 0;
  const price = i === 2 ? 1.5 + betrayals * 0.5 : 1 + grudge * 0.25;
  const mood = grudge >= 2 ? "Rancunier" : betrayals ? "Méfiant" : aids >= 2 ? "Reconnaissant" : "Neutre";
  return { refuses, price, mood };
}

/** Empires bound to the player by the "Fédération" relation (4). */
export const members = (relations: readonly number[]) =>
  relations.flatMap((r, i) => (r === 4 ? [i] : []));

export const federationActive = (s: Intrigue, relations: readonly number[]) =>
  s.federation && members(relations).length >= 2;
