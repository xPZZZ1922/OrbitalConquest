// Who rules, and how hard the game is. Type imports only, so it can be tested directly.
import type { IconName } from "../core/hudTheme";
import type { SpeechKind } from "./speeches";

export type RulerId = "sovereign" | "builder" | "warrior" | "scholar";
export type DifficultyId = "easy" | "normal" | "hard";

export interface Ruler {
  title: string;
  bonus: string;
  defaultName: string;
  buildTimeFactor: number;
  researchTimeFactor: number;
  shipPowerFactor: number;
  /** The ruler's own lines; anything missing falls back to the common ones. */
  voice: Partial<Record<SpeechKind, string[]>>;
}

const NEUTRAL = { buildTimeFactor: 1, researchTimeFactor: 1, shipPowerFactor: 1 };

export const RULERS: Record<RulerId, Ruler> = {
  // Games saved before rulers existed keep this one: no bonus, the original voice.
  sovereign: { ...NEUTRAL, title: "Souverain", bonus: "Aucun bonus", defaultName: "Le Souverain", voice: {} },
  builder: {
    ...NEUTRAL,
    title: "Bâtisseur",
    bonus: "Bâtiments construits 25 % plus vite",
    defaultName: "Ysolde la Bâtisseuse",
    buildTimeFactor: 0.75,
    voice: {
      era: ["Une fondation de plus sous nos pieds.", "Ce que nous bâtissons nous survivra."],
      objective: ["Plan exécuté, pierre pour pierre.", "L'ouvrage avance comme je l'avais dessiné."],
      building: ["Voilà de la belle ouvrage.", "Chaque mur droit est une victoire."],
      colony: ["Un nouveau chantier s'ouvre sous les étoiles.", "Posons les fondations avant les drapeaux."],
      hit: ["Ce qui est tombé sera reconstruit plus haut.", "Aux truelles : réparons avant la nuit."],
      defended: ["Mes murailles ne m'ont jamais menti.", "On ne renverse pas ce qui est bien bâti."],
      alert: ["Fermez les portes, étayez les remparts !", "Qu'ils éprouvent la solidité de nos murs."],
    },
  },
  warrior: {
    ...NEUTRAL,
    title: "Chef de guerre",
    bonus: "Chasseurs 25 % plus puissants",
    defaultName: "Korvan le Conquérant",
    shipPowerFactor: 1.25,
    voice: {
      era: ["De nouvelles armes pour de nouvelles guerres !", "Le temps nous arme mieux que l'ennemi."],
      objective: ["Position prise. Suivante.", "Mission remplie, soldats."],
      ship: ["Une lame de plus au fourreau.", "Qu'on le baptise au combat."],
      colony: ["Ce monde est un avant-poste désormais.", "Plantez la bannière et montez la garde."],
      hit: ["Du sang pour du sang !", "Ils ont osé. Ils le regretteront."],
      defended: ["Écrasés ! Envoyez-en d'autres.", "Voilà comment on reçoit l'ennemi."],
      alert: ["Enfin du combat ! Aux postes !", "Laissez-les venir à portée."],
      conquest: ["Aucun prisonnier de pierre debout !", "Leur forteresse n'est plus que braises."],
    },
  },
  scholar: {
    ...NEUTRAL,
    title: "Savant",
    bonus: "Recherches 30 % plus rapides",
    defaultName: "Maître Anselme",
    researchTimeFactor: 0.7,
    voice: {
      era: ["Eurêka ! Le monde vient de changer.", "La connaissance ouvre ce que la force laisse clos."],
      objective: ["Hypothèse vérifiée.", "Le résultat confirme mes calculs."],
      colony: ["Un nouveau monde à étudier !", "Installons d'abord l'observatoire."],
      building: ["Une application élégante de la théorie.", "Les mesures sont conformes."],
      hit: ["Fâcheux. Analysons cette défaillance.", "Toute erreur est une donnée."],
      defended: ["Comme prévu par le modèle.", "La probabilité était de notre côté."],
      alert: ["Mes instruments les ont vus venir.", "Calculez leur trajectoire, vite."],
    },
  },
};

export interface Difficulty {
  label: string;
  hint: string;
  raidPowerFactor: number;
  raidIntervalFactor: number;
  missionDamageFactor: number;
}

export const DIFFICULTIES: Record<DifficultyId, Difficulty> = {
  easy: { label: "Paisible", hint: "Raids rares et faibles", raidPowerFactor: 0.7, raidIntervalFactor: 1.5, missionDamageFactor: 0.6 },
  normal: { label: "Normal", hint: "L'expérience prévue", raidPowerFactor: 1, raidIntervalFactor: 1, missionDamageFactor: 1 },
  hard: { label: "Impitoyable", hint: "Raids forts et fréquents", raidPowerFactor: 1.35, raidIntervalFactor: 0.75, missionDamageFactor: 1.4 },
};

export const EMBLEMS: IconName[] = ["crown", "sword", "building", "tech", "flag", "planet"];

export interface Profile {
  name: string;
  emblem: IconName;
  ruler: RulerId;
  difficulty: DifficultyId;
  systemCount?: number;
}

/** Fills the gaps of an older or damaged save. */
export function readProfile(saved?: Partial<Profile>): Profile {
  const ruler = saved?.ruler && saved.ruler in RULERS ? saved.ruler : "sovereign";
  return {
    ruler,
    ...([5, 10, 25, 50].includes(saved?.systemCount ?? 0) ? {systemCount: saved!.systemCount} : {}),
    name: saved?.name?.trim() || RULERS[ruler].defaultName,
    emblem: saved?.emblem && EMBLEMS.includes(saved.emblem) ? saved.emblem : "crown",
    difficulty: saved?.difficulty && saved.difficulty in DIFFICULTIES ? saved.difficulty : "normal",
  };
}
