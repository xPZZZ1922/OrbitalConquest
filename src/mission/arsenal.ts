// Choosing the two weapons before a ground mission. Plain HTML, like the pause menu.
import { tr } from "../core/language";
import { PRIMARIES, PrimaryId, SECONDARIES, SecondaryId, usable } from "./weapons";

const KEY = "orbitalConquest.loadout";

export interface Loadout {
  primary: PrimaryId;
  secondary: SecondaryId;
}

export function savedLoadout(level: number): Loadout {
  const [primary, secondary] = (localStorage.getItem(KEY) ?? "").split(",");
  return { primary: usable(primary, PRIMARIES, level, "rifle"), secondary: usable(secondary, SECONDARIES, level, "plasma") };
}

/** Changes `loadout` in place as the player picks; `start` begins the mission. */
export function createArsenal(loadout: Loadout, level: number, briefing: string, start: () => void) {
  const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, style: string, text = "") => {
    const node = document.createElement(tag);
    node.style.cssText = style;
    if (text) node.textContent = tr(text);
    parent.appendChild(node);
    return node;
  };
  const root = add(document.body, "div", "position:fixed;inset:0;z-index:10;background:rgba(0,0,0,0.55);display:flex;overflow:auto;");
  const panel = add(
    root,
    "div",
    "display:flex;flex-direction:column;gap:8px;width:min(420px,90vw);margin:auto;padding:18px;border-radius:12px;" +
      "border:1px solid #33415c;background:#101a2e;color:#e8eef7;font:13px sans-serif;"
  );
  add(panel, "div", "font-size:19px;text-align:center;", "Arsenal du commandant");
  add(panel, "div", "text-align:center;opacity:0.8;white-space:pre-line;", briefing);

  const choices = <T extends string>(title: string, from: Record<T, (typeof PRIMARIES)[PrimaryId]>, current: () => T, pick: (id: T) => void) => {
    add(panel, "div", "color:#8fb8e8;margin-top:4px;", title);
    const buttons = new Map<T, HTMLButtonElement>();
    const refresh = () => {
      for (const [id, node] of buttons) node.style.background = id === current() ? "#2f6a46" : "#2a4a6f";
    };
    for (const id of Object.keys(from) as T[]) {
      const weapon = from[id];
      const locked = weapon.level > level;
      const node = add(panel, "button", "padding:6px 10px;border-radius:6px;border:1px solid #5aa8d8;color:#e8eef7;text-align:left;cursor:pointer;");
      add(node, "div", "font-size:14px;", weapon.name);
      add(node, "div", "font-size:11px;opacity:0.75;", locked ? `Débloqué au niveau ${weapon.level}` : weapon.hint);
      node.disabled = locked;
      if (locked) node.style.opacity = "0.45";
      node.addEventListener("click", () => {
        pick(id);
        localStorage.setItem(KEY, `${loadout.primary},${loadout.secondary}`);
        refresh();
      });
      buttons.set(id, node);
    }
    refresh();
  };
  choices("Arme principale", PRIMARIES, () => loadout.primary, (id) => (loadout.primary = id));
  choices("Arme secondaire", SECONDARIES, () => loadout.secondary, (id) => (loadout.secondary = id));
  add(panel, "button", "margin-top:8px;padding:11px;border-radius:6px;border:1px solid #6ad89a;background:#2f6a46;color:white;font-size:15px;cursor:pointer;", "Commencer").addEventListener(
    "click",
    start
  );

  return { close: () => root.remove() };
}
