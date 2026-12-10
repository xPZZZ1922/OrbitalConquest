// The end-of-mission summary, the same on the ground and in space.
export interface Recap {
  stars: number;
  seconds: number;
  kills: number;
  damage: number;
}

/** Text, colour and size of each line. */
export function recapLines({ stars, seconds, kills, damage }: Recap): Array<[string, string, number]> {
  const lines: Array<[string, string, number]> = [];
  if (stars > 0) lines.push(["★".repeat(stars) + "☆".repeat(3 - stars), "#ffd25a", 30]);
  lines.push([`Temps : ${Math.round(seconds)} s · Ennemis abattus : ${kills} · Dégâts subis : ${Math.round(damage)}`, "#c9d6e8", 15]);
  if (stars > 1) lines.push([`Butin augmenté de ${(stars - 1) * 10} %`, "#4ae2a0", 14]);
  return lines;
}
