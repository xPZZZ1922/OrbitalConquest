import { tr } from "../core/language";
/** On-screen stick and buttons for touch screens, as plain HTML over the canvas. */

interface TouchActions {
  look: (dx: number, dy: number) => void;
  fire: () => void;
  dash: () => void;
  /** Left out when there is only one weapon. */
  switchWeapon?: () => void;
  pause?: () => void;
}

const STICK_RADIUS = 56;

function element(parent: HTMLElement, style: string, text = ""): HTMLDivElement {
  const div = document.createElement("div");
  div.style.cssText = style;
  div.textContent = tr(text);
  parent.appendChild(div);
  return div;
}

const ROUND =
  "position:absolute;border-radius:50%;border:1px solid #5aa8d8;background:rgba(16,26,46,0.7);color:#e8eef7;" +
  "display:flex;align-items:center;justify-content:center;font:13px sans-serif;pointer-events:auto;touch-action:none;user-select:none;";

export function createTouchControls(canvas: HTMLCanvasElement, actions: TouchActions) {
  const root = element(document.body, "position:fixed;inset:0;pointer-events:none;z-index:5;");
  root.classList.add("oc-touch-controls");
  /** x to the right, y forward, each within -1..1. */
  const stick = { x: 0, y: 0 };

  const base = element(root, `${ROUND}left:24px;bottom:32px;width:${STICK_RADIUS * 2}px;height:${STICK_RADIUS * 2}px;`);
  const knob = element(base, `${ROUND}width:48px;height:48px;pointer-events:none;background:#24406a;`);
  const moveKnob = (e: PointerEvent) => {
    const box = base.getBoundingClientRect();
    const dx = e.clientX - (box.left + STICK_RADIUS);
    const dy = e.clientY - (box.top + STICK_RADIUS);
    const reach = Math.max(STICK_RADIUS, Math.hypot(dx, dy));
    stick.x = dx / reach;
    stick.y = -dy / reach;
    knob.style.transform = `translate(${stick.x * 40}px, ${-stick.y * 40}px)`;
  };
  const release = () => {
    stick.x = stick.y = 0;
    knob.style.transform = "";
  };
  base.addEventListener("pointerdown", (e) => {
    base.setPointerCapture(e.pointerId);
    moveKnob(e);
  });
  base.addEventListener("pointermove", (e) => {
    if (base.hasPointerCapture(e.pointerId)) moveKnob(e);
  });
  base.addEventListener("pointerup", release);
  base.addEventListener("pointercancel", release);

  const button = (text: string, right: number, bottom: number, size: number, action: () => void) => {
    element(root, `${ROUND}right:${right}px;bottom:${bottom}px;width:${size}px;height:${size}px;`, text).addEventListener(
      "pointerdown",
      action
    );
  };
  button("Tir", 24, 40, 82, actions.fire);
  button("Esquive", 116, 28, 64, actions.dash);
  if (actions.switchWeapon) button("Arme", 32, 136, 56, actions.switchWeapon);
  if (actions.pause) element(root, `${ROUND}left:12px;top:12px;width:40px;height:40px;`, "II").addEventListener("pointerdown", actions.pause);

  // Dragging anywhere else on the view turns the camera.
  const fingers = new Map<number, { x: number; y: number }>();
  const down = (e: PointerEvent) => fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const move = (e: PointerEvent) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    actions.look(e.clientX - last.x, e.clientY - last.y);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent) => fingers.delete(e.pointerId);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  return {
    stick,
    dispose() {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      root.remove();
    },
  };
}
