import { Image } from "@babylonjs/gui/2D/controls/image";
import { shipSprites, shipHeading } from "./shipArt";
import { routeEnds,type Expansion } from "./expansion";
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import type { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { createIcon, THEME, type IconName } from "../core/hudTheme";
import { tr } from "../core/language";
import { BASE_SCALE, formatCost } from "./config";
import { canAffordFrom, formatMs } from "./rules";
import { CIVILIZATIONS, MEGASTRUCTURE_KINDS, PROJECTS, STATION_KINDS, convoyPosition, createEmpire } from "./empire";
import type { Civilization, EmpireColony, EmpireSave, EmpireWorld, MapPoint, ProjectKind } from "./empire";
import { createButton, createSidePanel, createText } from "./ui";

interface EmpireViewOptions {
  expansion:Expansion;
  mapRoot: Container;
  interfaceRoot: AdvancedDynamicTexture;
  home: EmpireColony;
  colonies(): readonly EmpireColony[];
  canTrade(index:number):boolean;
  exchange(index:number):boolean;
  worlds(): readonly EmpireWorld[];
  eraIndex(): number;
  saved?: EmpireSave;
  onChange(): void;
  onComplete(colony: EmpireColony): void;
  scale(): number;
  canAct?(): boolean;
}
const civilizationCopy = {
  consortium: {
    name: "Consortium d’Hélice",
    strategy: "Priorité aux mondes industriels. Exporte des outils.",
    tech: "Fret modulaire",
  },
  synod: {
    name: "Synode de Véga",
    strategy: "Recherche rapide et colonies sur les mondes énergétiques.",
    tech: "Réacteurs photoniques",
  },
  dominion: {
    name: "Dominion de Khar",
    strategy: "Privilégie les mondes miniers et revendique le plus de territoire.",
    tech: "Bastions orbitaux",
  },
} as const;

const position = (control: Control, pos: MapPoint) => {
  control.leftInPixels = pos.x * BASE_SCALE;
  control.topInPixels = pos.z * BASE_SCALE;
};

export function createEmpireView(options: EmpireViewOptions) {
  const empire = createEmpire(options.saved);
  const { mapRoot, home } = options;
  const { panel, body } = createSidePanel(options.interfaceRoot, "empirePanel", "Empire galactique", 554);
  const borders = new Map<string, Ellipse>();
  const stations = new Map<string, Rectangle>();
  const convoys = new Map<string, Image>();
  const routes = new Map<string, Rectangle>();
  const hideRemoved = <T extends Control>(controls: Map<string, T>, active: ReadonlySet<string>) => {
    for (const [id, control] of controls) {
      if (active.has(id)) continue;
      control.dispose();
      controls.delete(id);
    }
  };
  const selectedColony = createButton("empireColony", "", { width: 272, height: 36 }, () => {
    const colonies = options.colonies();
    colonyIndex = (colonyIndex + 1) % Math.max(1, colonies.length);
    refreshPanel();
  });
  let colonyIndex = 0;
  const canAct = () => options.canAct?.() ?? true;
  const choice = () => options.colonies()[colonyIndex] ?? home;
  const projectNames = {
    station: "Station commerciale",
    mining: "Station minière",
    defense: "Station militaire",
    observatory: "Station de surveillance",
    swarm: "Sphère de Dyson",
    foundry: "Chantier orbital",
    gate: "Portail de saut",
  };
  const projectEffects = {
    station: "Fret automatique",
    mining: "Extrait des minéraux",
    defense: "+16 de défense",
    observatory: "+10 de portée radar",
    swarm: "Produit de l’énergie",
    foundry: "Alliages · construction de vaisseaux accélérée",
    gate: "Relie les colonies équipées",
  };
  const projectButton = (kind: ProjectKind) => createButton(`empire-${kind}`, "", { width: 272, height: PROJECTS[kind].stages === 1 ? 52 : 68, fontSize: 12 }, () => {
    if (canAct() && empire.build(choice(), kind, options.eraIndex())) options.onChange();
    refreshPanel();
  });
  let showStations = true;
  const switchProjects = createButton("empireProjectType", "", { width: 272, height: 28 }, () => {
    showStations = !showStations;
    refreshPanel();
  });
  const symbols: Record<ProjectKind, IconName> = {
    station: "cargo", mining: "minerals", defense: "shield", observatory: "radar",
    swarm: "energy", gate: "fit", foundry: "rocket",
  };
  const kinds = [...STATION_KINDS, ...MEGASTRUCTURE_KINDS];
  const builds = kinds.map((kind) => ({ kind, button: projectButton(kind) }));
  const fleet = createText("tradeStatus", "", THEME.gain, 13, 32);
  const intel = createText("empireIntel", "", THEME.text, 13, 78);
  const alienIds = Object.keys(CIVILIZATIONS) as Civilization[];
  let alienIndex = 0;
  const alienSwitch = createButton("empireContact", "", { width: 272, height: 32 }, () => {
    alienIndex = (alienIndex + 1) % Math.max(1, knownContacts().length);
    refreshPanel();
  });
  const pact = createButton("empirePact", "", { width: 272, height: 34 }, () => {
    const id = knownContacts()[alienIndex];
    if (id && options.canTrade(alienIds.indexOf(id)) && canAct() && empire.signPact(id, options.worlds(), home)) options.onChange();
    refreshPanel();
  });
  for (const control of [selectedColony, switchProjects, ...builds.map(({ button }) => button), fleet, alienSwitch, intel, pact]) body.addControl(control);

  function knownContacts() {
    const worlds = options.worlds();
    return alienIds.filter((id) => empire.contact(id, worlds));
  }

  function refreshPanel() {
    if (!panel.isVisible) return;
    const colony = choice();
    const era = options.eraIndex();
    if (selectedColony.textBlock) selectedColony.textBlock.text = `${colony.getName()}  ›`;
    if (switchProjects.textBlock) switchProjects.textBlock.text = showStations
      ? "Stations orbitales  ›" : "Mégastructures  ›";
    for (const { kind, button } of builds) {
      const item = empire.project(colony.key, kind);
      const spec = PROJECTS[kind];
      button.isVisible = showStations === (spec.stages === 1);
      button.disabledColor = "#182e43";
      button.isEnabled = canAct() && empire.canBuild(colony, kind, era);
      const complete = item?.complete ?? 0;
      const name = tr(projectNames[kind]);
      if (!button.textBlock) continue;
      if (item?.remaining) button.textBlock.text = `${name} · ${complete + 1}/${spec.stages}\n${formatMs(item.remaining * 1000)}`;
      else if (complete === spec.stages) button.textBlock.text = `${name}\n${tr(projectEffects[kind])}`;
      else if (era < spec.era) button.textBlock.text = `${name}\n${tr(`Ère requise ${spec.era + 1}`)}`;
      else if (spec.stages > 1 && !empire.hasStation(colony.key)) {
        button.textBlock.text = `${name}\n${tr("Station orbitale requise")}`;
      } else {
        button.textBlock.text = `${name} · ${complete + 1}/${spec.stages}\n${formatCost(spec.cost).map(tr).join(" · ")}\n${tr(projectEffects[kind])}`;
      }
    }
    fleet.text = `Convois commerciaux actifs · ${empire.state.convoys.length}`;
    const contacts = knownContacts();
    alienIndex = Math.min(alienIndex, Math.max(0, contacts.length - 1));
    const id = contacts[alienIndex];
    const alien = id && empire.contact(id, options.worlds());
    alienSwitch.isVisible = Boolean(alien);
    pact.isVisible = Boolean(alien);
    if (!alien || !id) {
      intel.text = "Aucune civilisation rencontrée. Explorez la carte pour établir un contact.";
      return;
    }
    const { name, tech, strategy } = civilizationCopy[id];
    if (alienSwitch.textBlock) alienSwitch.textBlock.text = `${tr(name)}  ›`;
    const knownClaims = options.worlds().filter((world) => world.visible && alien.claims.includes(world.index)).length;
    intel.text = `${tr(`${tr(tech)} · niveau ${alien.tech}`)}\n${tr(strategy)}\n${tr(`Mondes connus · ${knownClaims}`)}`;
    const price = { alloys: CIVILIZATIONS[id].price };
    const ready = empire.project(home.key, "station")?.complete === 1;
    pact.disabledColor = "#182e43";
    pact.isEnabled = options.canTrade(alienIds.indexOf(alien.id)) && canAct() && ready && !alien.pact && canAffordFrom(home.storage, price);
    if (pact.textBlock) pact.textBlock.text = alien.pact ? "Pacte commercial actif"
      : ready ? `${tr("Pacte commercial")} · ${formatCost(price).map(tr).join(" · ")}`
      : "Station commerciale requise à la capitale";
  }

  function marker(collection: Map<string, Rectangle>, id: string, icon: IconName, color: string, size: number) {
    const current = collection.get(id);
    if (current) return current;
    const control = new Rectangle(id);
    control.widthInPixels = size;
    control.heightInPixels = size;
    control.cornerRadius = size / 2;
    control.thickness = 1;
    control.color = color;
    control.background = "#101a2e";
    control.isHitTestVisible = false;
    control.zIndex = 4;
    control.addControl(createIcon(icon, color, size - 8));
    mapRoot.addControl(control);
    collection.set(id, control);
    return control;
  }

  function draw(colonies: readonly EmpireColony[], worlds: readonly EmpireWorld[]) {
    const scale = Math.max(0.02, options.scale());
    const seenBorders = new Set<string>();
    for (const border of options.expansion.borders ? empire.borders(colonies, worlds) : []) {
      seenBorders.add(border.id);
      let control = borders.get(border.id);
      if (!control) {
        control = new Ellipse(`influence-${border.id}`);
        control.isHitTestVisible = false;
        control.color = border.owner === "player" ? "#66ceeb" : CIVILIZATIONS[border.owner].color;
        control.background = `${control.color}32`;
        control.alpha = 0.6;
        control.zIndex = -1;
        mapRoot.addControl(control);
        borders.set(border.id, control);
      }
      position(control, border.pos);
      control.widthInPixels = control.heightInPixels = border.radius * BASE_SCALE * 2;
      control.thickness = 1.4 / scale;
    }
    hideRemoved(borders, seenBorders);
    const seenStations = new Set<string>();
    for (const project of empire.state.projects) {
      const colony = colonies.find((candidate) => candidate.key === project.colony);
      if (!colony) continue;
      const key = `${project.colony}-${project.kind}`;
      const angle = (kinds.indexOf(project.kind) / kinds.length) * Math.PI * 2 - Math.PI / 4;
      seenStations.add(key);
      const icon = marker(stations, key, symbols[project.kind], PROJECTS[project.kind].stages === 1 ? "#80ead8" : "#ffe097", 23);
      icon.alpha = project.remaining ? 0.55 : 1;
      icon.scaleX = icon.scaleY = 1 / scale;
      const radius = 43 / (scale * BASE_SCALE);
      position(icon, { x: colony.mapPosition.x + Math.cos(angle) * radius, z: colony.mapPosition.z + Math.sin(angle) * radius });
    }
    options.expansion.forts.forEach((point,i)=>{
      const id="fort-"+i;
      seenStations.add(id);
      const control=marker(stations,id,"shield","#ffc75d",32);
      control.scaleX=control.scaleY=1/scale;
      position(control,point);
    });
    options.expansion.routes.forEach(({den},i)=>{
      if(!den)return;
      const id="pirate-"+i;
      seenStations.add(id);
      const icon=marker(stations,id,"shield","#ff6659",31);
      icon.scaleX=icon.scaleY=1/scale;
      position(icon,den);
    });
    hideRemoved(stations, seenStations);
    const seenConvoys = new Set<string>();
    const merchants=options.expansion.routes.flatMap((route,i)=>{
      const {start,end}=routeEnds(route,colonies);
      if(!start||!end)return [];
      return [{route:"merchant-"+i,from:start.mapPosition,to:end.key,travel:route.progress,duration:1,
        amount:route.amount,resource:route.goods}];
    });
    for (const convoy of [...empire.state.convoys,...merchants]) {
      const destination = colonies.find((colony) => colony.key === convoy.to)?.mapPosition;
      if (!destination) continue;
      seenConvoys.add(convoy.route);
      const color = CIVILIZATIONS[convoy.route as Civilization]?.color ?? "#77e4bd";
      let icon=convoys.get(convoy.route);
      if(!icon){
        icon=new Image(convoy.route,shipSprites("cargo").hull);
        icon.isHitTestVisible=false;
        icon.widthInPixels=icon.heightInPixels=32;icon.zIndex=5;
        mapRoot.addControl(icon);convoys.set(convoy.route,icon);
      }
      icon.rotation=shipHeading(convoy.from.x,convoy.from.z,destination)??0;
      icon.alpha=convoy.amount?1:.58;
      icon.scaleX = icon.scaleY = 1 / scale;
      position(icon, convoyPosition(convoy, destination));
      let route = routes.get(convoy.route);
      if (!route) {
        route = new Rectangle(`route-${convoy.route}`);
        route.thickness = 0;
        route.background = color;
        route.alpha = 0.55;
        route.isHitTestVisible = false;
        mapRoot.addControl(route);
        routes.set(convoy.route, route);
      }
      const dx = destination.x - convoy.from.x;
      const dz = destination.z - convoy.from.z;
      route.rotation = Math.atan2(dz, dx);
      route.widthInPixels = Math.hypot(dx, dz) * BASE_SCALE;
      route.heightInPixels = 1 / scale;
      position(route, { x: (convoy.from.x + destination.x) / 2, z: (convoy.from.z + destination.z) / 2 });
    }
    hideRemoved(convoys, seenConvoys);
    hideRemoved(routes, seenConvoys);
  }

  let redraw = 0;
  return {
    panel,
    open: () => { panel.isVisible = true; refreshPanel(); },
    pact:(i:number)=>options.canTrade(i)&&empire.signPact(empire.state.aliens[i].id,options.worlds(),home),
    save: empire.save,
    state: empire.state,
    isClaimed: empire.isClaimed,
    surveillanceRange: empire.surveillanceRange,
    defensePower: empire.defensePower,
    shipTimeFactor: empire.shipTimeFactor,
    portalArrival: (from: MapPoint, to: MapPoint) => empire.portalArrival(from, to, options.colonies()),
    update(dt: number) {
      const colonies = options.colonies();
      const worlds = options.worlds();
      const completing = empire.state.projects.filter(item => item.remaining > 0 && item.remaining <= dt);
      empire.update(dt, options.eraIndex(), home, colonies, worlds, options.exchange);
      for (const project of completing) {
        const colony = colonies.find(item => item.key === project.colony);
        if (colony && project.remaining === 0) options.onComplete(colony);
      }
      draw(colonies, worlds);
      redraw += dt;
      if (redraw >= 0.25) {
        redraw = 0;
        refreshPanel();
      }
    },
  };
}
