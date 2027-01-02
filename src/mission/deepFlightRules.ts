export const HOLD = 120;
export type Ore = "minerals" | "energy";
export type Site = Ore | "repair" | "salvage";

export class Sortie {
  cargo = { minerals: 0, energy: 0 };
  salvaged = 0;
  repaired = 0;

  get load() {
    return this.cargo.minerals + this.cargo.energy;
  }

  jettison(ore: Ore) {
    this.cargo[ore] = Math.max(0, this.cargo[ore] - 10);
  }

  /** Only completed work pays out. A full hold leaves ore at the site. */
  collect(kind: Site) {
    if (kind === "repair") this.repaired = .25;
    else if (kind === "salvage") this.salvaged++;
    else {
      if (this.load >= HOLD) return false;
      this.cargo[kind] += Math.min(10, HOLD - this.load);
    }
    return true;
  }

  result(landed = false) {
    return {
      success: landed || this.repaired > 0 || this.salvaged > 0 || this.load > 0,
      repaired: this.repaired,
      reward: { minerals: this.cargo.minerals, energy: this.cargo.energy + 10 * this.salvaged, tools: this.salvaged * 4 },
    };
  }
}

export const PAD_RADIUS = 5;
export const SAFE_SPEED = 3;
export const clamp = (n: number, max = 1) => Math.max(-max, Math.min(max, n));

/** Compressed orbital approach, transitioning to a gravity-driven final descent. */
export class Approach {
  altitude = 460;
  speed = 64;
  x = -14;
  z = -16;
  vx = 0;
  vz = 0;
  get miss() { return Math.hypot(this.x, this.z); }
  get landed() { return this.altitude === 0 && this.miss <= PAD_RADIUS && this.speed <= SAFE_SPEED; }

  step(dt: number, right: number, forward: number, brake: boolean) {
    const response = 1 - Math.exp(-dt * 4);
    this.vx += (right * 8 - this.vx) * response;
    this.vz += (forward * 8 - this.vz) * response;
    this.x = clamp(this.x + this.vx * dt, 24);
    this.z = clamp(this.z + this.vz * dt, 24);
    const terminal = Math.min(64, 10 + Math.max(0, this.altitude - 55) * .32);
    const thrust = brake ? -5.5 : 3;
    this.speed = Math.min(terminal, Math.max(2, this.speed + thrust * dt));
    this.altitude = Math.max(0, this.altitude - this.speed * dt);
  }
}
