import type { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { playSfx } from "../core/AudioManager";
import {
  AI_BASE_COUNT,
  AI_BASE_ICON,
  AI_BASE_INITIAL_POWER,
  AI_BASE_MAX_POWER,
  AI_BASE_POWER_REGEN_PER_TICK,
  AI_BASE_RAID_COOLDOWN_MS,
  AI_CONTACT_RANGE,
  AI_DEFENSE_RANGE,
  AI_LATE_WARNING_RANGE,
  AI_RAID_STAGGER_MS,
  AI_RAIDER_POWER,
  AI_RAIDER_SPEED,
  AI_TICK_MS,
  BASE_SCALE,
  COLONY_GRACE_MS,
  COLONY_INTEGRITY_MAX,
  SPACE_AGE_ERA_INDEX,
} from "./config";
import { DIPLOMAT_TRUCE_BONUS_MS, diplomatEffect, leaderOf, raidIntervalFactor, tickDiplomacy, type Diplomacy, type LeaderEvent } from "./diplomacy";
import { coveringMines, interceptFactor, jamChance, MINE_DAMAGE_FACTOR, SABOTAGE_DELAY_MS, SABOTAGE_POWER_CUT } from "./fleetRules";
import { chooseRaidTarget, delayRaid, raidDue } from "./raidStrategy";
import type { Fleet } from "./fleet";
import type { Difficulty, Ruler } from "./profile";
import { buildingLevel, COMBAT_SHIP_POWER, baseAssaultPower, formatMs, raidOutcome, sackStorage } from "./rules";
import type { createBattleFx } from "./battleFx";
import { createVesselMarker, placeMarker } from "./shipMarkers";
import type { AiBase, AiRaider, CombatShip, DevelopTarget, GameStats } from "./types";
import { createIconBadge } from "./ui";

export interface EnemyPlanet {
  index: number;
  pos: Vector3;
  colonized: boolean;
  name: string;
}

interface EnemyContext {
  concealed:(p:Vector3)=>boolean;
  occupy:(target:DevelopTarget,index:number)=>void;
  onBaseClick: (base: AiBase) => void;
  experience: (ships: CombatShip[]) => void;
  strength: (ships: CombatShip[]) => number;
  stationPower: (key: string) => number;
  monitored: (base: AiBase) => boolean;
  mapRoot: Container;
  zoomIndependentControls: Control[];
  refreshZoom: () => void;
  registerBodyControl: (index: number, control: Control) => void;
  planets: EnemyPlanet[];
  /** Bases are only placed beyond this distance from home. */
  minBaseDistance: number;
  /** The save already had the second faction's base. */
  reinforced: boolean;
  fleet: Fleet;
  fx: ReturnType<typeof createBattleFx>;
  diplomacy: Diplomacy;
  stats: GameStats;
  home: () => DevelopTarget;
  homePos: () => Vector3;
  targets: () => DevelopTarget[];
  eraIndex: () => number;
  ruler: () => Ruler;
  difficulty: () => Difficulty;
  /** False when the game is over, paused, or the space age not reached yet. */
  onBaseLost: (pos:Vector3)=>void;
  awake: () => boolean;
  notify: (message: string) => void;
  breakTruce: () => void;
  leaderSays: (event: LeaderEvent) => void;
  damageHome: (damage: number, losses: string) => void;
  /** A raid got through at a colony. */
  onColonyAttacked: (target: DevelopTarget, sacked: boolean) => void;
  /** A colony's stock, citizens or integrity changed. */
  onColonyChanged: (target: DevelopTarget) => void;
  onAllBasesDestroyed: () => void;
}

/** The enemy empire: its bases, its raiding parties and how they fight. */
export function createEnemy(context: EnemyContext) {
  const { mapRoot, zoomIndependentControls, fleet, diplomacy, notify } = context;
  const bases: AiBase[] = [];
  const raiders: AiRaider[] = [];
  const interceptionParticipants = new WeakMap<AiRaider, Set<CombatShip>>();
  const baseByIndex = new Map<number, AiBase>();
  let raiderCounter = 0;
  let reinforced = context.reinforced;

  function spawnBase(planet: EnemyPlanet) {
    const left = planet.pos.x * BASE_SCALE;
    const top = planet.pos.z * BASE_SCALE;
    const ring = new Ellipse(`aiBaseRing-${planet.index}`);
    ring.widthInPixels = 64;
    ring.heightInPixels = 64;
    ring.thickness = 3;
    ring.color = "#e24a4a";
    ring.background = "transparent";
    ring.isVisible = false;
    const badge = createIconBadge(`aiBaseBadge-${planet.index}`, AI_BASE_ICON, "#e24a4a", 20);
    for (const [control, offset] of [[ring, 0], [badge, -26]] as const) {
      control.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
      control.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
      control.leftInPixels = left;
      control.topInPixels = top + offset;
      control.isHitTestVisible = false;
      mapRoot.addControl(control);
      zoomIndependentControls.push(control);
      context.registerBodyControl(planet.index, control);
    }

    badge.isHitTestVisible = badge.isPointerBlocker = true;
    badge.onPointerClickObservable.add(() => context.onBaseClick(base));
    const base: AiBase = {
      planetIndex: planet.index,
      pos: planet.pos,
      power: AI_BASE_INITIAL_POWER,
      alive: true,
      ring,
      badge,
      raidCooldownMs: AI_BASE_RAID_COOLDOWN_MS + bases.length * AI_RAID_STAGGER_MS,
      assaults: 0,
    };
    bases.push(base);
    baseByIndex.set(planet.index, base);
  }

  const farthestFree = () =>
    context.planets
      .filter((p) => !p.colonized && !baseByIndex.get(p.index)?.alive)
      .sort((a, b) => b.pos.length() - a.pos.length())[0];

  context.planets
    .filter((p) => p.pos.length() > context.minBaseDistance)
    .sort((a, b) => b.pos.length() - a.pos.length())
    .slice(0, AI_BASE_COUNT)
    .forEach(spawnBase);
  // Recreated on load before the saved state is applied, so that it has an entry to restore into.
  if (reinforced) {
    const planet = farthestFree();
    if (planet) spawnBase(planet);
  }

  /** A second faction appears one era past the space age, as the threat grows with the player. */
  function maybeReinforce() {
    if (reinforced || context.eraIndex() < SPACE_AGE_ERA_INDEX + 1) return;
    reinforced = true;
    const planet = farthestFree();
    if (!planet) return;
    spawnBase(planet);
    notify(`Une seconde faction hostile s'installe sur ${planet.name} !`);
  }

  function destroyBase(base: AiBase, restoring = false) {
    if (!base.alive) return;
    base.alive = false;
    base.ring.isVisible = false;
    base.badge.isVisible = false;
    if (restoring) return;
    fleet.clearAttack(base.planetIndex);
    context.fx.blast(base.pos, "#ff6a5a");
    notify(`Base ennemie de ${context.planets.find((p) => p.index === base.planetIndex)?.name ?? "?"} détruite !`);
    context.onBaseLost(base.pos);
    context.stats.aiBasesDestroyed++;
    context.leaderSays("baseLost");
    if (bases.length > 0 && bases.every((b) => !b.alive)) context.onAllBasesDestroyed();
  }

  function createRaider(mapPosition: Vector3, targetPlanet: DevelopTarget, power: number, warned: boolean, invasion?:number) {
    const { ring, image } = createVesselMarker(mapRoot, `raider-${raiderCounter++}`, "raider");
    zoomIndependentControls.push(ring, image);
    context.refreshZoom();
    const raider: AiRaider = { image, ring, mapPosition, target: targetPlanet.mapPosition.clone(), power, warned, invasion, targetPlanet };
    image.isVisible = false;
    placeMarker(raider);
    raiders.push(raider);
    return raider;
  }

  function destroyRaider(raider: AiRaider) {
    const index = raiders.indexOf(raider);
    if (index === -1) return;
    raiders.splice(index, 1);
    for (const control of [raider.image, raider.ring]) {
      const at = zoomIndependentControls.indexOf(control);
      if (at !== -1) zoomIndependentControls.splice(at, 1);
      control.dispose();
    }
  }

  function launchRaid(base: AiBase) {
    const radar = fleet.radarShips.length > 0 || context.monitored(base);
    const escalation = Math.max(0, context.eraIndex() - SPACE_AGE_ERA_INDEX) * 3;
    const power = Math.round((AI_RAIDER_POWER + escalation) * context.difficulty().raidPowerFactor);
    const target = chooseRaidTarget(leaderOf(diplomacy).strategy, context.home(), context.targets(),
      (candidate) => evaluateRaid(candidate, power,true).damage);
    createRaider(base.pos.clone(), target, power, radar);
    if (radar) {
      notify(`Radar : un raid part vers ${target.getName()} !`);
      playSfx("raidWarning");
    }
  }

  /** A colony at zero integrity is sacked, not lost: only home can end the game. */
  function sackColony(target: DevelopTarget) {
    sackStorage(target.storage);
    const lost = Math.min(target.population, 1 + Math.floor(Math.random() * 2));
    target.population -= lost;
    target.integrity = COLONY_INTEGRITY_MAX;
    target.graceMs = COLONY_GRACE_MS;
    notify(`${target.getName()} a été pillée : 30 % du stock et ${lost} citoyen(s) perdus.`);
  }

  /** The Oracle sees current defences. Re-evaluate at impact so reinforcements still matter. */
  function evaluateRaid(target: DevelopTarget, power: number, preview=false) {
    const defenders = fleet.combatShips.filter((s) => fleet.canDefend(s) && (!preview || !context.concealed(s.mapPosition)) && Vector3.Distance(s.mapPosition, target.mapPosition) <= AI_DEFENSE_RANGE);
    const outcome = raidOutcome({
      raiderPower: power,
      stationPower: context.stationPower(target.key),
      minefield: buildingLevel(target.buildings, "minefield"),
      flak: buildingLevel(target.buildings, "flak"),
      satellite: buildingLevel(target.buildings, "satellite"),
      shield: buildingLevel(target.buildings, "shield"),
      defenders: context.strength(defenders),
      shipPowerFactor: context.ruler().shipPowerFactor,
    });
    const interceptors = fleet.supportShips.filter((ship) => ship.role === "interceptor").map((ship) => ship.mapPosition);
    const damage = outcome.damage > 0 ? Math.max(1, Math.round(outcome.damage * interceptFactor(interceptors, target.mapPosition))) : 0;
    return { defenders, ...outcome, damage };
  }

  function resolveRaid(raider: AiRaider) {
    const target = raider.targetPlanet;
    if (target.graceMs > 0) return; // sacked while this raider was in flight
    const label = target.getName();
    const jammers = fleet.supportShips.filter((ship) => ship.role === "jammer").map((ship) => ship.mapPosition);
    if (Math.random() < jamChance(jammers, target.mapPosition)) {
      notify(`Brouilleur : le raid visant ${label} a perdu sa cible.`);
      playSfx("raidRepelled");
      context.stats.raidsRepelled++;
      return;
    }
    const evaluated = evaluateRaid(target, raider.power);
    const { defenders, effectivePower, repelled } = evaluated;
    let damage = evaluated.damage;

    context.fx.skirmish(raider.mapPosition, target.mapPosition, repelled);
    if (repelled) {
      context.experience(defenders);
      notify(`Raid repoussé à ${label}.`);
      playSfx("raidRepelled");
      context.stats.raidsRepelled++;
      return;
    }

    const layer = coveringMines(fleet.supportShips.filter((ship) => ship.role === "minelayer"), target.mapPosition);
    if (layer && damage > 0) {
      damage = Math.max(1, Math.round(damage * MINE_DAMAGE_FACTOR));
      layer.charges = (layer.charges ?? 1) - 1;
      context.fx.blast(target.mapPosition, "#ffd36a");
      notify(`Mines orbitales : le raid est amorti à ${label} (${Math.max(0, layer.charges)} mine(s) restante(s)).`);
      if (layer.charges <= 0) fleet.removeSupportShip(layer);
    }
    const destroyed = fleet.applyDamageToFleet(defenders, effectivePower);
    const losses = destroyed > 0 ? ` ${destroyed} chasseur(s) perdu(s).` : "";
    if (damage <= 0) {
      notify(`Le dôme bouclier a absorbé le raid à ${label}.${losses}`);
      return;
    }
    playSfx("raidDamage");
    context.stats.raidsTakenDamage++;

    if (target === context.home()) {
      context.damageHome(damage, losses);
      return;
    }
    target.integrity = Math.max(0, target.integrity - damage);
    const sacked = target.integrity <= 0;
    if (sacked) sackColony(target);
    else notify(`${label} attaquée : intégrité -${damage}.${losses}`);
    if(sacked && raider.invasion!==undefined)context.occupy(target,raider.invasion);
    context.onColonyAttacked(target, sacked);
    context.onColonyChanged(target);
  }

  function resolveInterception(raider: AiRaider) {
    const engaged = interceptionParticipants.get(raider) ?? new Set<CombatShip>();
    const defenders = fleet.combatShips.filter((ship) =>
      fleet.canIntercept(ship) && !engaged.has(ship) && Vector3.Distance(ship.mapPosition, raider.mapPosition) <= AI_DEFENSE_RANGE
    );
    if (!defenders.length) return false;
    for (const ship of defenders) engaged.add(ship);
    interceptionParticipants.set(raider, engaged);

    const power = context.strength(defenders) * COMBAT_SHIP_POWER * context.ruler().shipPowerFactor * (defenders.every(u=>context.concealed(u.mapPosition))?1.5:1);
    const repelled = power >= raider.power;
    context.fx.skirmish(raider.mapPosition, defenders[0].mapPosition, repelled);
    if (repelled) {
      context.experience(defenders);
      context.stats.raidsRepelled++;
      notify("Raid intercepté en vol.");
      playSfx("raidRepelled");
      return true;
    }
    const cloaked=defenders.every(u=>context.concealed(u.mapPosition));
    fleet.applyDamageToFleet(defenders, cloaked?Math.ceil(raider.power/2):raider.power);
    raider.power = Math.max(1, raider.power - Math.floor(power));
    return false;
  }

  /** Per frame: raiders fly, warn on approach, and strike on arrival. */
  function advance(dt: number) {
    // .slice(): raiders are removed while looping.
    for (const raider of raiders.slice()) {
      if((raider.stun??0)>0){raider.stun=Math.max(0,raider.stun!-dt);continue;}
      if (!raider.target) continue;
      const pos = raider.mapPosition;
      const toTarget = raider.target.subtract(pos);
      toTarget.y = 0;
      const distance = toTarget.length();
      if (distance > AI_CONTACT_RANGE && resolveInterception(raider)) {
        destroyRaider(raider);
        continue;
      }
      if (distance <= AI_CONTACT_RANGE) {
        pos.x = raider.target.x;
        pos.z = raider.target.z;
        raider.target = null;
        resolveRaid(raider);
        destroyRaider(raider);
        continue;
      }
      if (!raider.warned && Vector3.Distance(pos, raider.targetPlanet.mapPosition) <= AI_LATE_WARNING_RANGE) {
        raider.warned = true;
        notify(`Un raid approche de ${raider.targetPlanet.getName()} : impact dans ${Math.ceil(distance / AI_RAIDER_SPEED)} s !`);
        playSfx("raidWarning");
      }
      pos.addInPlace(toTarget.scale(Math.min(AI_RAIDER_SPEED * dt, distance) / distance));
      placeMarker(raider);
    }
  }

  /** The living base closest to home: the default assault target. */
  function nearestBase(): AiBase | undefined {
    const home = context.homePos();
    return bases.filter((b) => b.alive).sort((a, b) => Vector3.Distance(a.pos, home) - Vector3.Distance(b.pos, home))[0];
  }

  /** A first raid on a bare base can end a new player's game: say so while there is time. */
  function warnIfUndefended() {
    const { buildings } = context.home();
    if (fleet.combatShips.length > 0 || buildingLevel(buildings, "flak") > 0 || buildingLevel(buildings, "satellite") > 0) return;
    const delay = Math.min(...bases.filter((b) => b.alive).map((b) => b.raidCooldownMs));
    if (!isFinite(delay)) return;
    notify(`Aucune défense : premier raid ennemi lancé dans ${formatMs(delay)}. Construisez une batterie anti-aérienne ou un chasseur.`);
    playSfx("raidWarning");
  }

  function tick() {
    // Dormant until the player can fight back, so no raid lands before any defence exists.
    if (!context.awake()) return;
    maybeReinforce();
    if (!diplomacy.met) {
      diplomacy.met = true;
      warnIfUndefended();
      context.leaderSays("greeting");
    }
    if (tickDiplomacy(diplomacy, AI_TICK_MS)) {
      notify("La trêve a expiré : l'ennemi reprend les armes.");
      context.leaderSays("expired");
    }
    const targets = context.targets();
    for (const target of targets) target.graceMs = Math.max(0, target.graceMs - AI_TICK_MS);

    for (const base of bases) {
      if (!base.alive) continue;
      base.power = Math.max(base.power, Math.min(AI_BASE_MAX_POWER, base.power + AI_BASE_POWER_REGEN_PER_TICK));
      if (raidDue(base, AI_TICK_MS, diplomacy.stance === "truce")) {
        base.raidCooldownMs = AI_BASE_RAID_COOLDOWN_MS * context.difficulty().raidIntervalFactor * raidIntervalFactor(diplomacy);
        launchRaid(base);
      }

      // An envoy that reaches the base talks: a longer truce, or a cheaper next tribute.
      const envoy = fleet.supportShips.find((s) => s.role === "diplomat" && Vector3.Distance(s.mapPosition, base.pos) <= AI_CONTACT_RANGE);
      const talks = envoy ? diplomatEffect(diplomacy) : null;
      if (envoy && talks) {
        fleet.removeSupportShip(envoy);
        notify(talks === "extended" ? `Le diplomate prolonge la trêve de ${DIPLOMAT_TRUCE_BONUS_MS / 60000} min.` : "Le diplomate obtient un tribut moins lourd.");
        playSfx("raidRepelled");
      }

      // A saboteur that reaches the base weakens it, and is lost.
      const saboteur = fleet.supportShips.find((s) => s.role === "saboteur" && Vector3.Distance(s.mapPosition, base.pos) <= AI_CONTACT_RANGE);
      if (saboteur) {
        context.breakTruce();
        context.fx.skirmish(base.pos, saboteur.mapPosition, true);
        fleet.removeSupportShip(saboteur);
        base.power = Math.max(0, base.power - SABOTAGE_POWER_CUT);
        delayRaid(base, SABOTAGE_DELAY_MS);
        notify(`Sabotage réussi : la base ennemie perd ${SABOTAGE_POWER_CUT} de puissance et son prochain raid est retardé de ${SABOTAGE_DELAY_MS / 1000} s.`);
        playSfx("raidRepelled");
      }

      const attackers = fleet.combatShips.filter((s) => fleet.attacking(s, base.planetIndex) && Vector3.Distance(s.mapPosition, base.pos) <= AI_CONTACT_RANGE);
      if (attackers.length === 0) continue;
      context.breakTruce();
      context.fx.skirmish(base.pos, attackers[0].mapPosition, false);
      const batteries = targets.reduce((sum, t) => sum + buildingLevel(t.buildings, "missileBattery"), 0);
      const attackPower = baseAssaultPower(
        context.strength(attackers) * COMBAT_SHIP_POWER * context.ruler().shipPowerFactor,
        batteries
      );
      const name = context.planets.find(p => p.index === base.planetIndex)?.name ?? "?";
      const units = attackers.map(ship => ship.callsign ||
        (ship.carrier ? "CV" : ship.frigate ? "FR" : "CH") + "-" + (fleet.combatShips.indexOf(ship) + 1));
      notify(`Frappe sur ${name} · ${units.join(", ")} · ${Math.ceil(base.power)} → ${Math.ceil(Math.max(0, base.power - attackPower))} PV`);
      context.experience(attackers);
      if (attackPower >= base.power) {
        destroyBase(base);
        continue;
      }
      const counterDamage = base.power;
      base.power -= attackPower;
      const destroyed = fleet.applyDamageToFleet(attackers, counterDamage);
      notify(
        destroyed > 0
          ? `Assaut repoussé : ${destroyed} chasseur(s) perdu(s).`
          : "Assaut repoussé : la flotte est endommagée mais tient."
      );
    }
  }

  return {
    bases,
    raiders,
    baseByIndex,
    reinforced: () => reinforced,
    createRaider,
    destroyRaider,
    destroyBase,
    sabotageBase: (planetIndex: number, durationMs: number) => delayRaid(baseByIndex.get(planetIndex), durationMs),
    nearestBase,
    advance,
    tick,
  };
}
