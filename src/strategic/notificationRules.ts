/** Infer a location only from our settlements. Hidden enemy names are never considered. */
export function notificationPosition<T>(message: string, colonies: readonly { getName(): string; mapPosition: T }[]): T | undefined {
  if (/^(La base est attaquée|Incursion ennemie près de la base|Révolte à la capitale|L'incursion a pillé la base)/.test(message)) return colonies[0]?.mapPosition;
  const matches = colonies.filter(({getName}) => {
    const name = getName();
    if (!name || !message.includes(name)) return false;
    return [" :", " ·", " a été", " attaquée", " colonisée"].some(end => message.startsWith(name + end)) ||
      [" à ", " de ", " vers ", " visant "].some(prefix =>
        [" !", " :", " (", ".", " a "].some(end => message.includes(prefix + name + end)));
  });
  return matches.length === 1 ? matches[0].mapPosition : undefined;
}

/** A changing timer or damage amount is still the same event. Keep identifiers such as Nyxis-2. */
export function notificationGroup(message: string) {
  return message.replace(/\b\d+(?:[.,]\d+)?(?= (?:s\b|PV\b|%|CR\b|minerais\b|outils\b|énergie\b|alliages\b))/g, "#")
    .replace(/intégrité -\d+/g, "intégrité -#")
    .replace(/\d+ → \d+ PV/g, "# → # PV");
}
