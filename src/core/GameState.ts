export enum GamePhase { Strategic = "strategic", Mission = "mission" }

/** Raw materials now live per-planet (see StrategicScene's DevelopTarget.storage) — population
 * is the one thing that stays empire-wide, since it represents your total workforce. */
export interface EconomyState {
  population: number;
  populationCap: number;
}

export interface ResourceCost {
  minerals?: number;
  energy?: number;
  alloys?: number;
  tools?: number;
}

class GameStateStore {
  phase: GamePhase = GamePhase.Strategic;
  economy: EconomyState = { population: 0, populationCap: 5 };
  private listeners = new Set<() => void>();

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  private notify() { this.listeners.forEach((cb) => cb()); }

  addPopulation(n: number) { this.economy.population += n; this.notify(); }
  increasePopulationCap(n: number) { this.economy.populationCap += n; this.notify(); }
  /** For restoring a save — direct overwrite rather than a relative add. */
  setPopulation(population: number, populationCap: number) {
    this.economy.population = population;
    this.economy.populationCap = populationCap;
    this.notify();
  }
}

export const gameState = new GameStateStore();
