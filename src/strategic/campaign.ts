// The story told by the ruler, one chapter per milestone. Pure, so `node --test` can load it.
import type { Progress } from "./achievements";

export interface Chapter {
  title: string;
  story: string;
  goal: string;
  done: (progress: Progress) => boolean;
}

export const CHAPTERS: Chapter[] = [
  {
    title: "La première étincelle",
    story: "On nous croit petits : un seul monde, quelques mains, la pierre pour tout outil. Les grands empires ont tous commencé ainsi. Le nôtre commence aujourd'hui.",
    goal: "Atteignez l'âge du bronze.",
    done: (p) => p.eraIndex >= 1,
  },
  {
    title: "Lever les yeux",
    story: "Le métal chante dans nos forges. La nuit, les enfants montrent les points qui brillent et demandent à qui ils sont. Je leur réponds : à personne, pas encore.",
    goal: "Atteignez l'âge spatial.",
    done: (p) => p.eraIndex >= 4,
  },
  {
    title: "Nous ne sommes pas seuls",
    story: "Nos premiers vaisseaux ont réveillé quelqu'un. Une voix nous réclame ce que nous avons bâti. Qu'elle sache que nos portes sont solides.",
    goal: "Repoussez un raid ou achetez une trêve.",
    done: (p) => p.raidsRepelled >= 1 || p.tributes >= 1,
  },
  {
    title: "D'autres foyers",
    story: "Un peuple réfugié sur un seul monde peut disparaître en une nuit. Plantons nos bannières ailleurs, qu'aucune attaque ne puisse nous effacer.",
    goal: "Tenez 3 planètes.",
    done: (p) => p.planets >= 3,
  },
  {
    title: "Porter le fer",
    story: "Assez attendu derrière nos boucliers. Je sais d'où partent leurs raids. Cette fois, c'est nous qui frapperons à leur porte.",
    goal: "Détruisez une base ennemie.",
    done: (p) => p.basesDestroyed >= 1,
  },
  {
    title: "Le dernier bastion",
    story: "Leur chef recule. Un empire acculé mord plus fort, mais le ciel n'est plus assez grand pour nous deux.",
    goal: "Remportez la partie.",
    done: (p) => p.won !== null,
  },
];

export const EPILOGUE = {
  title: "Épilogue",
  story: "Le système est calme. On racontera que tout a commencé avec quelques pierres et une poignée d'obstinés. J'étais là, et c'est vrai.",
};

/** Chapters are told in order: the index of the one being lived, CHAPTERS.length once all are done. */
export function currentChapter(progress: Progress, told: number): number {
  let chapter = Math.min(Math.max(0, told), CHAPTERS.length);
  while (chapter < CHAPTERS.length && CHAPTERS[chapter].done(progress)) chapter++;
  return chapter;
}
