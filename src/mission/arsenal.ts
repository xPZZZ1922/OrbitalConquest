import { briefingRange } from "./shootingRange";
import type { Scene } from "@babylonjs/core/scene";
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


export function equipment(loadout: Loadout) {
  return tr(PRIMARIES[loadout.primary].name) + " · " + tr(SECONDARIES[loadout.secondary].name);
}

function dialog(title: string) {
  const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, style: string, text = "") => {
    const node = document.createElement(tag);
    node.style.cssText = style;
    if (text) node.textContent = tr(text);
    parent.appendChild(node);
    return node;
  };
  const root = add(document.body, "div", "position:fixed;inset:0;z-index:100;background:rgba(0,0,0,0.55);display:flex;overflow:auto;");
  const panel = add(
    root,
    "div",
    "display:flex;flex-direction:column;gap:8px;width:min(420px,90vw);margin:auto;padding:18px;border-radius:12px;" +
      "border:1px solid #33415c;background:#101a2e;color:#e8eef7;font:13px sans-serif;"
  );
  add(panel, "div", "font-size:19px;text-align:center;", title);
  const button = (label: string, click: () => void) => {
    add(panel, "button", "padding:11px;border-radius:8px;border:1px solid #72ded6;background:#17414c;color:white;font-size:15px;cursor:pointer;", label).onclick = click;
  };
  return { add, panel, button, root, close: () => root.remove() };
}

export function createBriefing(scene: Scene, loadout: Loadout, level: number, briefing: string, start: () => void) {
  const { add, panel, button, root, close } = dialog("Briefing de mission");
  add(panel, "div", "text-align:center;white-space:pre-line;", briefing);
  const summary = add(panel, "div", "text-align:center;color:#94ede1;padding:8px;", equipment(loadout));
  let armory: ReturnType<typeof createArsenal> | undefined;
  button("Aller à l’armurerie", () => {
    root.style.display = "none";
    armory = createArsenal(loadout, level, () => {
      armory = undefined;
      summary.textContent = equipment(loadout);
      root.style.display = "flex";
    }, done => briefingRange(scene, loadout.primary, done), "Retour au briefing");
  });
  button("Commencer", start);
  return { close() { armory?.close(); close(); } };
}

export function createArsenal(loadout: Loadout, level: number, done: () => void, test: (back:()=>void)=>{close():void}, back = "Retour au vaisseau") {
  const { add, panel, button, root, close } = dialog("Armurerie");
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
  let range: ReturnType<typeof test> | undefined;
  function leaveRange() {
    range = undefined;
    root.style.display = "flex";
  }
  button("Tester les armes", () => {
    root.style.display = "none";
    range = test(leaveRange);
  });
  function finish() {
    if (range) { range.close(); return leaveRange(); }
    close();
    done();
  }
  button(back, finish);
  return { close() { range?.close(); close(); }, finish };
}
