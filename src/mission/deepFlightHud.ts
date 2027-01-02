import { tr } from "../core/language";
import { mouseSensitivity } from "../core/settings";
import { walkingPad } from "./touchControls";
import type { Ore } from "./deepFlightRules";

export function flightHud(canvas: HTMLCanvasElement, landing: boolean, mining: boolean, actions: {
  exit: () => void;
  cycle: () => void;
  drop: (ore: Ore) => void;
  look: (dx: number, dy: number) => void;
  retry: () => void;
}) {
  const pad = walkingPad(canvas);
  const keys = new Set<string>();
  const side = localStorage.getItem("oc.left") === "true" ? "left" : "right";
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:6;color:#f0f8ff;font:600 clamp(11px,1.6vw,15px)/1.45 system-ui;text-shadow:0 1px 4px #020a15;user-select:none";
  document.body.append(root);
  function panel(style: string, parent = root) {
    const el = document.createElement("div");
    el.style.cssText = style;
    parent.append(el);
    return el;
  }
  function button(parent: HTMLElement, label: string, click?: () => void) {
    const el = document.createElement("button");
    el.type = "button";
    el.style.cssText = "pointer-events:auto;touch-action:none;cursor:pointer;color:#cff7ff;border:1px solid #65cce693;border-radius:8px;padding:8px 10px;background:#092239df;font:inherit;min-height:40px";
    el.textContent = tr(label);
    if (click) el.onclick = () => { el.blur(); click(); };
    parent.append(el);
    return el;
  }
  const top = "position:absolute;top:max(8px,env(safe-area-inset-top));";
  const telemetry = panel(top+"left:max(8px,env(safe-area-inset-left));max-width:55%;padding:7px 10px;background:#051329cc;border-left:2px solid #50efff;border-radius:4px");
  const title = panel("letter-spacing:.1em;color:#69edff;text-transform:uppercase", telemetry);
  const stats = panel("white-space:pre-line;font-variant-numeric:tabular-nums",telemetry);
  const tools = panel(top+"right:max(8px,env(safe-area-inset-right));display:grid;grid-template-columns:1fr;gap:4px;max-width:37%");
  button(tools,landing ? "Quitter l’approche" : "Rentrer",actions.exit);
  const drops = panel("display:grid;gap:3px",telemetry);
  const ore = button(drops,"Larguer 10 min.",()=>actions.drop("minerals"));
  const energy = button(drops,"Larguer 10 éner.",()=>actions.drop("energy"));
  drops.style.display = "none";
  if (!landing) button(tools,"Cible suivante",actions.cycle);
  const hint = panel("position:absolute;left:50%;top:58%;transform:translateX(-50%);text-align:center;background:#091a31ca;border-radius:6px;padding:5px 9px;max-width:80%;width:max-content");
  const notice = panel("position:absolute;left:50%;top:30%;transform:translateX(-50%);color:#ffbb55");
  const info = panel("position:absolute;bottom:max(10px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);text-align:center;max-width:80%;width:max-content;white-space:pre-line;background:#051329aa;border-radius:6px;padding:5px 9px");
  info.textContent = landing
    ? tr("Posez-vous à moins de 5 m du centre et à 3 m/s maximum") + (pad ? "" : "\n" + tr("ZQSD / flèches · Espace pour freiner"))
    : tr(pad ? "Glissez pour viser · avancez vers la cible" : "ZQSD / flèches · glissez pour viser · Espace pour agir · Tab pour cibler");
  if (pad) info.style.cssText += ";bottom:auto;top:26%;max-width:48%";
  const reticle = panel("position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font:30px monospace;color:#bcefff");
  if (!landing) reticle.textContent = "⊕";
  const retry = button(root,"",actions.retry);
  retry.style.cssText += ";position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);background:#912f21";
  retry.hidden = true;
  const controls = panel("position:absolute;bottom:max(19px,env(safe-area-inset-bottom));"+side+":max(12px,env(safe-area-inset-"+side+"));");
  const trigger = button(controls,landing ? "Rétrofusées" : mining ? "Laser" : "Outil");
  trigger.style.cssText += ";min-height:62px;background:#075358de;border-color:#4fedd6";
  if (!pad) controls.style.bottom = "60px";
  let pressed = false;
  trigger.onpointerdown = e => { trigger.setPointerCapture(e.pointerId); pressed = true; };
  trigger.onlostpointercapture = trigger.onpointerup = trigger.onpointercancel = () => { pressed = false; trigger.blur(); };

  const listeners = new AbortController();
  const opts = {signal:listeners.signal};
  const sensitivity = mouseSensitivity()*.005;
  let drag: PointerEvent | undefined;
  canvas.addEventListener("pointerdown", e => {
    if (landing) return;
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  },opts);
  canvas.addEventListener("pointermove", e => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    actions.look((e.clientX-drag.clientX)*sensitivity,(drag.clientY-e.clientY)*sensitivity);
    drag = e;
  },opts);
  canvas.addEventListener("lostpointercapture",()=>drag=undefined,opts);
  window.addEventListener("keydown", e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === "Space" || e.code === "Tab") e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "Escape") actions.exit();
    if (!landing && e.code === "Tab") actions.cycle();
    if (!retry.hidden && e.code === "Enter") actions.retry();
  },opts);
  window.addEventListener("keyup",e=>keys.delete(e.code),opts);
  function reset() { keys.clear(); drag = undefined; pressed = false; }
  window.addEventListener("blur",reset,opts);
  document.addEventListener("visibilitychange",reset,opts);
  const down = (...codes:string[]) => Number(codes.some(code=>keys.has(code)));
  return {
    title, stats, hint, info, notice, retry, reticle, touch: !!pad,
    get x() { return down("KeyD","ArrowRight") - down("KeyA","ArrowLeft") + (pad?.stick.x ?? 0); },
    get z() { return down("KeyW","ArrowUp") - down("KeyS","ArrowDown") + (pad?.stick.y ?? 0); },
    get active() { return pressed || keys.has("Space"); },
    cargo(minerals:number, power:number) {
      drops.style.display = minerals || power ? "grid" : "none";
      ore.hidden = !minerals;
      energy.hidden = !power;
    },
    dispose() { listeners.abort(); root.remove(); pad?.dispose(); },
  };
}
