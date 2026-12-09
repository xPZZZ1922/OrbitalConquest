// Display-time translation. The game is written in French; another language is a table from the French
// text to its translation, where "{}" stands for a value. Pure, so `node --test` can load it.

export type Table = Record<string, string>;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function createTranslator(table: Table) {
  const patterns = Object.keys(table)
    .filter((key) => key.includes("{}"))
    // The most literal text first, so a vague pattern can't swallow a precise one.
    .sort((a, b) => b.replaceAll("{}", "").length - a.replaceAll("{}", "").length)
    .map((key) => ({ key, regex: new RegExp(`^${key.split("{}").map(escape).join("(.*?)")}$`) }));
  const cache = new Map<string, string>();

  function fromPatterns(text: string, dotted: boolean): string | null {
    for (const { key, regex } of patterns) {
      if (key.includes(" · ") !== dotted) continue;
      const match = regex.exec(text);
      if (!match) continue;
      // A pattern made of values only would match its own captures for ever.
      if (match.slice(1).includes(text)) continue;
      let next = 1;
      return table[key].replace(/\{\}/g, () => line(match[next++] ?? ""));
    }
    return null;
  }

  function core(text: string): string {
    if (Object.hasOwn(table, text)) return table[text];
    const quoted = /^« (.*) »$/.exec(text);
    if (quoted) return `“${line(quoted[1])}”`;
    const composed = fromPatterns(text, true);
    if (composed !== null) return composed;
    if (text.includes(" · ")) return text.split(" · ").map(line).join(" · ");
    const single = fromPatterns(text, false);
    if (single !== null) return single;
    if (text.includes(", ")) return text.split(", ").map(line).join(", ");
    return text;
  }

  /** One line; surrounding spaces are kept. */
  function line(text: string): string {
    const body = text.trim();
    if (!body) return text;
    const at = text.indexOf(body);
    return text.slice(0, at) + core(body) + text.slice(at + body.length);
  }

  return (text: string): string => {
    let result = cache.get(text);
    if (result === undefined) {
      result = text.split("\n").map(line).join("\n");
      // Counters and timers produce endless variants.
      if (cache.size > 2000) cache.clear();
      cache.set(text, result);
    }
    return result;
  };
}
