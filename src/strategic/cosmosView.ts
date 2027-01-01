import { isEnglish } from "../core/language";
import {
  ancient,
  orbit,
  primitive,
  type Cosmos,
  type Policy,
  type Point,
} from "./cosmos";
import { nearestSun, systems } from "./frontiers";
import type { SolarBody } from "./types";
const msg = (fr: string, en: string) => (isEnglish() ? en : fr);
export interface CosmicOps {
  bodies: SolarBody[];
  clock(): number;
  decide(id: number, choice: Policy | "archive"): boolean;
  available(id: number): boolean;
  clouds: Point[];
}
export function cosmosPanel(
  o: CosmicOps,
  state: Cosmos,
  visible: boolean[],
  sunIndex: number,
  row: (name: string, description?: string) => HTMLElement,
  action: (
    parent: HTMLElement,
    label: string,
    cb: () => unknown,
    enabled?: boolean,
  ) => unknown,
  focus: (point: Point) => void,
) {
  const sun = systems[sunIndex];
  const seen = o.bodies
    .map((body, id) => ({ body, id }))
    .filter(
      ({ body, id }) =>
        visible[id] && !body.mineable && nearestSun(body.pos) === sun,
    );
  const line = row(
    sun.name + " · " + msg("Orrerie", "Orrery"),
    msg(
      "Simulation des orbites connues en temps accéléré. Les coordonnées tactiques restent fixes.",
      "Known orbits at accelerated speed. Tactical coordinates stay fixed.",
    ),
  );
  const chart = document.createElement("canvas");
  chart.width = 700;
  chart.height = 255;
  chart.style.cssText =
    "width:100%;background:radial-gradient(ellipse at center,#0f2b3a,#060e1c);border-radius:14px;";
  line.append(chart);
  const ctx = chart.getContext("2d")!;
  const major = seen.filter((p) => p.body.kind === "planet"),
    minor = seen.filter((p) => p.body.kind === "moon");
  const draw = () => {
    if (!chart.isConnected) return;
    const time = o.clock() / 1000;
    ctx.clearRect(0, 0, 700, 255);
    function dot(p: Point, r: number, color: string) {
      ctx.beginPath();
      ctx.arc(p.x, p.z, r, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    }
    const center = { x: 350, z: 127 };
    ctx.shadowColor = "#fbbe57";
    ctx.shadowBlur = 25;
    dot(center, 10, "#ffe597");
    ctx.shadowBlur = 0;
    const worlds = major.length ? major : minor;
    worlds.forEach(({ id, body }, i) => {
      const radius = 32 + (145 * (i + 1)) / worlds.length;
      ctx.beginPath();
      ctx.ellipse(center.x, center.z, radius, radius * 0.65, 0, 0, 2 * Math.PI);
      ctx.strokeStyle = "#74f6db40";
      ctx.stroke();
      const p = orbit(center, radius, id, time);
      dot(p, major.length ? 5 : 3, "#78e0ed");
      if (major.length)
        minor.forEach(({ id: k }, j) => {
          if (j % major.length === i)
            dot(
              orbit(p, 10 + 3 * Math.floor(j / major.length), k, time * 3),
              2,
              "#e0d6ba",
            );
        });
      ctx.font = "12px system-ui";
      ctx.fillStyle = "#d5f9ff";
      if (worlds.length < 9 || i % 2 === 0)
        ctx.fillText(body.name.split(" ")[0], p.x + 7, p.z - 4);
    });
    requestAnimationFrame(draw);
  };
  draw();
  const center = msg("Centrer", "Center");
  for (const id of state.clouds) {
    const cloud = o.clouds[id];
    if (!cloud || nearestSun(cloud) !== sun) continue;
    action(
      row(
        msg("Nébuleuse tactique", "Tactical nebula"),
        msg(
          "Rayon 12 · les chasseurs dissimulés prennent les raids en embuscade et subissent 50 % de dégâts en moins.",
          "Radius 12 · concealed fighters ambush raids and take 50% less damage.",
        ),
      ),
      center,
      () => focus(cloud),
    );
  }
  const lore = [
    msg(
      "I · Les Nacres avaient bâti des cités entre les étoiles.",
      "I · The Nacre built their cities between the stars.",
    ),
    msg(
      "II · Un réseau de portes a propagé une tempête à travers leurs mondes.",
      "II · A gate network spread a storm through their worlds.",
    ),
    msg(
      "III · Leur dernier convoi a laissé le plan des habitats. Archives complètes · +500 CR.",
      "III · Their final convoy left habitat blueprints. Complete archives · +500 CR.",
    ),
  ];
  row(
    msg("Mémoire des Nacres", "Nacre memory") +
      " · " +
      state.ruins.length +
      "/3",
    msg(
      "Approchez un vaisseau à moins de 5 unités des ruines, puis analysez le site.",
      "Move a ship within 5 units of ruins, then analyze the site.",
    ),
  );
  state.ruins.forEach((id, i) => row(o.bodies[id]?.name ?? "—", lore[i]));
  const names = {
    protect: msg("Protéger", "Protect"),
    teach: msg("Développer", "Develop"),
    conquer: msg("Conquérir", "Conquer"),
    machine: msg("Monde mécanique", "Machine world"),
    habitat: msg("Habitat orbital", "Orbital habitat"),
  };
  for (const { body, id } of seen) {
    if (ancient(id) && state.ruins.length < 3 && !state.ruins.includes(id)) {
      const r = row(
        body.name,
        msg("Ruines · +1 fragment", "Ruins · +1 fragment"),
      );
      action(r, center, () => focus(body.pos));
      action(r, msg("Analyser", "Analyze"), () => o.decide(id, "archive"));
    }
    const policy = state.settlements[id];
    if (policy) {
      action(row(body.name, names[policy]), center, () => focus(body.pos));
      continue;
    }
    if (!o.available(id)) continue;
    if (primitive(id)) {
      const r = row(
        body.name,
        msg(
          "Civilisation primitive · protection +5 CR par cycle, développement 150 outils puis +10 CR par cycle, conquête avec deux combattants à moins de 6 unités et −10 moral.",
          "Primitive society · protection +5 CR per cycle, development costs 150 tools for +10 CR per cycle, conquest requires two fighters within 6 units and costs 10 morale.",
        ),
      );
      action(r, center, () => focus(body.pos));
      for (const p of ["protect", "teach", "conquer"] as const)
        action(r, names[p], () => o.decide(id, p));
    } else if (body.kind === "moon") {
      const r = row(
        body.name,
        msg(
          "Ère coloniale · transformer une lune pour 600 CR et 250 alliages. Industrie ou habitat de 50 places.",
          "Colonial era · convert a moon for 600 CR and 250 alloys. Industry or housing for 50 people.",
        ),
      );
      action(r, center, () => focus(body.pos));
      for (const p of ["machine", "habitat"] as const)
        action(r, names[p], () => o.decide(id, p));
    }
  }
}
