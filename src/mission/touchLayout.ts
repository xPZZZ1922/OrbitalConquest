import { isEnglish } from "../core/language";

type Pole = "stick" | "fire" | "dash" | "weapon" | "pause";
type Layout = Partial<Record<Pole, [number, number]>>;
const key = () => "oc.controls." + (innerWidth > innerHeight ? "wide." : "tall.") +
  (localStorage.getItem("oc.left") === "true" ? "left" : "right");

function read(): Layout {
  try {
    const layout = JSON.parse(localStorage.getItem(key()) ?? "{}");
    return layout && typeof layout === "object" && !Array.isArray(layout) ? layout : {};
  } catch { return {}; }
}

/** Store centres in viewport fractions, not pixels or joystick offsets. */
export function touchLayout(nodes: Partial<Record<Pole, HTMLElement>>) {
  const entries = Object.entries(nodes).filter(([, el]) => !!el) as [Pole, HTMLElement][];
  function place(el: HTMLElement, x: number, y: number) {
    el.style.translate = "";
    const rect = el.getBoundingClientRect();
    const scale = el.parentElement?.classList.contains("oc-touch-controls") || el.parentElement?.classList.contains("oc-stick")
      ? 1 : rect.width / el.offsetWidth;
    if (!scale) return;
    const margin = 6;
    const left = Math.max(margin, Math.min(innerWidth - rect.width - margin, x - rect.width / 2));
    const top = Math.max(margin, Math.min(innerHeight - rect.height - margin, y - rect.height / 2));
    el.style.translate = ((left - rect.x) / scale) + "px " + ((top - rect.y) / scale) + "px";
  }
  function apply(layout = read()) {
    for (const [id, el] of entries) {
      el.style.translate = "";
      const pos = layout[id];
      if (Array.isArray(pos) && Number.isFinite(pos[0]) && Number.isFinite(pos[1])) {
        place(el, pos[0] * innerWidth, pos[1] * innerHeight);
      }
    }
  }
  function edit(root: HTMLElement, close: () => void) {
    const english = isEnglish();
    const tools = document.createElement("div");
    tools.className = "oc-adjust";
    const hint = document.createElement("strong");
    hint.textContent = english ? "Drag the controls" : "Fais glisser les commandes";
    tools.append(hint);
    const button = (caption: string, run: () => void) => {
      const el = document.createElement("button");
      el.textContent = caption;
      el.onclick = run;
      tools.append(el);
    };
    root.style.cssText = "position:fixed;inset:0;background:#061320ed;pointer-events:auto;z-index:110;touch-action:none";
    root.append(tools);
    let active: HTMLElement | undefined;
    let dx = 0, dy = 0;
    const conflicts = () => {
      let invalid = false;
      for (const [, el] of entries) {
        const a = el.getBoundingClientRect();
        const collision = entries.some(([,other]) => {
          const b = other.getBoundingClientRect();
          return el !== other && Math.hypot(a.x + a.width / 2 - b.x - b.width / 2,
            a.y + a.height / 2 - b.y - b.height / 2) < (a.width + b.width) / 2;
        });
        el.style.borderColor = collision ? "#ff746d" : "#99e6df";
        invalid ||= collision;
      }
      hint.textContent = invalid ? (english ? "Separate the red controls" : "Sépare les commandes rouges") :
        (english ? "Drag the controls" : "Fais glisser les commandes");
      return invalid;
    };
    root.addEventListener("pointerdown", e => {
      const entry = entries.find(([,el]) => el === e.target);
      if (!entry || active) return;
      active = entry[1];
      active.setPointerCapture(e.pointerId);
      const rect = active.getBoundingClientRect();
      dx = rect.x + rect.width / 2 - e.clientX;
      dy = rect.y + rect.height / 2 - e.clientY;
      e.stopPropagation();
    }, true);
    root.addEventListener("pointermove", e => {
      if (!active?.hasPointerCapture(e.pointerId)) return;
      e.stopPropagation();
      place(active, e.clientX + dx, Math.max(tools.getBoundingClientRect().bottom + active.offsetHeight / 2 + 5, e.clientY + dy));
      conflicts();
    }, true);
    root.onlostpointercapture = () => { active = undefined; };
    button(english ? "Reset" : "Réinitialiser", () => { apply({}); conflicts(); });
    button(english ? "Cancel" : "Annuler", close);
    button(english ? "Save" : "Enregistrer", () => {
      if (conflicts()) return;
      const layout: Layout = {};
      for (const [id,el] of entries) {
        const rect = el.getBoundingClientRect();
        layout[id] = [(rect.x + rect.width/2)/innerWidth, (rect.y + rect.height/2)/innerHeight];
      }
      localStorage.setItem(key(), JSON.stringify(layout));
      close();
    });
  }
  return { apply, edit };
}
