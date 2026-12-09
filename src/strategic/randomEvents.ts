import { RANDOM_EVENT_MAX_MS, RANDOM_EVENT_MIN_MS, RESOURCE_LABELS } from "./config";
import { depositTo } from "./rules";
import type { DevelopTarget, PlanetStorage } from "./types";

interface RandomEventsContext {
  home: () => DevelopTarget;
  canRun: () => boolean;
  notify: (message: string) => void;
  afterwards: () => void;
}

const between = (min: number, spread: number) => min + Math.floor(Math.random() * spread);

const EVENTS: Array<(home: DevelopTarget) => string> = [
  (home) => {
    const amount = between(80, 120);
    depositTo(home.storage, "minerals", amount, home.capacity);
    return `Filon découvert : la base gagne ${amount} minerais.`;
  },
  (home) => {
    const amount = between(60, 90);
    depositTo(home.storage, "energy", amount, home.capacity);
    return `Sursaut solaire : la base gagne ${amount} énergie.`;
  },
  (home) => {
    const tools = between(10, 20);
    depositTo(home.storage, "tools", tools, home.capacity);
    return `Une caravane marchande laisse ${tools} outils à la base.`;
  },
  (home) => {
    const resources: Array<keyof PlanetStorage> = ["minerals", "energy", "tools"];
    const resource = resources[Math.floor(Math.random() * resources.length)];
    const loss = Math.min(home.storage[resource], between(20, 30));
    home.storage[resource] -= loss;
    return `Pluie de micrométéorites : ${loss} ${RESOURCE_LABELS[resource]} perdus.`;
  },
  (home) => {
    if (home.population >= home.populationCap) {
      depositTo(home.storage, "minerals", 50, home.capacity);
      return "Des réfugiés, faute de place, laissent des vivres (+50 minerais).";
    }
    const gained = Math.min(home.populationCap - home.population, between(1, 2));
    home.population += gained;
    return `Des réfugiés arrivent à la base : +${gained} citoyen(s).`;
  },
];

/** Now and then, something happens to the home base. */
export function startRandomEvents(context: RandomEventsContext) {
  const schedule = () => {
    const delay = RANDOM_EVENT_MIN_MS + Math.random() * (RANDOM_EVENT_MAX_MS - RANDOM_EVENT_MIN_MS);
    window.setTimeout(() => {
      if (context.canRun()) {
        context.notify(EVENTS[Math.floor(Math.random() * EVENTS.length)](context.home()));
        context.afterwards();
      }
      schedule();
    }, delay);
  };
  schedule();
}
