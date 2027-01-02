import { isEnglish } from "../core/language";

const key = "orbitalConquest.livery";
const paints = ["#d1d9e6", "#ff553b", "#39daba", "#739afa", "#fdbe46", "#b786ed"];
const jets = ["#40bfff", "#ff7435", "#81ff77", "#ff60ae", "#a88aff", "#fff3be"];
const emblems = ["✦", "♛", "◆", "✈", "⚡", "☾"];
const label = (fr: string, en: string) => isEnglish() ? en : fr;
export const liveryLabel = () => label("Personnaliser le vaisseau", "Customize ship");

export function readLivery() {
  const [color, jet, emblem, pattern] = (localStorage.getItem(key) ?? "").split("|");
  return {
    color: paints.includes(color) ? color : paints[0],
    jet: jets.includes(jet) ? jet : jets[0],
    emblem: emblems.includes(emblem) ? emblem : emblems[0],
    camo: pattern === "1"
  };
}

export function paintPanel(ctx: CanvasRenderingContext2D, paint: ReturnType<typeof readLivery>) {
  ctx.fillStyle = paint.color;
  ctx.fillRect(0, 0, 128, 128);
  if (paint.camo) {
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 3 ? "#03122485" : "#ffffff55";
      ctx.fillRect(((i * 29) % 19 - 2) * 8, ((i * 17) % 13 - 1) * 12, (1 + i % 4) * 10, 12);
    }
  }
  ctx.fillStyle = "#071528";
  ctx.beginPath();
  ctx.arc(64, 64, 45, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 60px sans-serif";
  ctx.fillText(paint.emblem, 64, 67);
}

export function editLivery() {
  const paint = readLivery();
  const panel = document.createElement("dialog");
  panel.style.cssText = "box-sizing:border-box;width:min(410px,94vw);max-height:94dvh;overflow:auto;background:#081725;color:#e9f6ff;border:1px solid #66ddce;border-radius:18px;padding:16px;font:15px system-ui;";
  const title = document.createElement("strong");
  title.textContent = liveryLabel();
  const preview = document.createElement("canvas");
  preview.width = 340;
  preview.height = 130;
  preview.style.cssText = "display:block;width:100%;margin:8px auto;background:radial-gradient(#1d4057,#071221);border-radius:12px";
  const ctx = preview.getContext("2d")!;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  function render() {
    paintPanel(tile.getContext("2d")!, paint);
    ctx.clearRect(0, 0, 340, 130);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(170, 0);
      ctx.scale(side, 1);
      ctx.fillStyle = paint.color;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(34, 50);
      ctx.lineTo(136, 98);
      ctx.lineTo(25, 95);
      ctx.lineTo(0, 108);
      ctx.fill();
      ctx.save();
      ctx.translate(47,81);
      ctx.scale(side,1);
      ctx.drawImage(tile, -15, -15, 30,30);
      ctx.restore();
      ctx.fillStyle = "#102539";
      ctx.fillRect(9, 70, 20, 36);
      ctx.fillStyle = ctx.shadowColor = paint.jet;
      ctx.shadowBlur = 13;
      ctx.fillRect(12, 106, 14, 16);
      ctx.restore();
    }
    ctx.fillStyle = "#0d2838";
    ctx.beginPath();
    ctx.ellipse(170, 43, 12, 22, 0, 0, 2*Math.PI);
    ctx.fill();
  }
  panel.append(title, preview);
  const options = (name: string, values: string[], current: string, pick: (value: string) => void) => {
    panel.append(name);
    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:4px;margin:5px 0 12px;";
    panel.append(row);
    for (const value of values) {
      const button = document.createElement("button");
      const swatch = value.startsWith("#");
      button.style.cssText = "flex:1;min-width:0;min-height:48px;border:0;border-radius:10px;color:white;font:16px system-ui;";
      button.style.background = swatch ? value : "#213d52";
      button.textContent = swatch ? "" : value;
      button.ariaLabel = name + " " + value;
      button.onclick = () => {
        pick(value);
        for (const b of Array.from(row.children)) b.setAttribute("aria-pressed", String(b === button));
        render();
      };
      button.setAttribute("aria-pressed", String(value === current));
      row.append(button);
    }
  };
  options(label("Peinture","Paint"),paints,paint.color,value => paint.color=value);
  options(label("Réacteurs","Thrusters"),jets,paint.jet,value => paint.jet=value);
  options(label("Emblème","Emblem"),emblems,paint.emblem,value => paint.emblem=value);
  const plain = label("Uni","Solid");
  options(label("Motif","Pattern"), [plain,"Camouflage"], paint.camo ? "Camouflage" : plain, v => paint.camo=v!==plain);
  const style = document.createElement("style");
  panel.className = "oc-paint";
  style.textContent = ".oc-paint button[aria-pressed=true]{box-shadow:inset 0 0 0 3px #fff,inset 0 0 0 5px #081725}.oc-paint::backdrop{background:#020913c2}";
  panel.append(style);
  for (const save of [false,true]) {
    const button = document.createElement("button");
    button.textContent = save ? label("Appliquer","Apply") : label("Annuler","Cancel");
    button.style.cssText = "border:1px solid #6bc4c2;color:white;border-radius:12px;width:48%;min-height:48px;margin:1%;font:15px system-ui;";
    button.style.background = save ? "#15564d" : "#112538";
    button.onclick = () => {
      if (save) localStorage.setItem(key, [paint.color,paint.jet,paint.emblem,Number(paint.camo)].join("|"));
      panel.close();
    };
    panel.append(button);
  }
  panel.onkeydown = event => event.stopPropagation();
  panel.onclose = () => panel.remove();
  document.body.append(panel);
  render();
  panel.showModal();
}
