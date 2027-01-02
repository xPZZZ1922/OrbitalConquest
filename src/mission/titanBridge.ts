/** Ordered as engines, weapons, shields, radar. Each subsystem accepts 0–4 units. */
export type TitanPower = [number, number, number, number];
export type TitanContact = { x: number; z: number; hostile: boolean; firing?: boolean };
export type TitanWorld = {id:string; name:string; x:number; z:number; owner:"player"|"enemy"|"neutral"};
export type TitanOrder = "fleet"|"colony"|"attack";
export interface TitanBridge {
  worlds?(): TitanWorld[];
  command?(order:TitanOrder, worldId:string): void;
  snapshot(): {
    commander: string;
    colonies: string[];
    history: string[];
    alert: boolean;
    contacts: TitanContact[];
  };
  power(): TitanPower;
  setPower(value: TitanPower): void;
}

export function allocated(value: TitanPower) {
  return value.reduce((sum, amount) => sum + amount, 0);
}

export function validPower(value: unknown): value is TitanPower {
  return Array.isArray(value) && value.length === 4 &&
    value.every(n => Number.isInteger(n) && n >= 0 && n <= 4) &&
    allocated(value as TitanPower) === 8;
}

/** Bulkheads open on approach. No door may lock a player or crewmate in a room. */
export function closeDoor(alarm: boolean, z: number, people: readonly {x:number; z:number}[]) {
  return alarm && people.every(p => Math.abs(p.z - z) > 3 || Math.abs(p.x) > 3);
}

/** Stable bearings on the forward observation screen, including co-located ships. */
export function projectContact(contact: TitanContact, index: number) {
  const distance = Math.hypot(contact.x, contact.z);
  const stretch = 31 / Math.max(6, distance);
  const offset = index * 2.39996;
  return {
    x: contact.x * stretch + Math.cos(offset) * 7,
    y: 4 - contact.z * stretch * .4 + Math.sin(offset) * 4.5,
    z: 65 + Math.min(26, distance) + index * .7,
  };
}
