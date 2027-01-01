import {
  customHull,
  encodeOutfit,
  readOutfit,
  crewGrade,
  shipStats,
  prototypes,
} from "./armada";
import { isEnglish } from "../core/language";
import type { CombatShip, AiRaider } from "./types";
const say = (fr: string, en: string) => (isEnglish() ? en : fr);
type World = { name: string; index: number; pos: { x: number; z: number } };
type Fleet = {
  ships: CombatShip[];
  worlds: World[];
  discovered: boolean[];
  raids: AiRaider[];
  firePrototype(u: CombatShip, i: number): boolean;
  canOpen(): boolean;
};
type Action = (
  line: HTMLElement,
  title: string,
  fn: () => unknown,
  enabled?: boolean,
) => HTMLButtonElement;
export function outfitPanel(
  o: Fleet,
  ship: CombatShip,
  root: HTMLDialogElement,
  row: (s: string, d?: string) => HTMLElement,
  action: Action,
  spend: (n: number, f: () => void) => boolean,
  cooldown: number,
) {
  const xp = ship.veterancy ?? 0,
    grade = crewGrade(xp);
  const bridge = row(
    say("Équipage", "Crew") + " · " + xp + " XP  " + "✦".repeat(grade),
    say(
      "2 XP · pilotage +6 %   /   5 XP · tir +8 %   /   10 XP · dégâts reçus −8 %",
      "2 XP · piloting +6%   /   5 XP · firepower +8%   /   10 XP · damage taken −8%",
    ),
  );
  action(bridge, say("Vue cockpit", "Cockpit view"), () => {
    root.close();
    cockpit(o, ship);
  });
  const parts = readOutfit(ship.outfit);
  const panel = row(
    say("Atelier naval", "Ship designer"),
    say("Coque · ailes · moteur · arme", "Hull · wings · engine · weapon"),
  );
  const preview = new Image(88, 88);
  preview.alt = say("Aperçu", "Preview");
  panel.prepend(preview);
  const stats = document.createElement("small");
  panel.firstElementChild!.after(stats);
  const apply = action(panel, say("Installer · 90 CR", "Install · 90 CR"), () =>
    spend(90, () => {
      ship.outfit = encodeOutfit(parts);
    }),
  );
  const refresh = () => {
    const code = encodeOutfit(parts);
    preview.src = customHull(code);
    apply.disabled = ship.outfit === code;
    const val = shipStats({ ...ship, outfit: code });
    stats.textContent =
      say("Vitesse / tir / dégâts reçus", "Speed / firepower / damage taken") +
      " · " +
      [val.speed, val.damage, val.received]
        .map((v) => Math.round(v * 100) + "%")
        .join(" / ");
  };
  const list = row(say("Configuration", "Configuration"));
  [
    say("Standard|Légère|Cuirassée", "Standard|Light|Heavy"),
    say("Delta|Flèche|Bastion", "Delta|Swept|Bastion"),
    say("Fusion|Ionique|Renforcé", "Fusion|Ion|Reinforced"),
    say("Laser|Double|Plasma", "Laser|Twin|Plasma"),
  ].forEach((names, i) => {
    const selector = document.createElement("select");
    selector.setAttribute(
      "aria-label",
      say("Coque|Ailes|Moteur|Arme", "Hull|Wings|Engine|Weapon").split("|")[i],
    );
    names.split("|").forEach((n) => selector.add(new Option(n)));
    selector.selectedIndex = parts[i];
    selector.onchange = () => {
      parts[i] = selector.selectedIndex;
      refresh();
    };
    list.append(selector);
  });
  refresh();
  row(
    say("Arsenal expérimental", "Experimental weapons") +
      " · " +
      Math.ceil(cooldown) +
      " s",
    say(
      "Raid visible le plus proche · énergie de la base · recharge commune 35 s",
      "Nearest visible raid · base energy · shared 35 s cooldown",
    ),
  );
  [
    say("Canon orbital", "Orbital cannon"),
    say("Missiles interplanétaires", "Interplanetary missiles"),
    say("IEM", "EMP"),
    say("Laser géant", "Superlaser"),
  ].forEach((n, i) => {
    const p = prototypes[i];
    const line = row(
      n,
      say("Portée ", "Range ") +
        p.range +
        " · " +
        (p.power
          ? p.power + " × " + p.targets
          : say("Immobilise 6 raids pendant 15 s", "Stuns 6 raids for 15 s")),
    );
    action(
      line,
      say("Tirer", "Fire") + " · " + p.cost + " ⚡",
      () => o.firePrototype(ship, i),
      cooldown <= 0,
    );
  });
}

function cockpit(o: Fleet, ship: CombatShip) {
  const view = document.createElement("dialog");
  view.style.cssText =
    "width:100vw;height:100dvh;max-width:none;max-height:none;padding:0;border:0;background:#030913;color:#8ff";
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:100%;height:100%;display:block";
  view.append(canvas);
  const back = document.createElement("button");
  back.className = "oc-launch";
  back.style.top = "18px";
  back.textContent = say("Retour à la carte", "Return to map");
  back.onclick = () => view.close();
  view.append(back);
  view.onkeydown = (e) => e.stopPropagation();
  document.body.append(view);
  view.showModal();
  const ctx = canvas.getContext("2d")!;
  let animation = 0,
    heading = 0;
  const stars = Array.from({ length: 460 }, () => [
    Math.random() * 2 - 1,
    Math.random() * 2 - 1,
    Math.random(),
  ]);
  view.onclose = () => {
    cancelAnimationFrame(animation);
    view.remove();
  };
  const draw = () => {
    if (!view.open || !o.ships.includes(ship) || !o.canOpen()) {
      view.close();
      return;
    }
    const w = (canvas.width = view.clientWidth),
      h = (canvas.height = view.clientHeight);
    const pos = ship.mapPosition,
      t = ship.target;
    if (t) heading = Math.atan2(t.x - pos.x, t.z - pos.z);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#010712");
    bg.addColorStop(0.55, "#18384c");
    bg.addColorStop(1, "#020b16");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#c8f3ff";
    for (const [x, y, z] of stars) {
      const depth =
        0.1 +
        ((z +
          5000 -
          (pos.x * Math.sin(heading) + pos.z * Math.cos(heading)) * 0.01) %
          1);
      ctx.fillRect(
        w / 2 + (x * w * 0.45) / depth,
        h * 0.46 + (y * h * 0.48) / depth,
        1 / depth,
        1 / depth,
      );
    }
    const plot = (
      p: { x: number; z: number },
      label: string,
      color: string,
      scale: number,
    ) => {
      const x = p.x - pos.x,
        z = p.z - pos.z,
        d = x * Math.sin(heading) + z * Math.cos(heading);
      if (d <= 0) return;
      const screen =
        w * 0.5 +
        ((x * Math.cos(heading) - z * Math.sin(heading)) * w * 0.65) / d;
      if (screen < 0 || screen > w) return;
      const r = Math.min(h * 0.23, (scale * h) / (d + 5)),
        y = h * 0.46;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(screen, y, r, 0, Math.PI * 2);
      ctx.fill();
      const shade = ctx.createRadialGradient(
        screen - r * 0.5,
        y - r * 0.5,
        0,
        screen,
        y,
        r,
      );
      shade.addColorStop(0, "#ffffff60");
      shade.addColorStop(1, "#020812dd");
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(
        label + " · " + Math.round(Math.hypot(x, z)),
        screen,
        y + r + 18,
      );
    };
    ctx.font = "14px system-ui";
    ctx.textAlign = "center";
    o.worlds
      .filter((p) => o.discovered[p.index])
      .sort(
        (a, b) =>
          Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) -
          Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z),
      )
      .forEach((p) => plot(p.pos, p.name, "#7ee3ff", 1.2));
    for (const r of o.raids)
      if (r.image.isVisible) plot(r.mapPosition, "⚠", "#ff8063", 0.28);
    ctx.fillStyle = "#091625";
    ctx.strokeStyle = "#49728a";
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * (0.5 + side * 0.38), 0);
      ctx.lineTo(w * (0.5 + side * 0.44), 0);
      ctx.lineTo(w * (0.5 + side * 0.29), h * 0.78);
      ctx.lineTo(w * (0.5 + side * 0.26), h * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    ctx.lineTo(w * 0.35, h * 0.81);
    ctx.lineTo(w * 0.65, h * 0.81);
    ctx.lineTo(w, h * 0.66);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#80f7df";
    ctx.font = "bold 17px system-ui";
    ctx.fillText("＋", w * 0.5, h * 0.46);
    ctx.fillText(
      (ship.callsign || "ORBITAL") +
        " · " +
        Math.ceil(ship.hp) +
        " HP · " +
        (t
          ? Math.ceil(Math.hypot(t.x - pos.x, t.z - pos.z)) +
            say(" unités", " units")
          : say("En station", "Idle")),
      w / 2,
      h * 0.9,
    );
    animation = requestAnimationFrame(draw);
  };
  draw();
}
