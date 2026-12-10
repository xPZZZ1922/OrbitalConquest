// The mission's pause menu: resume, comfort settings, or give up. Plain HTML, so it works on any screen.
import { getMasterVolume, isMuted, setMasterVolume, setMuted } from "../core/AudioManager";
import { tr } from "../core/language";
import { isLowQuality, MAX_SENSITIVITY, MIN_SENSITIVITY, mouseSensitivity, setLowQuality, setMouseSensitivity } from "../core/settings";

interface PauseActions {
  resume: () => void;
  abandon: () => void;
}

export function createPauseMenu({ resume, abandon }: PauseActions) {
  let root: HTMLDivElement | null = null;
  const close = () => {
    root?.remove();
    root = null;
  };

  const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, style: string, text = "") => {
    const node = document.createElement(tag);
    node.style.cssText = style;
    if (text) node.textContent = tr(text);
    parent.appendChild(node);
    return node;
  };
  const BUTTON =
    "padding:10px;border-radius:6px;border:1px solid #5aa8d8;background:#2a4a6f;color:#e8eef7;font:15px sans-serif;cursor:pointer;";

  function open() {
    close();
    root = add(
      document.body,
      "div",
      "position:fixed;inset:0;z-index:10;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;overflow:auto;"
    );
    const panel = add(
      root,
      "div",
      "display:flex;flex-direction:column;gap:12px;width:min(300px,86vw);margin:auto;padding:20px;border-radius:12px;" +
        "border:1px solid #33415c;background:#101a2e;color:#e8eef7;font:13px sans-serif;"
    );
    add(panel, "div", "font-size:20px;text-align:center;", "PAUSE");

    const button = (text: () => string, action: (self: HTMLButtonElement) => void) => {
      const node = add(panel, "button", BUTTON, text());
      node.addEventListener("click", () => {
        action(node);
        // The abandon button asks for confirmation by changing its own text.
        if (node.isConnected && !node.dataset.armed) node.textContent = tr(text());
      });
      return node;
    };
    const slider = (label: string, min: number, max: number, value: number, change: (value: number) => void) => {
      const row = add(panel, "label", "display:flex;flex-direction:column;gap:4px;");
      const caption = add(row, "span", "");
      const input = add(row, "input", "width:100%;");
      input.type = "range";
      input.min = String(min);
      input.max = String(max);
      input.step = "0.05";
      input.value = String(value);
      const show = () => (caption.textContent = `${tr(label)} : ${Math.round(Number(input.value) * 100)} %`);
      input.addEventListener("input", () => {
        change(Number(input.value));
        show();
      });
      show();
    };

    button(() => "Reprendre", resume);
    slider("Volume", 0, 1, getMasterVolume(), setMasterVolume);
    button(() => (isMuted() ? "Réactiver le son" : "Couper le son"), () => setMuted(!isMuted()));
    slider("Sensibilité de la souris", MIN_SENSITIVITY, MAX_SENSITIVITY, mouseSensitivity(), setMouseSensitivity);
    button(() => `Qualité des missions : ${isLowQuality() ? "basse" : "haute"}`, () => setLowQuality(!isLowQuality()));
    add(panel, "div", "opacity:0.7;text-align:center;", "La qualité change à la prochaine mission.");
    button(
      () => "Abandonner la mission",
      (self) => {
        if (self.dataset.armed) return abandon();
        self.dataset.armed = "1";
        self.textContent = tr("Confirmer : mission perdue");
        self.style.background = "#6f2a2a";
      }
    );
  }

  return { open, close };
}
