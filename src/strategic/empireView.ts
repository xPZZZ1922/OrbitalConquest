import { Image } from "@babylonjs/gui/2D/controls/image";
import { shipSprites, shipHeading } from "./shipArt";
import { routeEnds,type Expansion } from "./expansion";
import type { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import type { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { createIcon, THEME, type IconName } from "../core/hudTheme";
import { isEnglish, tr } from "../core/language";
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

type StationKind = typeof STATION_KINDS[number];

/** Isometric hulls are drawn at the same scale as the map's ship sprites. */
function stationSprite(kind:StationKind){
  const hull={
    station:'<ellipse cx="32" cy="37" rx="24" ry="12" fill="#293847" stroke="#b48354" stroke-width="5"/><ellipse cx="32" cy="33" rx="24" ry="12" fill="none" stroke="#ffd090" stroke-width="4"/><path d="M8 26l24 9 23-12M32 32v16" fill="none" stroke="#c4cccf" stroke-width="4"/><path d="M24 32V21l9-5 8 5v11l-8 5z" fill="#94a5aa"/><path d="M25 21l8-5 8 5-8 5z" fill="#fff0c5"/><path d="M5 32v-8m52 4v-8M31 15V7" stroke="#f9cc72" stroke-width="2"/>',
    defense:'<path d="M7 40l10-20 13 2 17-11 1 17 11 8-19 7-12 12-6-15z" fill="#8298a4" stroke="#253346" stroke-width="2"/><path d="M7 40l20-8 3-10 8 13 21 1-19 7-12 12-1-18z" fill="#435767"/><g fill="#b8c8cb" stroke="#303b4b" stroke-width="2"><circle cx="19" cy="31" r="5"/><circle cx="44" cy="28" r="5"/><circle cx="31" cy="43" r="5"/></g><path d="M17 30l-7-9m32 5 5-12M29 42l-6-9" stroke="#ffa387" stroke-width="3"/><circle cx="32" cy="30" r="4" fill="#ff8968"/>',
    observatory:'<path d="M5 39l19-8 7 5L9 47zm34-14 17-8 6 6-18 8z" fill="#547ec6" stroke="#b7d7ff" stroke-width="1.6"/><path d="M12 37l4 6m1-9 4 7m26-18 5 5m0-8 5 6" stroke="#bdc6ff"/><path d="M24 33l12-6 8 7-11 9-9-4z" fill="#adc1cf"/><path d="M31 34L25 19m-9-3 23-5c1 10-12 19-23 5z" fill="#d2e9e9" stroke="#5c8193" stroke-width="2"/><path d="M18 15l10-9 8 6m-8-6 1 11" fill="none" stroke="#9df5f0" stroke-width="2"/><circle cx="28" cy="6" r="2" fill="#e8ffff"/>',
    mining:'<path d="M9 26l15-8 19 6 10 10-21 12-18-7z" fill="#879198" stroke="#293444" stroke-width="2"/><path d="M9 26l22 8 22-9v9L32 46l-18-7z" fill="#536270"/><path d="M19 18v-6l17-5 3 28m-4-24-15 9m2-4 10 9" fill="none" stroke="#ffc476" stroke-width="3"/><path d="M16 36v12m9-9v13m17-13v9" stroke="#eac28c" stroke-width="3"/>',
  }[kind];
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'+hull+'</svg>');
}

export function createEmpireView(options: EmpireViewOptions) {
  const empire = createEmpire(options.saved);
  const { mapRoot, home } = options;
  const { panel, body } = createSidePanel(options.interfaceRoot, "empirePanel", "Empire galactique", 554);
  const borders = new Map<string, Ellipse>();
  const stations = new Map<string, Rectangle>();
  const orbiters = new Map<string, Image>();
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
    observatory: isEnglish() ? "Science station" : "Station scientifique",
    swarm: "Sphère de Dyson",
    foundry: "Chantier orbital",
    gate: "Portail de saut",
  };
  const projectEffects = {
    station: "Fret automatique",
    mining: "Extrait des minéraux",
    defense: "+16 de défense",
    observatory: isEnglish() ? "Radar +10 · research time −5% (max. −20%)" : "Radar +10 · temps de recherche −5 % (max. −20 %)",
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

  function open(key?:string){
    if(key){
      const index=options.colonies().findIndex(colony=>colony.key===key);
      if(index>=0)colonyIndex=index;
      showStations=true;
    }
    panel.isVisible=true;refreshPanel();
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
    const seenOrbiters = new Set<string>();
    for (const project of empire.state.projects) {
      const colony = colonies.find((candidate) => candidate.key === project.colony);
      if (!colony) continue;
      const key = `${project.colony}-${project.kind}`;
      const angle = (kinds.indexOf(project.kind) / kinds.length) * Math.PI * 2 - Math.PI / 4;
      if((STATION_KINDS as readonly ProjectKind[]).includes(project.kind)){
        const kind=project.kind as StationKind;
        seenOrbiters.add(key);
        let hull=orbiters.get(key);
        if(!hull){
          hull=new Image("orbital-"+key,stationSprite(kind));
          hull.widthInPixels=hull.heightInPixels=34;
          hull.isPointerBlocker=true;
          hull.onPointerClickObservable.add(()=>open(colony.key));
          mapRoot.addControl(hull);orbiters.set(key,hull);
        }
        const phase=orbitalSeconds*.12+STATION_KINDS.indexOf(kind)*Math.PI/2+colony.mapPosition.x*.13;
        const radius=Math.max(36/scale,48);
        hull.alpha=project.remaining?.valueOf()? .38+.14*Math.sin(orbitalSeconds*3):1;
        hull.scaleX=hull.scaleY=1/scale;
        hull.zIndex=Math.sin(phase)>0?5:3;
        position(hull,{x:colony.mapPosition.x+radius*Math.cos(phase)/BASE_SCALE,
          z:colony.mapPosition.z+radius*.73*Math.sin(phase)/BASE_SCALE});
        continue;
      }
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
    hideRemoved(orbiters,seenOrbiters);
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

  let redraw = 0, orbitalSeconds=0;
  return {
    panel,
    open,
    pact:(i:number)=>options.canTrade(i)&&empire.signPact(empire.state.aliens[i].id,options.worlds(),home),
    save: empire.save,
    state: empire.state,
    isClaimed: empire.isClaimed,
    surveillanceRange: empire.surveillanceRange,
    defensePower: empire.defensePower,
    shipTimeFactor: empire.shipTimeFactor,
    researchTimeFactor: ()=>empire.researchTimeFactor(options.colonies()),
    portalArrival: (from: MapPoint, to: MapPoint) => empire.portalArrival(from, to, options.colonies()),
    update(dt: number) {
      orbitalSeconds=(orbitalSeconds+dt)%(Math.PI*2/.12);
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
