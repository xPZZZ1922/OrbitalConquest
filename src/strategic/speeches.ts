/** What the ruler says about each journal entry. Pure: the journal itself only stores the fact. */

export type SpeechKind =
  | "objective"
  | "era"
  | "defended"
  | "hit"
  | "alert"
  | "conquest"
  | "setback"
  | "building"
  | "ship"
  | "colony"
  | "claim"
  | "depleted"
  | "victory"
  | "defeat"
  | "fortune"
  | "misfortune"
  | "truce"
  | "war"
  /** Practical messages (missing requirement, save slot…) that nobody would proclaim. */
  | "note";

// Matched in order against the French messages sent to notify().
const PATTERNS: Array<[SpeechKind, RegExp]> = [
  ["objective", /^Objectif atteint|^Succès débloqué/],
  ["victory", /^Promotion/],
  ["truce", /^Trêve conclue/],
  ["war", /^Guerre déclarée|^La trêve (est rompue|a expiré)/],
  ["era", /^Nouvelle ère/],
  ["setback", /^Assaut repoussé/],
  ["defended", /^Raid repoussé|dôme bouclier a absorbé|^Incursion repoussée/],
  ["hit", /attaquée|a été pillée|a pillé la base/],
  ["alert", /un raid part|^Un raid approche|^Incursion ennemie|faction hostile/],
  ["conquest", /^Base ennemie .* détruite|ébranlée/],
  ["building", /passe au niveau/],
  ["ship", / construit à /],
  ["colony", /colonisée !$/],
  ["claim", / revendiqué : /],
  ["depleted", /est épuisé/],
  ["victory", /^Mission réussie/],
  ["defeat", /^Mission échouée/],
  ["fortune", /^Filon découvert|^Sursaut solaire|caravane marchande|réfugiés/],
  ["misfortune", /micrométéorites/],
];

const QUOTES: Record<Exclude<SpeechKind, "note">, string[]> = {
  objective: ["Une promesse tenue. Passons à la suivante.", "Voilà qui est fait. Je n'en attendais pas moins.", "Chaque pas nous rapproche de notre destin."],
  era: ["Mon peuple, une ère nouvelle s'ouvre devant nous !", "Nos ancêtres n'auraient pas osé rêver ce jour.", "L'histoire retiendra que tout a changé ici."],
  defended: ["Ils ont frappé nos murs. Nos murs ont tenu.", "Qu'ils reviennent : nous les attendons.", "Honneur à celles et ceux qui veillaient."],
  hit: ["Nous saignons, mais nous ne plions pas.", "Ils paieront pour cet affront.", "Relevez les murs. Cela ne se reproduira pas."],
  alert: ["L'ennemi approche. Chacun à son poste !", "Sonnez l'alarme : personne ne recule.", "Ils croient nous surprendre. Ils se trompent."],
  conquest: ["Leur bannière tombe. La nôtre s'élève.", "Voilà le sort de qui nous défie.", "Frappez encore : leur règne s'achève."],
  setback: ["Un revers. Nous reviendrons plus nombreux.", "Leurs défenses sont solides. Pas assez pour toujours.", "Pleurons nos pertes, puis reconstruisons la flotte."],
  building: ["Pierre après pierre, notre grandeur s'édifie.", "Un empire se bâtit d'abord chez soi.", "Que les bâtisseurs soient remerciés."],
  ship: ["Un nouveau vaisseau portera nos couleurs.", "Les chantiers ne dorment jamais, et c'est heureux.", "Que les étoiles lui soient favorables."],
  colony: ["Une nouvelle terre rejoint notre peuple.", "Là où nous plantons notre drapeau, nous restons.", "Le ciel nous paraît déjà moins vaste."],
  claim: ["Ces richesses sont désormais les nôtres.", "Que les extracteurs se mettent au travail.", "La prospérité commence sous nos pieds."],
  depleted: ["La veine est tarie. Cherchons plus loin.", "Rien ne dure : il nous faut de nouvelles terres.", "Envoyez les prospecteurs vers d'autres cieux."],
  victory: ["Nos braves reviennent victorieux !", "Je savais pouvoir compter sur vous.", "Le butin servira tout notre peuple."],
  defeat: ["Une bataille perdue, pas la guerre.", "Soignez nos braves. Nous y retournerons.", "Que cette leçon ne soit pas oubliée."],
  fortune: ["La fortune sourit à notre peuple.", "Un présent du ciel : ne le gaspillons pas.", "Voilà une nouvelle qui réchauffe le palais."],
  truce: ["La paix s'achète. Profitons de chaque instant.", "Qu'ils croient nous avoir domptés.", "Les armes se taisent, les chantiers non."],
  war: ["Qu'il en soit ainsi : ce sera eux ou nous.", "Aux armes ! Plus de paroles.", "L'heure des diplomates est passée."],
  misfortune: ["Le ciel lui-même nous met à l'épreuve.", "Ramassons ce qui peut l'être.", "Aucune pierre tombée du ciel ne nous arrêtera."],
};

export function speechKind(text: string): SpeechKind {
  return PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? "note";
}

/** The same entry always gets the same line, so reopening the journal does not rewrite history. */
export function speechFor(
  entry: { at: number; text: string },
  voice: Partial<Record<SpeechKind, string[]>> = {}
): { kind: SpeechKind; quote: string } {
  const kind = speechKind(entry.text);
  if (kind === "note") return { kind, quote: "" };
  let hash = Math.floor(entry.at / 1000);
  for (let i = 0; i < entry.text.length; i++) hash = (hash * 31 + entry.text.charCodeAt(i)) >>> 0;
  const lines = voice[kind] ?? QUOTES[kind];
  return { kind, quote: lines[hash % lines.length] };
}
