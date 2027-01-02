import type { Control } from "@babylonjs/gui/2D/controls/control";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { DevelopTarget, ColonistShip } from "./types";
import type { createFleet } from "./fleet";
import { isEnglish, tr } from "../core/language";
import { SHIP_DEFS } from "./config";

interface Planet {
  index: number;
  globe: Control;
  colonized: boolean;
  developTarget: DevelopTarget;
}

export interface RadialMap {
  home: Control;
  target: DevelopTarget;
  planets: Planet[];
  focus(pos: Vector3): void;
  manage(target: DevelopTarget): void;
  visit(target: DevelopTarget): void;
  canMoveTo(p: Planet): boolean;
  attack(p: Planet): void;
}

type Action = [string, () => void];
const local = (fr: string, en: string) => isEnglish() ? en : fr;

/** Register the hold on the actual Babylon controls so zoom, overlapping bodies and fog respect normal picking. */
export function radialMenu(root: HTMLElement, map: RadialMap, fleet: ReturnType<typeof createFleet>, orders: () => void) {
  const layer = document.createElement("div");
  layer.className = "oc-wheel";
  layer.hidden = true;
  root.append(layer);
  let timeout: number | undefined;
  let blocked: Control | undefined;
  let finger: PointerEvent | undefined;
  const active = new Set<number>();
  const cancel = () => { clearTimeout(timeout); finger = undefined; };
  const close = () => { cancel(); layer.hidden = true; layer.replaceChildren(); };
  // Chrome may retarget the original finger's synthetic click to the new
  // button under it. Only a fresh contact should execute a wheel command.
  layer.addEventListener("click", e => {
    if (blocked && e.detail !== 0) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  layer.onclick = close;
  const down = (e: PointerEvent) => {
    blocked = undefined;
    if (e.pointerType !== "touch") return;
    active.add(e.pointerId);
    cancel();
    if (active.size === 1) finger = e;
  };
  const move = (e: PointerEvent) => {
    if (finger && Math.hypot(e.clientX - finger.clientX, e.clientY - finger.clientY) > 9) cancel();
  };
  const release = (e: PointerEvent) => {
    active.delete(e.pointerId);
    cancel();
  };
  const reset = () => { active.clear(); blocked = undefined; close(); };
  const listeners = new AbortController();
  const opts = { capture: true, signal: listeners.signal };
  window.addEventListener("pointerdown", down, opts);
  window.addEventListener("pointermove", move, opts);
  window.addEventListener("pointerup", release, opts);
  window.addEventListener("pointercancel", release, opts);
  window.addEventListener("blur", reset, opts);
  window.addEventListener("resize", reset, opts);
  function show(at: PointerEvent, name: string, actions: Action[]) {
    const frame = root.getBoundingClientRect();
    const x = Math.max(145, Math.min(frame.width - 145, at.clientX - frame.left));
    const y = Math.max(130, Math.min(frame.height - 130, at.clientY - frame.top));
    layer.hidden = false;
    const add = (title: string, dx: number, dy: number, act: () => void) => {
      const b = document.createElement("button");
      b.style.left = x + dx + "px";
      b.style.top = y + dy + "px";
      b.textContent = tr(title);
      b.onclick = () => { close(); act(); };
      layer.append(b);
    };
    add(name + " ×", 0, 0, close);
    actions.forEach(([title, run], i) => {
      const angle = 2 * Math.PI * i / actions.length - Math.PI / 2;
      add(title, 96 * Math.cos(angle), 92 * Math.sin(angle), run);
    });
  }
  function watch(control: Control, open: (at: PointerEvent) => void) {
    control.onPointerDownObservable.add(() => {
      if (!finger || root.hidden || !layer.hidden) return;
      const at = finger;
      timeout = window.setTimeout(() => {
        if (finger !== at || root.hidden || !control.isVisible || !control.parent) return;
        blocked = control;
        open(at);
      }, 480);
    });
    control.onPointerClickObservable.add((_, state) => {
      if (blocked === control) state.skipNextObservers = true;
    }, -1, true);
  }
  function planet(target: DevelopTarget, at: PointerEvent, body?: Planet) {
    const actions: Action[] = [["Centrer", () => map.focus(target.mapPosition)]];
    if (!body || body.colonized) {
      actions.push(["Gérer", () => map.manage(target)], [local("Visiter", "Visit"), () => map.visit(target)]);
    }
    if (body && !map.canMoveTo(body)) actions.push([local("Attaquer", "Attack"), () => map.attack(body)]);
    else if (fleet.selectedShips().length) actions.push([local("Envoyer", "Send"), () => fleet.orderSelectedTo(target.mapPosition, false)]);
    if (actions.length === 1) actions.push(["Flotte", orders]);
    show(at, target.getName(), actions);
  }
  watch(map.home, at => planet(map.target, at));
  for (const p of map.planets) watch(p.globe, at => planet(p.developTarget, at, p));
  const watched = new WeakSet<ColonistShip>();
  function update() {
    for (const ship of fleet.allShips()) {
      if (watched.has(ship)) continue;
      watched.add(ship);
      watch(ship.image, at => {
        const select = (append = false) => fleet.selectShips(new Set([ship]), append);
        const name = SHIP_DEFS.find(def => def.kind === fleet.shipKind(ship))?.label ?? tr("Vaisseau");
        show(at, tr(name), [
          [local("Ordres", "Orders"), () => { select(); orders(); }],
          [local("Ajouter", "Add"), () => select(true)],
          ["Stop", () => { select(); fleet.stopSelected(); }],
          ["Centrer", () => map.focus(ship.mapPosition)],
        ]);
      });
    }
  }
  return { update, close, dispose() { reset(); listeners.abort(); layer.remove(); } };
}
