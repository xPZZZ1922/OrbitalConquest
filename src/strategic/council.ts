import { attitude, federationActive, members, ransomFor, takePrisoner, FEDERATION_COST, GUARD_DURATION, SECRET_SITES } from "./intrigue";
import { bond, reputation, submitEmpire, vote } from "./assembly";
import {
  town,
  staffed,
  regionOf,
  serviceCost,
  buildService,
} from "./districts";
import { life, embark, productivity } from "./colonyLife";
import { isEnglish } from "../core/language";
import { historyList, rewind } from "./archives";
import { CIVILIZATIONS } from "./empire";
import { FORMATIONS } from "./fleetTactics";
import { sector, routeEnds, type Expansion, type Goods } from "./expansion";
import "./council.css";
import { tr } from "../core/language";
import type { CombatShip, DevelopTarget, AiRaider } from "./types";
import type { EmpireSave } from "./empire";
import {
  systems,
  branches,
  effects,
  resources,
  quote,
  trade,
  learn,
  hasTech,
  rank,
  type Frontiers,
} from "./frontiers";

export const palette = [
  "#74f6db",
  "#ffc95a",
  "#ff8290",
  "#ac9eff",
  "#68bcff",
  "#f5f5ff",
];
export const emblems = ["✦", "♜", "⚡", "☉"];
export const events = [
  "Accalmie",
  "Tempête solaire",
  "Pluie de météorites",
  "Supernova",
  "Perturbations électromagnétiques",
];
export const boardKey = "orbitalConquest.survivalScores";
interface World {
  index: number;
  name: string;
  pos: { x: number; z: number };
  colonized: boolean;
}
import { marketPressure, isBlockaded, removeLine } from "./shipping";
import { cosmosPanel, type CosmicOps } from "./cosmosView";
import { outfitPanel } from "./armadaView";
interface Ops {
  firePrototype(ship: CombatShip, index: number): boolean;
  cosmic: CosmicOps;
  wreckAvailable(): boolean;
  archives():number;
  territory(id: number): boolean;
  commission(): boolean;
  deploy(titan: CombatShip): boolean;
  hunt(r: Expansion["routes"][number]): boolean;
  escort(): void;
  rescue(c: DevelopTarget): void;
  extra: Expansion;
  checkpoint(): boolean;
  goals(): [string, string][];
  visit(c: DevelopTarget, mode?: "ship" | "wreck" | "armory"): void;
  sortie(c: DevelopTarget, kind: "landing" | "mining" | "eva"): void;
  stations(c: DevelopTarget): void;
  escortFleet(): void;
  fort(): boolean;
  pact(i: number): boolean;
  recall(id: number): void;
  liberate(c: DevelopTarget): boolean;
  board(): boolean;
  state: Frontiers;
  empire: EmpireSave;
  home: DevelopTarget;
  colonies: DevelopTarget[];
  worlds: World[];
  ships: CombatShip[];
  discovered: boolean[];
  raids: AiRaider[];
  charted(i: number): boolean;
  canOpen(): boolean;
  era(): number;
  save(): void;
  select(): CombatShip[];
  travel(i: number): boolean;
  focus(x: number, z: number, scale: number): void;
  attack(i: number, land: boolean): boolean;
  battle(raid: AiRaider): void;
  launch(): void;
  ability(ship: CombatShip): boolean;
  theater(text: string): void;
}
export function council(o: Ops) {
  const s = o.state;
  const tabs = [
    "Galaxie",
    "Recherche",
    "Société",
    "Marché",
    "Diplomatie",
    "Colonies",
    "Armée",
    "Identité",
    "Survie",
    "Commerce",
    "Mondes",
    "Flottes",
    "Opérations",
    "Archives",
  ];
  const root = document.createElement("dialog");
  root.className = "oc-council";
  const launch = document.createElement("button");
  launch.className = "oc-launch";
  launch.hidden = true;
  document.body.append(root, launch);
  let from = 0,
    to = 1,
    outbound = 0,
    inbound = 0,
    size = 1,
    flag = 0,
    leader = 1,
    form = 1;
  let orbitIndex = 0;
  let tab = 0,
    world = 0,
    shipIndex = 0,
    player = 0;
  const make = (parent: HTMLElement, tag: string, text = "", cls = "") => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = cls;
    parent.append(el);
    return el;
  };
  const head = make(root, "header");
  const title = make(head, "strong");
  const balance = make(head, "span");
  const close = make(head, "button", "×");
  close.onclick = () => root.close();
  const nav = make(root, "nav"),
    content = make(root, "main"),
    note = make(root, "footer");
  function action(
    parent: HTMLElement,
    label: string,
    fn: () => unknown,
    enabled = true,
    active = false,
  ) {
    const b = document.createElement("button");
    b.textContent = label;
    b.disabled = !enabled;
    if (active) b.className = "active";
    b.onclick = () => {
      const result = fn();
      if (result === false) {
        note.textContent = tr("Conditions non remplies ou stock insuffisant.");
        return;
      }
      o.save();
      if (root.open) render();
    };
    parent.append(b);
    return b;
  }
  function row(label: string, detail = "") {
    const r = make(content, "article");
    const text = make(r, "div");
    make(text, "b", label);
    if (detail) make(text, "small", detail);
    return r;
  }
  function spend(n: number, run: () => void) {
    if (s.credits < n) return false;
    s.credits -= n;
    run();
    return true;
  }
  const stats = () => {
    balance.textContent =
      Math.floor(s.credits) +
      " CR   ·   " +
      tr("Moral") +
      " " +
      s.morale +
      "%   ·   " +
      tr(events[s.event]);
  };
  const refreshTitle = () => {
    launch.textContent = emblems[s.emblem] + "  " + tr("Conseil") + "   [B]";
    launch.style.color = palette[s.color];
    title.textContent = "";
    make(title, "span", emblems[s.emblem], "oc-flag oc-flag-" + s.flag);
    title.append(document.createTextNode(s.banner));
    root.style.setProperty("--accent", palette[s.color]);
  };
  function render() {
    nav.replaceChildren();
    content.replaceChildren();
    refreshTitle();
    stats();
    if(matchMedia("(pointer: coarse)").matches){
      const select=make(nav,"select") as HTMLSelectElement;
      select.ariaLabel=isEnglish()?"Council":"Conseil";
      for(const [fr,en,ids] of [
        ["Empire","Empire",[0,5,10,9,3]],["Conseil","Council",[1,2,4]],
        ["Opérations","Operations",[6,11,12,8]],["Partie","Game",[7,13]]
      ] as const){
        const group=document.createElement("optgroup");
        group.label=isEnglish()?en:fr;
        for(const i of ids)group.append(new Option(tr(tabs[i]),String(i),false,i===tab));
        select.append(group);
      }
      select.onchange=()=>{tab=Number(select.value);content.scrollTop=0;render()};
    }else tabs.forEach((name, i) =>
      action(
        nav,
        tr(name),
        () => {
          tab = i;
          content.scrollTop = 0;
        },
        true,
        i === tab,
      ),
    );
    const home = o.home;
    note.textContent = resources
      .map(
        (r, i) =>
          tr(["Minerais", "Énergie", "Outils", "Alliages"][i]) +
          " " +
          Math.floor(home.storage[r]),
      )
      .join("    ·    ");
    const colony = o.colonies[world] ?? home;
    const selected = o.select();
    const ships = selected.length ? selected : o.ships;
    const ship = ships[shipIndex % ships.length];
    const names = ["Consortium d’Hélice", "Synode de Véga", "Dominion de Khar"];
    const chooseColony = () =>
      action(
        row(colony.getName(), tr("Administration locale")),
        tr("Colonie suivante") + " ›",
        () => {
          world = (world + 1) % o.colonies.length;
        },
      );
    const ex = o.extra;
    const here = sector(ex, colony.key);
    const good = (key: Goods | null) =>
      key
        ? tr(
            ["Minerais", "Énergie", "Outils", "Alliages"][
              resources.indexOf(key)
            ],
          )
        : tr("À vide");
    const choose = (
      parent: HTMLElement,
      labels: string[],
      value: number,
      change: (v: number) => void,
    ) => {
      const el = document.createElement("select");
      labels.forEach((label, i) => el.add(new Option(label, String(i))));
      el.selectedIndex = value;
      el.onchange = () => {
        change(el.selectedIndex);
        render();
      };
      parent.append(el);
    };
    if (tab === 9) {
      const ports = o.colonies.map((p) => p.getName());
      row(
        tr("Lignes régulières"),
        tr(
          "Un marchand par ligne · réserve au départ de 20 unités · attente en cas de soute pleine.",
        ),
      );
      if (ports.length > 1) {
        const a = row(tr("Départ et fret"));
        choose(a, ports, from, (n) => (from = n));
        choose(a, resources.map(good), outbound, (n) => (outbound = n));
        const b = row(tr("Destination et retour"));
        choose(b, ports, to, (n) => (to = n));
        choose(
          b,
          [null, ...resources].map(good),
          inbound,
          (n) => (inbound = n),
        );
        const c = row(tr("Capacité de soute"));
        choose(c, ["20", "50", "100"], size, (n) => (size = n));
        const price = [60, 110, 180][size];
        action(
          c,
          tr("Affréter") + " · " + price + " CR",
          () =>
            spend(price, () => {
              ex.routes.push({
                from: o.colonies[from].key,
                to: o.colonies[to].key,
                goods: resources[outbound],
                back: inbound ? resources[inbound - 1] : null,
                load: [20, 50, 100][size],
                amount: 0,
                progress: 0,
                returning: false,
                delivered: 0,
                paused: false,
              });
            }),
          from !== to && o.era() >= 4 && ex.routes.length < 12,
        );
      } else row(tr("Fondez une deuxième colonie pour affréter un marchand."));
      ex.routes.forEach((r, i) => {
        const { start, end, resource } = routeEnds(r, o.colonies);
        if (!start || !end) return;
        const line = row(
          "M-" + (i + 1) + "   " + start.getName() + " → " + end.getName(),
          good(resource) +
            " " +
            r.amount +
            "/" +
            r.load +
            " · " +
            Math.floor(100 * r.progress) +
            " % · " +
            tr("Livré") +
            " " +
            r.delivered,
        );
        action(line, r.paused ? tr("Reprendre") : tr("Pause"), () => {
          r.paused = !r.paused;
        });
        action(line, tr("Suivre"), () => {
          const a = start.mapPosition,
            b = end.mapPosition;
          o.focus(
            a.x + (b.x - a.x) * r.progress,
            a.z + (b.z - a.z) * r.progress,
            1,
          );
          root.close();
        });
        action(
          line,
          "×",
          () => removeLine(ex.routes, o.ships, i),
          !r.amount && !r.den,
        );
        const assigned = o.ships.filter((u) => u.escort === i);
        const escort = row(
          tr("Escorte") + " · " + assigned.length,
          tr(
            "Sélectionnez les chasseurs sur la carte. Une escorte ralentit le convoi.",
          ),
        );
        action(
          escort,
          tr("Affecter"),
          () => {
            o.escort();
            for (const u of selected) u.escort = i;
          },
          !!selected.length,
        );
        action(
          escort,
          tr("Rappeler"),
          () => {
            for (const u of assigned) {
              delete u.escort;
              u.target = null;
            }
          },
          !!assigned.length,
        );
        if (r.den) {
          const d = r.den;
          const camp = row(
            tr("Repaire pirate") +
              " · " +
              (d.warning
                ? Math.ceil(d.warning) + " s"
                : d.stolen + " " + tr("Unités volées")),
            tr(
              "Détruisez le repaire avec deux combattants à moins de 7 unités.",
            ),
          );
          action(camp, tr("Centrer"), () => {
            o.focus(d.x, d.z, 1);
            root.close();
          });
          action(
            camp,
            tr("Attaquer") + " · +150 CR",
            () => o.hunt(r),
            !d.warning,
          );
        }
      });
      row(
        tr("Commerce extérieur"),
        tr(
          "Explorez un monde habité puis signez un pacte. Une station commerciale est requise à la capitale.",
        ),
      );
      o.empire.aliens.forEach((a, i) => {
        if (!a.claims.some((id) => o.discovered[id])) return;
        const spec = CIVILIZATIONS[a.id];
        const line = row(
          tr(names[i]),
          good(spec.export) + " · " + (10 + a.tech * 3),
        );
        if (!a.pact)
          action(
            line,
            tr("Signer") + " · " + spec.price + " " + tr("Alliages"),
            () => o.pact(i),
            !a.embargo && ![2, 3].includes(s.relations[i]),
          );
        else {
          const dest = o.colonies.findIndex((p) => p.key === a.port);
          choose(line, ports, Math.max(0, dest), (n) => {
            a.port = o.colonies[n].key;
            o.save();
          });
          action(line, tr("Suspendre le pacte"), () => {
            a.pact = false;
          });
        }
      });
    }
    if (tab === 10) {
      chooseColony();
      const text = (fr: string, en: string) => (isEnglish() ? en : fr);
      const citizen = life(ex, colony.key);
      const district = town(ex.regions, colony);
      const system = regionOf(colony);
      const seat = ex.regions.seats[system];
      const used = staffed(district);
      const open = !ex.sectors[colony.key]?.occupied;
      const capital = row(
        text("Capitale régionale", "Regional capital") +
          " · " +
          (o.colonies.find((c) => c.key === seat)?.getName() ?? "—"),
        text(
          "+10 % de minerais, outils et alliages dans tout le système. Une seule capitale par étoile.",
          "+10% minerals, tools and alloys throughout the system. One capital per star.",
        ),
      );
      action(
        capital,
        seat === colony.key
          ? "✓"
          : text("Désigner · 300 CR", "Designate · 300 CR"),
        () =>
          spend(300, () => {
            ex.regions.seats[system] = colony.key;
          }),
        open && seat !== colony.key,
        seat === colony.key,
      );
      row(
        text("Affectations", "Assignments") +
          " · " +
          used +
          " / " +
          Math.floor(colony.population),
        text(
          "Les départs réduisent les effectifs. Recherche plafonnée à −30 % par monde et −40 % dans l’empire.",
          "Departures reduce staff. Research capped at −30% per world and −40% across the empire.",
        ),
      );
      const jobs = [
        text("Mineurs · +5 % de minerais", "Miners · +5% minerals"),
        text(
          "Ouvriers · +5 % outils et alliages",
          "Workers · +5% tools and alloys",
        ),
        text(
          "Chercheurs · −2 % durée de recherche",
          "Scientists · −2% research time",
        ),
        text("Soldats · +2 défense", "Soldiers · +2 defense"),
      ];
      jobs.forEach((label, i) => {
        const line = row(label + " × " + district.jobs[i]);
        action(
          line,
          "−",
          () => district.jobs[i]--,
          open && district.jobs[i] > 0,
        );
        action(
          line,
          "+",
          () => district.jobs[i]++,
          open &&
            used < Math.floor(colony.population) &&
            district.jobs[i] <
              (i === 3 ? 20 : i === 2 && district.services & 2 ? 10 : 15),
        );
      });
      const services = [
        text("Hôpital · croissance +40 %", "Hospital · growth +40%"),
        text("Université · recherche −10 %", "University · research −10%"),
        text(
          "Centre commercial · +5 CR / 10 s",
          "Shopping center · +5 CR / 10 s",
        ),
        text(
          "Spatioport · construction navale −25 %",
          "Spaceport · ship construction −25%",
        ),
        text(
          "Maintenance · réparation gratuite d’un bâtiment / 60 s",
          "Maintenance · one free building repair / 60 s",
        ),
      ];
      services.forEach((label, i) => {
        const built = !!(district.services & (1 << i));
        action(
          row(label),
          built
            ? "✓"
            : text("Construire", "Build") + " · " + serviceCost[i] + " CR",
          () => buildService(district, i, s),
          open && !built,
          built,
        );
      });
      row(
        text("Bonheur", "Happiness") +
          " " +
          Math.round(citizen.happiness) +
          " %",
        text("Productivité", "Productivity") +
          " " +
          Math.round(productivity(citizen) * 100) +
          " % · " +
          (citizen.happiness < 20
            ? text("Révolte", "Revolt")
            : citizen.happiness < 40
              ? text("Grève", "Strike")
              : text("Stable", "Stable")),
      );
      action(
        row(text("Festival · 100 CR", "Festival · 100 CR")),
        text("Organiser", "Organize"),
        () =>
          spend(100, () => {
            citizen.festival = 120;
            citizen.happiness = Math.min(100, citizen.happiness + 15);
          }),
        citizen.festival === 0,
      );
      if (citizen.disaster)
        action(
          row(
            [
              text("Météorite", "Meteor"),
              text("Séisme", "Earthquake"),
              text("Éruption", "Eruption"),
            ][citizen.kind],
          ),
          text("Mission de secours", "Rescue mission"),
          () => {
            root.close();
            o.rescue(colony);
          },
        );
      for (const destination of o.colonies.filter((p) => p !== colony))
        action(
          row(text("Migration vers ", "Migration to ") + destination.getName()),
          text("Embarquer jusqu’à 10 citoyens", "Embark up to 10 citizens"),
          () => embark(ex, colony, destination),
          colony.population > 5 &&
            destination.population < destination.populationCap,
        );
      for (const ship of ex.passengers)
        row(
          text("Transport de passagers", "Passenger transport") +
            " · " +
            ship.people +
            " · " +
            Math.floor(ship.progress * 100) +
            " %",
          (o.colonies.find((p) => p.key === ship.from)?.getName() ??
            ship.from) +
            " → " +
            (o.colonies.find((p) => p.key === ship.to)?.getName() ?? ship.to),
        );
      const label = (fr: string, en: string) =>
        localStorage.getItem("orbitalConquest.language") === "en" ? en : fr;
      action(
        row(
          label("Intérieur du vaisseau", "Ship interior"),
          label(
            "Cockpit, armurerie, hangar et équipage.",
            "Cockpit, armory, hangar and crew.",
          ),
        ),
        label("Embarquer", "Board"),
        () => {
          root.close();
          o.visit(colony, "ship");
        },
        o.ships.length > 0,
      );
      row(tr("Archives antiques")+" · "+o.archives()+"/4",tr("Durée des recherches")+" −"+o.archives()*5+" %");
      action(row(label("Équipement", "Equipment"), label("Armes des missions au sol", "Ground mission weapons")), tr("Armurerie"), () => { root.close(); o.visit(colony, "armory"); });
      action(
        row(
          label("Épave à explorer", "Wreck salvage mission"),
          here.salvaged
            ? tr("Approchez une épave avec un combattant à moins de 10 unités.")
            : tr("Rétablissez le courant puis récupérez les données."),
        ),
        label("Explorer", "Explore"),
        () => {
          root.close();
          o.visit(colony, "wreck");
        },
        !here.salvaged || o.wreckAvailable(),
      );
      if (here.occupied) {
        action(
          row(
            tr("Occupation ennemie"),
            tr("Approchez un transport de troupes à moins de 6 unités."),
          ),
          tr("Libérer"),
          () => o.liberate(colony),
        );
        return;
      }
      action(
        row(
          tr("Visite de la colonie"),
          tr("Explorez vos bâtiments à pied ou en véhicule."),
        ),
        tr("Atterrir"),
        () => {
          root.close();
          o.visit(colony);
        },
      );
      const terra = row(
        tr("Terraformage") + " " + here.terraform + "/3",
        tr("Production +10 % par étape · neutralisation du malus au niveau 3."),
      );
      action(
        terra,
        "+1 · 250 CR",
        () => spend(250, () => here.terraform++),
        !!colony.biome && here.terraform < 3 && o.era() >= 4,
      );
      const focus = row(
        tr("Vocation · 100 CR"),
        tr("Une seule spécialisation active par monde."),
      );
      [
        "Industrie +50 %",
        "Défense +18",
        "Science −20 %",
        "Croissance ×2",
      ].forEach((n, i) =>
        action(
          focus,
          tr(n),
          () => spend(100, () => (here.focus = i + 1)),
          here.focus !== i + 1,
          here.focus === i + 1,
        ),
      );
      const wonder = row(
        tr("Merveille unique · 1 500 CR"),
        tr("Dès l’ère coloniale · une par monde."),
      );
      [
        "Sphère de Dyson · +40 énergie",
        "Anneau habitable · +50 citoyens",
      ].forEach((n, i) =>
        action(
          wonder,
          tr(n),
          () =>
            spend(1500, () => {
              here.wonder = i + 1;
              if (i === 1) colony.populationCap += 50;
            }),
          !here.wonder &&
            o.era() >= 5 &&
            !Object.values(ex.sectors).some((v) => v.wonder === i + 1),
          here.wonder === i + 1,
        ),
      );
      action(
        row(tr("Frontières")),
        ex.borders ? tr("Activées") : tr("Désactivées"),
        () => {
          ex.borders = !ex.borders;
        },
      );
      action(
        row(
          tr("Forteresse spatiale") + " " + ex.forts.length + "/12",
          tr(
            "Au centre de la vue explorée · portée 14 · 6 dégâts toutes les 3 s.",
          ),
        ),
        tr("Construire") + " · 300 CR",
        () => o.fort(),
        o.era() >= 4 && ex.forts.length < 12,
      );
    }
    if (tab === 11) {
      const titan = o.ships.find((u) => u.titan);
      const dock = row(
        "Titan",
        tr(
          "Ère coloniale · base mobile unique, réparation, hangar et artillerie automatique.",
        ),
      );
      if (!titan)
        action(
          dock,
          tr("Construire") + " · 800 CR + 400 " + tr("Alliages"),
          o.commission,
          o.era() >= 5,
        );
      else {
        action(dock, tr("Centrer"), () => {
          o.focus(titan.mapPosition.x, titan.mapPosition.z, 1);
          root.close();
        });
        action(
          dock,
          tr("Déployer un chasseur") +
            " · 120 " +
            good("minerals") +
            " + 40 " +
            good("alloys"),
          () => o.deploy(titan),
        );
      }
      const group = row(
        tr("Flottes permanentes"),
        tr(
          "Sélectionnez des combattants sur la carte puis enregistrez le groupe.",
        ),
      );
      const profileNames=["Lyra","Kael","Vega"];
      const field = document.createElement("input");
      field.maxLength = 22;
      field.placeholder = tr("Nom de flotte");
      const commander=document.createElement("input");
      commander.maxLength=22;
      commander.placeholder=tr("Nom du commandant");
      group.append(field,commander);
      choose(group, emblems, flag, (n) => (flag = n));
      choose(
        group,
        [tr("Amiral"), tr("Artilleurs"), tr("Pilote")],
        leader,
        (n) => (leader = n),
      );
      choose(
        group,
        ["Libre", "Ligne", "Chevron", "Colonne", "Cercle", "Escorte"].map(tr),
        form,
        (n) => (form = n),
      );
      action(
        group,
        tr("Créer"),
        () => {
          const id = ex.squads.push({
            emblem: emblems[flag],
            name: field.value.trim() || "Orion " + (ex.squads.length + 1),
            leader,
            commander:commander.value.trim()||profileNames[leader],
            formation: FORMATIONS[form],
          });
          selected.forEach((u) => (u.squad = id));
          o.recall(id);
        },
        selected.length > 0 && ex.squads.length < 8,
      );
      ex.squads.forEach((g, i) => {
        const units = o.ships.filter((u) => u.squad === i + 1);
        const line = row(
          g.emblem + " " + g.name + " · " + units.length,
          (g.commander||profileNames[g.leader])+" · "+[tr("Amiral"), tr("Puissance +12 %"), tr("Vitesse +20 %")][g.leader],
        );
        action(
          line,
          tr("Sélectionner"),
          () => {
            o.recall(i + 1);
            root.close();
          },
          !!units.length,
        );
        action(
          line,
          tr("Affecter"),
          () => selected.forEach((u) => (u.squad = i + 1)),
          !!selected.length,
        );
        choose(line,[tr("Amiral"),tr("Artilleurs"),tr("Pilote")],g.leader,n=>g.leader=n);
        const edit=document.createElement("input");
        edit.maxLength=22;
        edit.placeholder=tr("Nom du commandant");
        edit.value=g.commander||profileNames[g.leader];
        line.append(edit);
        action(line,tr("Renommer"),()=>{if(edit.value.trim())g.commander=edit.value.trim()});
        action(line, "×", () => {
          ex.squads.splice(i, 1);
          for (const u of o.ships)
            if (u.squad && u.squad >= i + 1)
              u.squad = u.squad === i + 1 ? 0 : u.squad - 1;
        });
      });
      if (ship) {
        const hull = row(
          ship.callsign || tr("Vaisseau") + " " + (o.ships.indexOf(ship) + 1),
          tr("Deux modules par coque · installation 70 CR · retrait gratuit."),
        );
        action(hull, tr("Suivant"), () => shipIndex++);
        outfitPanel(o, ship, root, row, action, spend, s.cooldown);
        const mod = ship.modules ?? 0;
        const rack = row(tr("Équipement"));
        [
          "Arme +30 %",
          "Blindage −20 %",
          "Bouclier −15 %",
          "Moteur +30 %",
        ].forEach((n, i) => {
          const on = !!(mod & (1 << i));
          action(
            rack,
            tr(n),
            () => spend(on ? 0 : 70, () => (ship.modules = mod ^ (1 << i))),
            on || mod.toString(2).split("1").length <= 2,
            on,
          );
        });
      }
      action(
        row(
          tr("Abordage"),
          tr(
            "Raid visible de puissance ≤ 15 · transport de troupes à moins de 5 unités.",
          ),
        ),
        tr("Aborder en 3D"),
        o.board,
      );
    }
    if (tab === 12) {
      row(
        tr("Renseignement"),
        tr(
          "Un contact est requis. Chaque opération coûte 100 CR et impose 60 s de récupération.",
        ),
      );
      const plot = ex.intrigue;
      action(
        row(
          tr("Contre-espionnage") + (plot.guard ? " · " + Math.ceil(plot.guard) + " s" : ""),
          tr("Protège vos fonds et capture les agents ennemis pendant 6 minutes."),
        ),
        tr("Activer") + " · 150 CR",
        () => spend(150, () => (plot.guard = GUARD_DURATION)),
        !plot.guard,
      );
      o.empire.aliens.forEach((a, i) => {
        if (!a.claims.some((id) => o.discovered[id])) return;
        const line = row(
          tr(names[i]),
          tr("Réserves") +
            " " +
            Math.floor(a.reserve ?? 0) +
            " · " +
            tr("Usines") +
            " " +
            (a.factories ?? 0) +
            " · " +
            Math.ceil(ex.spyTimer) +
            " s",
        );
        action(
          line,
          tr("Détourner les fonds"),
          () =>
            spend(100, () => {
              const v = Math.min(220, a.reserve ?? 0);
              a.reserve! -= v;
              s.credits += v;
              reputation(ex.congress, i, -12);
              ex.spyTimer = 60;
            }),
          !ex.spyTimer && (a.reserve ?? 0) > 100,
        );
        action(
          line,
          tr("Saboter"),
          () =>
            spend(100, () => {
              a.blocked = 90;
              reputation(ex.congress, i, -12);
              ex.spyTimer = 60;
            }),
          !ex.spyTimer,
        );
        const tech = Array.from({ length: 9 }, (_, n) => n).find(
          (n) =>
            !hasTech(s, n) &&
            (n % 3 === 0 || hasTech(s, n - 1)) &&
            n % 3 < a.tech,
        );
        if (tech !== undefined)
          action(
            line,
            tr("Voler") + " · " + tr(branches[Math.floor(tech / 3)][tech % 3]),
            () =>
              spend(100, () => {
                s.research |= 1 << tech;
                reputation(ex.congress, i, -12);
                ex.spyTimer = 60;
              }),
            !ex.spyTimer,
          );
      });
      const kit = row(
        tr("Commandant"),
        tr("Les équipements achetés restent disponibles en mission."),
      );
      ["Armure −20 %", "Optique +20 %", "Bottes +15 %"].forEach((n, i) =>
        action(
          kit,
          tr(n) + " · 150 CR",
          () => spend(150, () => (ex.gear |= 1 << i)),
          !(ex.gear & (1 << i)),
          !!(ex.gear & (1 << i)),
        ),
      );
      const car = row(
        tr("Véhicule terrestre"),
        tr("Choisissez votre équipement avant de partir."),
      );
      [
        "À pied",
        "Rover · vitesse",
        "Char · dégâts",
        "Exosquelette · armure",
      ].forEach((n, i) =>
        action(
          car,
          tr(n),
          () => {
            ex.vehicle = i;
          },
          !i || o.era() >= 4,
          ex.vehicle === i,
        ),
      );
    }
    if (tab === 13) {
      row(tr("Systèmes secrets"), tr("Chaque archive d’épave antique révèle des coordonnées. Envoyez un combattant sur place."));
      SECRET_SITES.forEach((site, i) => {
        if (i >= o.archives()) {
          row(tr("Coordonnées inconnues"));
          return;
        }
        const line = row(tr(site.name), tr("Coordonnées") + " " + site.x + " / " + site.z);
        if (ex.intrigue.claimed[i]) make(line, "span", tr("Exploré"));
        else action(line, tr("Centrer"), () => {
          o.focus(site.x, site.z, 1);
          root.close();
        });
      });
      row(tr("Victoires"), tr("La campagne continue après chaque victoire."));
      o.goals().forEach(([label, progress], i) =>
        row((ex.victories & (1 << i) ? "✓ " : "") + tr(label), progress),
      );
      const history = row(
        tr("Historique automatique"),
        tr(
          "Six points de reprise · toutes les 90 secondes de jeu. Le menu Partie conserve les trois sauvegardes manuelles.",
        ),
      );
      action(history, tr("Sauvegarder"), o.checkpoint);
      for (const item of historyList(localStorage)) {
        const data = item.data;
        const line = row(
          (data.frontiers?.banner ?? "Orion") +
            " · " +
            new Date(item.date).toLocaleString(),
          tr("Planètes tenues") +
            " " +
            (1 + data.planets.filter((p) => p.colonized).length) +
            " · " +
            Math.floor((data.playMs ?? 0) / 60000) +
            " min",
        );
        const button = action(line, tr("Restaurer"), () => {});
        button.onclick = () => {
          if (window.confirm(tr("Restaurer cette campagne en pause ?"))) {
            o.save();
            if (!rewind(item.save))
              note.textContent = tr("Restauration impossible.");
          }
        };
      }
    }
    if (tab === 0) {
      const view = row(
        tr("Échelle de la carte"),
        tr("Le cadrage ne révèle aucun astre."),
      );
      [tr("Planète"), tr("Système"), tr("Galaxie")].forEach((name, i) =>
        action(view, name, () => {
          const p = i === 2 ? { x: 0, z: 0 } : colony.mapPosition;
          o.focus(p.x, p.z, [2.25, 0.095, 0][i]);
          root.close();
        }),
      );
      chooseColony();
      if (s.stars)
        systems.forEach((sun, i) => {
          if (!o.charted(i)) return;
          const r = row(sun.name, tr("Transit de la sélection · 35 énergie"));
          action(
            r,
            isEnglish() ? "Orbits" : "Orbites",
            () => {
              orbitIndex = i;
            },
            true,
            orbitIndex === i,
          );
          action(r, tr("Centrer"), () => {
            o.focus(sun.x, sun.z, 0.11);
            root.close();
          });
          action(
            r,
            tr("Saut"),
            () => {
              if (!o.travel(i)) return false;
              root.close();
              return true;
            },
            o.era() >= 4,
          );
        });
      cosmosPanel(
        o.cosmic,
        ex.cosmos,
        o.discovered,
        orbitIndex,
        row,
        action,
        (p) => {
          o.focus(p.x, p.z, 0.85);
          root.close();
        },
      );
      const stage = s.archaeology;
      const archive = row(
        tr("Archéologie") + "  " + stage + "/3",
        tr(
          [
            "Retrouvez des ruines ou une technologie ancienne avec un vaisseau.",
            "Déchiffrez les coordonnées des archives.",
            "Réactivez le moteur des anciens.",
            "Moteur précurseur actif · vitesse +30 %",
          ][stage],
        ) +
          " · " +
          tr("Fragments") +
          " " +
          s.relics,
      );
      if (stage < 3)
        action(
          archive,
          tr("Analyser") + " · 1",
          () => {
            s.relics--;
            s.archaeology++;
          },
          s.relics > 0,
        );
      row(
        tr(events[s.event]),
        tr(
          [
            "Prochain phénomène",
            "Énergie réduite de 75 %",
            "Extraction réduite de 50 %",
            "Prix du marché +40 %",
            "Portée des vaisseaux réduite de moitié",
          ][s.event],
        ) +
          " · " +
          Math.ceil(s.event ? s.eventLeft : s.nextEvent) +
          " s",
      );
    }
    if (tab === 1) {
      for (let i = 0; i < 3; i++) {
        make(content, "h3", tr(["Défense", "Industrie", "Sciences"][i]));
        const path = make(content, "section", "", "oc-path");
        branches[i].forEach((name, j) => {
          const n = i * 3 + j,
            done = hasTech(s, n);
          action(
            path,
            tr(name) +
              "\n" +
              tr(effects[n]) +
              "\n" +
              (done ? "✓" : 80 + 80 * j + " CR"),
            () => learn(s, n),
            !done && (!j || hasTech(s, n - 1)),
            done,
          );
        });
      }
    }
    if (tab === 2) {
      const cycle = (
        key: "government" | "law" | "tax",
        title: string,
        choices: string[],
      ) => {
        const r = row(tr(title));
        choices.forEach((n, i) =>
          action(
            r,
            tr(n),
            () => {
              s[key] = i;
            },
            true,
            s[key] === i,
          ),
        );
      };
      cycle("government", "Gouvernement", [
        "République · moral",
        "Guilde · industrie",
        "Directoire · armes",
      ]);
      cycle("law", "Loi", [
        "Neutralité",
        "Travail intensif",
        "Protection sociale",
      ]);
      cycle("tax", "Impôts", ["Faibles", "Modérés", "Élevés"]);
      row(
        tr("Stabilité"),
        tr(
          "Les impôts financent le Conseil. Sous 25 % de moral la production chute. À 10 %, une révolte coûte 35 % des crédits et endommage un bâtiment.",
        ),
      );
      [
        "Amiral · puissance +15 %",
        "Scientifique · recherche −15 %",
        "Général · débarquement renforcé",
      ].forEach((label, i) => {
        const hired = Boolean(s.officers & (1 << i));
        action(
          row(tr(label)),
          hired ? "✓" : tr("Recruter") + " · 150 CR",
          () => spend(150, () => (s.officers |= 1 << i)),
          !hired,
        );
      });
    }
    if (tab === 3) {
      row(
        tr("Bourse orbitale"),
        tr(
          "Lots de 20 unités. Les achats poussent les prix à la hausse, les ventes les réduisent.",
        ),
      );
      const wars = s.relations.filter((v) => v === 2).length;
      const pirates = ex.routes.filter((r) => r.den).length;
      row(
        tr("Conjoncture"),
        tr(
          "Les pénuries, les guerres et les repaires pirates augmentent les cours.",
        ),
      );
      resources.forEach((key, i) => {
        const pressure = marketPressure(o.colonies, i, wars, pirates);
        const r = row(
          tr(["Minerais", "Énergie", "Outils", "Alliages"][i]),
          Math.floor(home.storage[key]) +
            " / " +
            home.capacity +
            " · ×" +
            pressure.toFixed(2),
        );
        for (const buy of [true, false])
          action(
            r,
            tr(buy ? "Acheter" : "Vendre") +
              " · " +
              quote(s, i, buy, pressure) +
              " CR",
            () => trade(s, home, i, buy, pressure),
            i !== 3 || o.era() > 0,
          );
      });
    }
    if (tab === 4) {
      const known = o.empire.aliens
        .map((a, i) => ({ a, i }))
        .filter(({ a }) => a.claims.some((id) => o.discovered[id]));
      if (!known.length)
        row(
          tr("Premier contact"),
          tr("À partir de l’ère spatiale, explorez un territoire étranger."),
        );
      else {
        const { a, i } = known[player % known.length],
          rel = s.relations[i];
        const r = row(tr(names[i]), tr("Niveau") + " " + a.tech);
        action(r, tr("Contact suivant"), () => {
          player++;
        });
        const chamber = ex.congress;
        const standing = chamber.reputation[i];
        const rep = row(
          tr("Réputation") + " · " + standing + " / 100",
          tr(
            "Une alliance exige une réputation positive ou neutre. Une trahison coûte 35 points.",
          ),
        );
        action(
          rep,
          tr("Aide humanitaire") + " · 80 CR",
          () =>
            spend(80, () => {
              ex.intrigue.aids[i]++;
              a.reserve = (a.reserve ?? 0) + 80;
              reputation(chamber, i, 10);
            }),
          rel !== 2 && standing < 100,
        );
        const memory = attitude(ex.intrigue, i);
        row(
          tr("Attitude") + " · " + tr(memory.mood),
          memory.refuses ? tr("Refuse tout pacte tant que la trahison n’est pas réparée par des aides.") : "",
        );
        const plot = ex.intrigue;
        const union = row(
          tr("Fédération galactique") +
            (plot.federation ? " · " + tr(federationActive(plot, s.relations) ? "Fondée" : "Suspendue") : ""),
          tr("Deux membres au statut Fédération : flotte commune et patrouilles protégeant vos territoires."),
        );
        if (!plot.federation)
          action(
            union,
            tr("Fonder") + " · " + FEDERATION_COST + " CR",
            () =>
              spend(FEDERATION_COST, () => {
                plot.federation = true;
                if (!plot.fleetGiven) {
                  plot.fleetGiven = true;
                  o.escortFleet();
                }
              }),
            members(s.relations).length >= 2,
          );
        if (plot.prisoners.length)
          row(tr("Prisonniers de guerre"), tr("La rançon remplit vos caisses. La libération améliore la réputation."));
        plot.prisoners.forEach((owner, n) => {
          const captive = o.empire.aliens[owner];
          const cell = row(tr("Commandant capturé"), tr(names[owner]));
          const ransom = ransomFor(captive?.reserve ?? 0);
          action(cell, tr("Rançon") + " · " + ransom + " CR", () => {
            takePrisoner(plot, n);
            captive.reserve = (captive.reserve ?? 0) - ransom;
            s.credits += ransom;
          }, !!captive && ransom > 0);
          action(cell, tr("Libérer"), () => {
            takePrisoner(plot, n);
            reputation(chamber, owner, 12);
            plot.aids[owner]++;
          });
        });
        if (chamber.subjects[i]) {
          action(
            row(
              tr("Vassal") +
                " · " +
                tr("Tributs cumulés") +
                " " +
                chamber.tribute +
                " CR",
              tr("15 % des réserves toutes les 45 s, maximum 60 CR."),
            ),
            tr("Affranchir"),
            () => {
              chamber.subjects[i] = false;
              reputation(chamber, i, 20);
            },
          );
        } else if (rel === 2) {
          const beaten = a.claims.some(
            (id) => o.discovered[id] && s.siege[id] === 0,
          );
          action(
            row(
              tr("Capitulation"),
              tr(
                "Réduisez à zéro les défenses d’un monde ennemi pour imposer un tribut.",
              ),
            ),
            tr("Vassaliser"),
            () => {
              if (!submitEmpire(chamber, s, i, beaten)) return false;
              for (const id of a.claims) delete s.siege[id];
              return true;
            },
            beaten,
          );
        }
        for (const other of known.filter((v) => v.i !== i)) {
          const score = bond(chamber, i, other.i);
          row(
            tr(names[i]) + " ↔ " + tr(names[other.i]),
            tr(
              ["Guerre", "Rivalité", "Neutralité", "Commerce", "Alliance"][
                score + 2
              ],
            ),
          );
        }
        const motions = [
          "Embargo",
          "Gel des frontières",
          "Intervention militaire",
        ];
        const ballot = row(
          tr("Assemblée galactique"),
          tr(
            "Majorité stricte · 120 s. Les alliés et les rivaux de la cible soutiennent plus souvent vos propositions.",
          ),
        );
        for (const [m, label] of motions.entries()) {
          action(
            ballot,
            tr(label),
            () =>
              vote(
                chamber,
                s,
                known.map((v) => v.i),
                i,
                m,
              ),
            known.length > 1 && !chamber.cooldown && (m !== 2 || rel === 2),
          );
        }
        if (chamber.total && known.some((v) => v.i === chamber.target)) {
          row(
            tr(motions[chamber.motion]) +
              " · " +
              tr(names[chamber.target]) +
              " · " +
              chamber.yes +
              "/" +
              chamber.total,
            tr(
              chamber.yes > chamber.total / 2
                ? "Motion adoptée"
                : "Motion rejetée",
            ) +
              " · " +
              tr("Prochain vote") +
              " " +
              Math.ceil(chamber.cooldown) +
              " s",
          );
        }
        if (s.crisis)
          row(
            tr("Invasion extragalactique"),
            tr("Percées subies") +
              " " +
              chamber.breaches[i] +
              " · " +
              tr("Usines") +
              " " +
              (a.factories ?? 0),
          );
        const ties = row(
          tr("Relations"),
          tr(
            "Alliance · défense +4. Fédération · +10 CR par cycle. Les sanctions et la guerre suspendent les échanges.",
          ),
        );
        ["Paix", "Alliance", "Guerre", "Sanctions", "Fédération"].forEach(
          (name, k) => {
            const feeling = attitude(ex.intrigue, i);
            const pactWithMemory = k === 1 || k === 4;
            const cost = Math.round([rel === 2 ? 80 : 0, 120, 0, 0, 200][k] * (pactWithMemory ? feeling.price : 1));
            action(
              ties,
              tr(k === 0 && rel === 2 ? "Cessez-le-feu" : name) +
                (cost ? " · " + cost + " CR" : ""),
              () =>
                (!pactWithMemory || !feeling.refuses) && spend(cost, () => {
                  if (k === 2) {
                    if ([1, 4].includes(rel)) ex.intrigue.betrayals[i]++;
                    reputation(chamber, i, [1, 4].includes(rel) ? -35 : -15);
                    if ([1, 4].includes(rel))
                      for (const other of known)
                        if (other.i !== i) reputation(chamber, other.i, -10);
                    chamber.subjects[i] = false;
                  }
                  s.relations[i] = k;
                  if (k === 2 || k === 3) a.pact = false;
                }),
              rel !== k &&
                (k !== 1 || standing >= 0) &&
                (k !== 4 || rel === 1) &&
                (rel !== 2 || k === 0),
              rel === k,
            );
          },
        );
        if (!a.embargo && rel !== 2 && rel !== 3) {
          const deal = row(
            tr("Négocier"),
            good(a.id === "synod" ? "minerals" : "energy") +
              " ×50 → " +
              good(CIVILIZATIONS[a.id].export) +
              " ×25",
          );
          const give = a.id === "synod" ? "minerals" : "energy";
          const receive = CIVILIZATIONS[a.id].export;
          action(deal, tr("Proposer"), () => {
            if (
              home.storage[give] < 50 ||
              home.capacity - home.storage[receive] < 25 ||
              (a.reserve ?? 0) < 25
            )
              return false;
            home.storage[give] -= 50;
            home.storage[receive] += 25;
            reputation(chamber, i, 2);
            a.reserve! -= 25;
            return true;
          });
        }
        if ([1, 4].includes(rel)) {
          const port = o.worlds.find(
            (p) => a.claims.includes(p.index) && o.discovered[p.index],
          );
          if (ex.distress[i] && port) {
            const help = row(
              port.name + " · " + Math.ceil(ex.distress[i]) + " s",
              tr(
                "Envoyez un combattant à moins de 10 unités pour défendre le port.",
              ),
            );
            action(help, tr("Centrer"), () => {
              o.focus(port.pos.x, port.pos.z, 1);
              root.close();
            });
          }
          const intel = row(
            tr("Renseignements alliés"),
            tr("Raids en approche") +
              " · " +
              o.raids.length +
              " · " +
              tr("Réserves") +
              " " +
              Math.floor(a.reserve ?? 0),
          );
          const raid = o.raids.find((r) => r.image.isVisible);
          if (raid)
            action(intel, tr("Centrer"), () => {
              o.focus(raid.mapPosition.x, raid.mapPosition.z, 1);
              root.close();
            });
        }
        const tech = [3, 6, 0][i];
        action(
          row(tr("Échange technologique"), tr(branches[tech / 3][0])),
          tr("Partager") + " · 40 CR",
          () =>
            spend(40, () => {
              s.research |= 1 << tech;
              a.tech = Math.min(6, a.tech + 1);
              s.exchanges |= 1 << i;
            }),
          [1, 4].includes(rel) && !hasTech(s, tech),
        );
        for (const id of a.claims.filter((id) => o.discovered[id])) {
          const p = o.worlds.find((p) => p.index === id);
          if (!p) continue;
          const r = row(
            p.name,
            tr("Défense") + " " + (s.siege[id] ?? 20 + 5 * a.tech),
          );
          action(r, tr("Centrer"), () => {
            o.focus(p.pos.x, p.pos.z, 1);
            root.close();
          });
          if (rel === 2) {
            const ally = o.empire.aliens.find(
              (v, j) =>
                [1, 4].includes(s.relations[j]) &&
                v.claims.some((c) => o.discovered[c]) &&
                (v.reserve ?? 0) >= 40,
            );
            const siege = row(
              isBlockaded(p.pos, o.ships) ? tr("Blocus actif") : tr("Blocus"),
              tr(
                "Maintenez trois combattants à moins de 8 unités pour couper les échanges et user les défenses.",
              ),
            );
            action(
              siege,
              tr("Frappe conjointe"),
              () => {
                if (!ally || !o.attack(id, false)) return false;
                ally.reserve! -= 40;
                s.siege[id] = Math.max(0, s.siege[id] - 8);
                return true;
              },
              !!ally,
            );
          }
          if (rel === 2) {
            const open = (s.siege[id] ?? 20 + 5 * a.tech) <= (s.officers & 4 ? 10 : 0);
            row(
              p.name + " · " + tr(open ? "Siège · 2/3 Débarquement" : "Siège · 1/3 Défenses orbitales"),
              tr(open
                ? "Amenez un transport de troupes, puis menez l’assaut de la capitale à pied."
                : "Bombardez ou bloquez le monde jusqu’à détruire ses défenses."),
            );
          }
          if ([1, 4].includes(rel) && a.claims.length > 1)
            action(r, tr("Acheter le territoire") + " · 450 CR", () =>
              o.territory(id),
            );
          action(r, tr("Bombarder"), () => o.attack(id, false), rel === 2);
          action(r, tr("Débarquer"), () => o.attack(id, true), rel === 2);
        }
        row(
          tr("Invasion"),
          tr(
            "En guerre, amenez les combattants à moins de 6 unités, puis un transport de troupes. Chaque frappe coûte 25 énergie.",
          ),
        );
      }
    }
    if (tab === 5) {
      chooseColony();
      const gov = row(
        tr("Gouverneur"),
        tr(
          "Utilise les ressources locales pour améliorer le bâtiment prioritaire.",
        ),
      );
      ["Manuel", "Mines", "Énergie", "Population", "Industrie", "Économie", "Militaire", "Science"].forEach(
        (name, i) =>
          action(
            gov,
            tr(name),
            () => {
              s.governors[colony.key] = i;
            },
            true,
            (s.governors[colony.key] ?? 0) === i,
          ),
      );
      const trips = row(tr("Sorties"));
      (["landing", "mining", "eva"] as const).forEach((kind, i) =>
        action(trips, tr(["Atterrissage", "Minage", "Sortie spatiale"][i]), () => {
          root.close();
          o.sortie(colony, kind);
        }, o.era() >= 4),
      );
      action(row(tr("Stations orbitales")), tr("Centrer"), () => {
        root.close();
        o.stations(colony);
      }, o.era() >= 4);
      ["Tourelles · +7", "Missiles · +11", "Champ de force · +14"].forEach(
        (label, i) => {
          const done = Boolean(s.modules[colony.key] & (1 << i));
          action(
            row(tr(label)),
            done ? "✓" : tr("Installer") + " · " + (100 + 50 * i) + " CR",
            () =>
              spend(
                100 + 50 * i,
                () =>
                  (s.modules[colony.key] =
                    (s.modules[colony.key] ?? 0) | (1 << i)),
              ),
            !done,
          );
        },
      );
    }
    if (tab === 6) {
      if (!ship)
        row(
          tr("Aucun combattant"),
          tr("Construisez un chasseur au chantier de la base."),
        );
      else {
        const r = row(
          ship.callsign || tr("Vaisseau") + " " + (o.ships.indexOf(ship) + 1),
          tr("Grade") + " " + rank(ship) + "/5 · " + Math.ceil(ship.hp) + " PV",
        );
        action(r, tr("Suivant"), () => {
          shipIndex++;
        });
        action(
          r,
          ship.flagship ? "★" : tr("Amiral") + " · 300 CR",
          () =>
            spend(300, () => {
              o.ships.forEach((u) => (u.flagship = false));
              ship.flagship = true;
            }),
          !ship.flagship,
        );
        const crew = row(tr("Spécialité dès le grade 1"));
        ["Artilleurs", "Mécaniciens"].forEach((n, i) =>
          action(
            crew,
            tr(n),
            () => {
              ship.specialty = i + 1;
            },
            rank(ship) > 0,
            ship.specialty === i + 1,
          ),
        );
        if (ship.flagship) {
          const gear = row(tr("Armement amiral"));
          ["Canon lourd", "Barrage", "Réparation"].forEach((n, i) =>
            action(
              gear,
              tr(n),
              () => {
                s.flagship = i;
              },
              true,
              s.flagship === i,
            ),
          );
          action(
            row(tr("Capacité spéciale")),
            s.cooldown > 0 ? Math.ceil(s.cooldown) + " s" : tr("Activer"),
            () => o.ability(ship),
            s.cooldown <= 0,
          );
        }
        const raid = o.raids.find((r) => r.image.isVisible || r.warned);
        action(
          row(
            tr("Commandement 3D"),
            tr(
              "Engagez un raid détecté avec les combattants sélectionnés ou toute la flotte.",
            ),
          ),
          tr("Engager"),
          () => {
            if (raid) {
              root.close();
              o.battle(raid);
            }
          },
          !!raid,
        );
      }
    }
    if (tab === 7) {
      function rename(label: string, value: string, save: (v: string) => void) {
        const r = row(tr(label));
        const field = document.createElement("input");
        field.maxLength = 22;
        field.value = value;
        r.append(field);
        action(r, tr("Valider"), () => {
          if (field.value.trim()) save(field.value.trim());
        });
      }
      rename("Empire", s.banner, (v) => (s.banner = v));
      if (ship)
        rename("Vaisseau", ship.callsign ?? "", (v) => (ship.callsign = v));
      const patterns = row(tr("Drapeau"));
      for (let i = 0; i < 3; i++) {
        const button = action(
          patterns,
          "",
          () => (s.flag = i),
          true,
          s.flag === i,
        );
        button.setAttribute("aria-label", tr("Drapeau") + " " + (i + 1));
        make(button, "span", emblems[s.emblem], "oc-flag oc-flag-" + i);
      }
      const flags = row(tr("Emblème"));
      emblems.forEach((e, i) =>
        action(
          flags,
          e,
          () => {
            s.emblem = i;
          },
          true,
          s.emblem === i,
        ),
      );
      const colors = row(tr("Couleur"));
      palette.forEach((c, i) => {
        action(
          colors,
          "●",
          () => {
            s.color = i;
          },
          true,
          s.color === i,
        ).style.color = c;
      });
      action(
        row(tr("Cinématiques")),
        s.cinema ? tr("Activées") : tr("Désactivées"),
        () => {
          s.cinema = !s.cinema;
        },
      );
      action(row(tr("Aperçu")), tr("Voir"), () => {
        root.close();
        o.theater(s.banner);
      });
    }
    if (tab === 8) {
      row(
        tr("Survie") + " · " + s.wave,
        tr(
          "Vagues croissantes sur la partie actuelle. La défaite met fin à la partie. Activation irréversible.",
        ),
      );
      action(
        row(
          tr("Prochaine vague"),
          s.survival ? Math.ceil(s.nextWave) + " s" : "—",
        ),
        tr("Activer la survie"),
        () => {
          s.survival = true;
          o.launch();
        },
        !s.survival,
      );
      row(
        tr("Classement local"),
        scores()
          .map((n, i) => "#" + (i + 1) + "   " + n)
          .join("     ") || "—",
      );
      row(
        tr("Crise galactique"),
        tr(
          [
            "À l’ère de domination, une civilisation ancienne s’éveille.",
            "Invasion extragalactique",
            "Mutinerie des machines",
            "Retour des anciens",
            "Crise résolue",
          ][s.crisis] ?? "Crise résolue",
        ),
      );
    }
  }
  let lastRefresh = 0;
  function open() {
    if (!o.canOpen()) return;
    render();
    root.showModal();
  }
  refreshTitle();
  launch.onclick = open;
  root.onkeydown = (e) => e.stopPropagation();
  root.onclose = () => o.save();
  return {
    open,
    root,
    update(visible: boolean) {
      launch.hidden = !visible;
      if (!visible && root.open) root.close();
      if (
        root.open &&
        [0, 3, 4, 6, 8, 9, 10, 12].includes(tab) &&
        !(document.activeElement instanceof HTMLSelectElement) &&
        performance.now() - lastRefresh > 1000 &&
        !root.matches(":active")
      ) {
        lastRefresh = performance.now();
        const top = content.scrollTop;
        render();
        content.scrollTop = top;
      } else if (root.open) stats();
    },
  };
}
export function scores(): number[] {
  try {
    const a = JSON.parse(localStorage.getItem(boardKey) ?? "[]");
    return Array.isArray(a) ? a.filter(Number.isInteger).slice(0, 5) : [];
  } catch {
    return [];
  }
}
