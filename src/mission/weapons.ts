// The commander's arsenal: pure numbers and aiming rules, so they can be tested.
export type PrimaryId = "rifle" | "shotgun" | "marksman";
export type SecondaryId = "plasma" | "grenade";

interface Weapon {
  name: string;
  /** Commander level that unlocks it. */
  level: number;
  hint: string;
  cooldownMs: number;
  damage: number;
}

export const PRIMARIES: Record<PrimaryId, Weapon> = {
  rifle: { name: "Fusil", level: 1, hint: "Polyvalent, tire à chaque clic.", cooldownMs: 0, damage: 15 },
  shotgun: { name: "Fusil à pompe", level: 2, hint: "Touche tout ce qui est devant, de près.", cooldownMs: 800, damage: 45 },
  marksman: { name: "Fusil de précision", level: 3, hint: "Lent et puissant, traverse les boucliers.", cooldownMs: 1100, damage: 75 },
};

export const SECONDARIES: Record<SecondaryId, Weapon> = {
  plasma: { name: "Canon à plasma", level: 1, hint: "Explosion à l'impact, ignore les boucliers.", cooldownMs: 1600, damage: 35 },
  grenade: { name: "Grenades", level: 2, hint: "Passent par-dessus les rochers, large explosion.", cooldownMs: 3500, damage: 55 },
};

export const SHOTGUN_RANGE = 11;
const SHOTGUN_SPREAD = (22 * Math.PI) / 180;
export const GRENADE_RANGE = 20;
export const GRENADE_RADIUS = 4.5;

/** What was last carried, if the commander may still carry it. */
export function usable<T extends string>(choice: string | null, from: Record<T, Weapon>, level: number, fallback: T): T {
  return choice !== null && Object.hasOwn(from, choice) && from[choice as T].level <= level ? (choice as T) : fallback;
}

/** Whether the shotgun's spread, fired along `yaw`, reaches the point. */
export function inSpread(player: { x: number; z: number }, yaw: number, at: { x: number; z: number }): boolean {
  const dx = at.x - player.x;
  const dz = at.z - player.z;
  const turn = Math.atan2(dx, dz) - yaw;
  return Math.hypot(dx, dz) <= SHOTGUN_RANGE && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= SHOTGUN_SPREAD;
}

/** A pellet cloud loses strength with distance. */
export const shotgunDamage = (distance: number) => (distance <= 5 ? PRIMARIES.shotgun.damage : Math.round(PRIMARIES.shotgun.damage * 0.55));

export const PLASMA_SPLASH_DAMAGE = 20;
export const PLASMA_SPLASH_RADIUS = 4;


export const stations = [5,10,15,30].map((distance,i)=>{
  const yaw=[.43,.13,-.13,-.43][i];
  return {distance,x:distance*Math.cos(yaw),z:distance*Math.sin(yaw)};
});

export function rangeHits(id: PrimaryId | SecondaryId, aim: number) {
  const target=stations[aim];
  const yaw=Math.atan2(target.x,target.z);
  return stations.map((at,i)=>{
    const separation=Math.hypot(at.x-target.x,at.z-target.z);
    if(id==="shotgun") return inSpread({x:0,z:0},yaw,at)?shotgunDamage(at.distance):0;
    if(id==="grenade") return target.distance<=GRENADE_RANGE && separation<=GRENADE_RADIUS?SECONDARIES.grenade.damage:0;
    if(id==="plasma") return i===aim?SECONDARIES.plasma.damage:separation<=PLASMA_SPLASH_RADIUS?PLASMA_SPLASH_DAMAGE:0;
    return i===aim?PRIMARIES[id].damage:0;
  });
}
