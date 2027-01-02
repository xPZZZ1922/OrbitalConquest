// Pure flight deck cycle. All timers advance in simulated seconds, never wall time.
export const FUEL = 24;
export const LAUNCH = 1.8;
export const RECALL = 2.5;
export type Phase = "docked" | "launch" | "escort" | "recall";

export class FlightDeck {
  phase: Phase = "docked";
  fuel = FUEL;
  distance = 0;

  toggle() {
    if (this.phase === "escort" || this.phase === "launch") this.phase = "recall";
    else if (this.phase === "docked" && this.fuel >= 6) this.phase = "launch";
  }

  step(dt: number) {
    switch(this.phase) {
      case "docked":
        this.fuel = Math.min(FUEL, this.fuel + dt * 2);
        break;
      case "launch":
        this.distance = Math.min(1, this.distance + dt / LAUNCH);
        if (this.distance === 1) this.phase = "escort";
        break;
      case "escort":
        this.fuel = Math.max(0, this.fuel - dt);
        if (this.fuel === 0) this.phase = "recall";
        break;
      case "recall":
        this.distance = Math.max(0, this.distance - dt / RECALL);
        if (this.distance === 0) this.phase = "docked";
        break;
    }
  }
}

export function damageStage(ratio: number) {
  return ratio <= 0.25 ? 3 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 1 : 0;
}
