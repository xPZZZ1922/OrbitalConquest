import { notificationPosition } from "./notificationRules";
import { createMobileHud, mobileProfile } from "./mobileHud";
import {bonuses,districtOutput,town} from "./districts";
import {congressTick, invasion, reputation} from "./assembly";
import { isEnglish } from "../core/language";
import { govern } from "./settlements";
import { capture, claimSecret, federationActive, spyTick, SECRET_SITES } from "./intrigue";
import {hidden as concealed,mist,influence,primitive,surveyRuins} from "./cosmos";
import { galacticZones, createEnvironment, zoneLabels, zoneGlyphs } from "./galacticEnvironment";
import {colonyTick,life} from "./colonyLife";
import {archive} from "./archives";
import { convoyPoint, pirateTick, isBlockaded } from "./shipping";
import {routeEnds} from "./expansion";
import {loadExpansion,sector,sail,production,speedBonus,factor} from "./expansion";
import {isFormation} from "./fleetTactics";
import type { ICanvasRenderingContext } from "@babylonjs/core/Engines/ICanvas";
import { council, palette, events, scores, boardKey } from "./council";
import { readFrontiers, distance, configureSystems, systems, systemKnown, nearestSun, councilCycle, moduleDefense, hasTech, fireFactor, income as policyIncome } from "./frontiers";
import { fightingWeight } from "./fleetRules";
import { tr } from "../core/language";
import {powerGain, readPower, ancientWrecks, archiveBonus, solarRange} from "./surveyRules";
import type { TitanBridge } from "../mission/titanBridge";
import type { CombatShip } from "./types";
import { createFleetCommandHud } from "./fleetCommandHud";
import { createEmpireView } from "./empireView";
import { PlanetGlobe } from "./planetGlobe";
import { Navigation, inSight, type Sensor } from "./navigation";
import { sitesFor, surveySite } from "./anomalies";
import { speak } from "./commanderVoice";
import type { AiRaider, ColonistShip } from "./types";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Engine } from "@babylonjs/core/Engines/engine";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Container } from "@babylonjs/gui/2D/controls/container";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Ellipse } from "@babylonjs/gui/2D/controls/ellipse";
import { Image } from "@babylonjs/gui/2D/controls/image";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";

import { playSfx } from "../core/AudioManager";
import type { MissionContext, MissionResult } from "../mission/missions";
import { SPACE_GOALS, SpaceGoal } from "../mission/spaceRules";
import { createIncursionState, endIncursion, tickIncursion, type IncursionState } from "./incursions";
import { advanceObjectives, OBJECTIVES } from "./objectives";
import {
  MINERALS_PER_TICK,
  NODE_RESERVE_BASE,
  PASSIVE_TICK_MS,
  COLONIZE_RANGE,
  BUILDING_BASE_DURATION_MS,
  BUILDING_DURATION_PER_LEVEL_MS,
  HOME_STORAGE_CAPACITY,
  PLANET_STORAGE_CAPACITY,
  MOON_STORAGE_CAPACITY,
  CARGO_TRIP_AMOUNT,
  RADAR_SCAN_RANGE,
  CREW_PER_SHIP,
  ASSAULTS_TO_DESTROY_BASE,
  AI_TICK_MS,
  COMBAT_SHIP_MAX_HP,
  COMBAT_SHIP_HP_REGEN_PER_TICK,
  HOME_INTEGRITY_MAX,
  COLONY_INTEGRITY_MAX,
  HOME_BASE_POPULATION,
  HOME_BASE_POPULATION_CAP,
  COLONY_BASE_POPULATION,
  COLONY_BASE_POPULATION_CAP,
  POPULATION_GROWTH_PER_TICK,
  BASE_SCALE,
  MAX_ZOOM,
  DRAG_THRESHOLD_PX,
  NAME_LABEL_MIN_ZOOM,
  JOURNAL_MAX_ENTRIES,
  PLANET_ICON,
  STAR_ICONS,
  PLANET_VARIANT_ICONS,
  RESOURCE_LABELS,
  SHIP_DEFS,
  SPECIALIZATION_INFO,
  createDefaultBuildings,
  buildingDisplayName,
  reconcileBuildings,
  SPACE_AGE_ERA_INDEX,
  ERAS,
  ERA_NAMES,
  SHIP_UNLOCK_ERA_INDEX,
  formatCost,
  FLEET_KINDS,
} from "./config";
import { generateGalaxy, reconstructSolarSystem } from "./galaxy";
import {
  buildingCost,
  buildingLevel,
  buildingToolsCost,
  canAffordFrom,
  computeProduction,
  createDefaultStats,
  depositTo,
  emptyStorage,
  FLAK_POWER_PER_LEVEL,
  SATELLITE_POWER_PER_LEVEL,
  formatMs,
  MINEFIELD_REDUCTION_PER_LEVEL,
  MISSILE_DAMAGE_PER_LEVEL,
  MISSION_COOLDOWN_MS,
  missionCooldownRemaining,
  sackStorage,
  SHIELD_ABSORB_PER_LEVEL,
  spendFrom,
} from "./rules";
import { applySavedState } from "./restoreWorld";
import { collectSaveData } from "./saveSnapshot";
import { loadSaveData, SAVE_KEY } from "./save";
import type {
  AiBase,
  DevelopTarget,
  GameStats,
  JournalEntry,
  PlanetBuilding,
  PlanetStorage,
  ProductionOrder,
  ShipDef,
  ShipKind,
} from "./types";
import {
  createButton,
  createSettingsPanel,
  showEndOfGame,
  chosenHull,
  showSortieChoice,
} from "./ui";
import { createCard, iconSource, THEME } from "../core/hudTheme";
import { createTechTreePanel, type TechEra, type TechRequirement } from "./techTreeView";
import { createStatsPanel } from "./statsView";
import { createBasePanel, type BaseTab } from "./baseView";
import { createJournalPanel } from "./journalView";
import { createPlanetListPanel, type PlanetRow } from "./planetListView";
import { speechFor, type SpeechKind } from "./speeches";
import { buildingCard, DEFENCE_IDS, shipCard } from "./baseCards";
import { createGameMenu } from "./gameMenu";
import { createNotifications } from "./notifications";
import { createPause } from "./pause";
import { startRandomEvents } from "./randomEvents";
import { fitToScreen } from "../core/fitToScreen";
import { readRecords, recordWin, unlock } from "./achievements";
import type { Progress } from "./achievements";
import { createRecordsPanel } from "./recordsView";
import { CHAPTERS, currentChapter } from "./campaign";
import { createCampaignPanel } from "./campaignView";
import { createHelpPanel } from "./helpView";
import { commanderLevel, missionXp, PERKS, planMission } from "../mission/missions";
import { createBattleFx } from "./battleFx";
import { createEnemy } from "./enemy";
import { biomeAt, type BiomeId } from "./biomes";
import { createProbe } from "./probe";
import { intelRemaining, intercept, stealthCosts } from "./intelligence";
import { createFleet } from "./fleet";
import { assaultSupport, builderFactor, carrierHeal, combatKind, type FleetBarKind, fleetCounts, DRILL_YIELD, drilledDeposits, isSupportRole, maxHpOf, repairFleet, SCOUT_INTEL_MS, SCOUT_SCAN_RANGE, STANDARD_SCAN_RANGE, scanFromShip, watchedBases } from "./fleetRules";
import { Fog, Nebula } from "./fog";
import { createExploration } from "./exploration";
import { createMinimap } from "./minimap";
import { createFleetBar } from "./fleetBar";
import { cachedPlanetSvg, DEFENCE_RANKS, FRAME_SIZE, frameLook, frameSvg } from "./planetFrame";
import { damageBuildings, integrityRepairCost, repairCost, totalRepairCost } from "./repairs";
import { createProductionQueue } from "./productionQueue";
import {createVesselMarker} from "./shipMarkers";
import {prototypeTargets,prototypes} from "./armada";
import { equipOutfit,equipTitan, placeMarker } from "./shipMarkers";
import { createDiplomacy, declareWar, leaderOf, signTruce, type LeaderEvent, tributeCost } from "./diplomacy";
import { createMissionLaunch } from "./missionLaunch";
import { calculateRewardDeposit } from "./missionReward";
import { createDiplomacyPanel } from "./diplomacyView";
import { startGuide, type GuideStep } from "./guide";
import { DIFFICULTIES, readProfile, RULERS } from "./profile";
import { showProfileSetup } from "./profileSetup";
import { glass, createPlanetArc, createDock, createTopBar, createZoomColumn, type StatId } from "./hud";

/** The map stays alive while the player is on foot, so nothing in progress is lost. */
export interface StrategicController {
  scene: Scene;
  render(): void;
  /** Advances ships and construction; only needed while this scene is not being rendered. */
  update(dtSeconds: number): void;
  /** Ignores all input while a mission is on screen. */
  setSuspended(suspended: boolean): void;
  /** Drives the mood of the music. */
  eraIndex(): number;
  /** Called with raid warnings and damage reports while a mission is on screen. */
  setMissionAlertListener(listener: (message: string) => void): void;
  finishMission(result: MissionResult): void;
}


const biomeIcon: Record<BiomeId, number> = { volcanic: 7, oceanic: 6, glacial: 0, desert: 4 };

export function createStrategicScene(engine: Engine, onLaunchMission: (context: MissionContext) => Promise<boolean>): StrategicController {
  const savedData = loadSaveData();

  const extra=loadExpansion(savedData?.expansion);
  const record = readFrontiers(savedData?.frontiers, !!savedData);
  let combatScene: Scene | undefined;
  const experience = (ships:CombatShip[]) => {
    for(const unit of ships) unit.veterancy=(unit.veterancy??0)+1;
  };
  const strength = (ships:CombatShip[])=>powerGain(extra.power[1])*ships.reduce((sum,u)=>sum+(u.titan?12:fightingWeight([u]))*fireFactor(record,u)*factor(extra,u),0);
  function sequence(title:string,pos?:Vector3) {
    if(!record.cinema||suspended||!surveyActive||document.hidden)return;
    document.querySelector(".oc-film")?.remove();
    const film=document.createElement("div");film.className="oc-film";film.textContent=title;
    document.body.append(film);
    if(pos){
      const x=mapRoot.leftInPixels,y=mapRoot.topInPixels,zoom=mapRoot.scaleX;
      let current=zoom;
      let frame=0;
      const start=performance.now();
      const stop=()=>{
        cancelAnimationFrame(frame);film.remove();
        if(mapRoot.scaleX===current){changeZoom(zoom);mapRoot.leftInPixels=x;mapRoot.topInPixels=y;}
        canvas.removeEventListener("pointerdown",stop,true);
        canvas.removeEventListener("wheel",stop,true);
      };
      const animate=(now:number)=>{
        if(!film.isConnected||now-start>3400||suspended||!record.cinema){stop();return;}
        current=1.15+Math.sin((now-start)/3400*Math.PI)*.85;
        changeZoom(current);focusOnPlanet(pos);
        frame=requestAnimationFrame(animate);
      };
      frame=requestAnimationFrame(animate);
      canvas.addEventListener("pointerdown",stop,true);
      canvas.addEventListener("wheel",stop,true);
    }else film.onanimationend=e=>{if(e.target===film)film.remove()};
  }

  const pendingProfile = !savedData ? sessionStorage.getItem("orbitalConquest.newProfile") : null;
  sessionStorage.removeItem("orbitalConquest.newProfile");
  let profile = readProfile(savedData?.profile ?? (pendingProfile ? JSON.parse(pendingProfile) : undefined));
  configureSystems(profile.systemCount ?? (savedData ? 3 : 5));
  const ruler = () => RULERS[profile.ruler];
  const difficulty = () => DIFFICULTIES[profile.difficulty];
  const diplomacy = createDiplomacy(savedData?.diplomacy);
  let commanderXp = savedData?.commanderXp ?? 0;
  let chapter = savedData?.chapter ?? 0;
  let playMs = savedData?.playMs ?? 0;
  let stealthLevel = savedData?.stealthLevel ?? 0;
  const RECORDS_KEY = "orbitalConquest.records";
  const records = readRecords(localStorage.getItem(RECORDS_KEY));
  /** True while a new game waits for its ruler; nothing is saved until then. */
  let choosingProfile = !savedData && !pendingProfile;

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.02, 0.02, 0.06, 1);

  // A camera is required for Scene.render() to run cleanly, but all visuals here are
  // flat 2D GUI controls — the camera itself is never used to view any 3D content.
  new ArcRotateCamera("strategicCamera", -Math.PI / 2, 0, 10, Vector3.Zero(), scene);

  const canvas = engine.getRenderingCanvas() as HTMLCanvasElement;
  // Right-click is used to colonize planets here instead of opening the browser context menu.
  // Colonizing is triggered off "contextmenu" rather than a pointerdown button check: on
  // touchpads (common on laptops), a right-click gesture often only ever fires contextmenu,
  // with no corresponding pointerdown/button=2 event at all.
  let suspended = false;
  const coarse = matchMedia("(pointer: coarse)").matches;
  let setupPanel:HTMLElement|undefined;
  let mobile: ReturnType<typeof createMobileHud> | undefined;
  /** 1 or 2; the map only, never the missions. */
  let speed = 1;
  const repeatForSpeed = (tick: () => void) => {
    for (let i = 0; i < speed; i++) tick();
  };
  let onMissionAlert: (message: string) => void = () => {};
  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    if(coarse && (e as PointerEvent).pointerType==="touch")return;
    if (suspended || overRadar(e)) return;
    tryColonizeAt(e);
  };
  canvas.addEventListener("contextmenu", onContextMenu);

  // Zoom is wired to the native "wheel" event directly, not Babylon's PointerEventTypes.POINTERWHEEL:
  // that abstraction depends on camera.attachControl() having been called to hook up wheel handling,
  // which this GUI-only scene deliberately never does (no 3D content for a camera to control here).
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    // Over the planet list the wheel scrolls the table instead.
    if (suspended) return;
    if (planetList.panel.isVisible) {
      planetList.scrollBy(e.deltaY);
      return;
    }
    if (journalView?.panel.isVisible) {
      journalView.scrollBy(e.deltaY);
      return;
    }
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.min(MAX_ZOOM, Math.max(dynamicMinZoom, mapRoot.scaleX * zoomFactor));
    mapRoot.scaleX = newScale;
    mapRoot.scaleY = newScale;
    applyZoomCounterScale(newScale);
  };
  canvas.addEventListener("wheel", onWheel, { passive: false });

  // Arrow-key panning: a fully keyboard-driven fallback for pan, since drag relies on the
  // browser correctly reporting pointermove with a button held — not guaranteed on every
  // trackpad/driver combination the way plain keydown is.
  const PAN_KEY_SPEED = 600; // pixels/sec at scale 1
  const onKeyDown = (e: KeyboardEvent) => {
    if (suspended || ui.focusedControl) return; // don't steal arrow keys from a focused text input (e.g. rename)
    const step = PAN_KEY_SPEED / 60;
    if (e.key === "ArrowLeft") mapRoot.leftInPixels += step;
    else if (e.key === "ArrowRight") mapRoot.leftInPixels -= step;
    else if (e.key === "ArrowUp") mapRoot.topInPixels += step;
    else if (e.key === "ArrowDown") mapRoot.topInPixels -= step;
    else return;
    e.preventDefault();
  };
  window.addEventListener("keydown", onKeyDown);

  // Shift-click adds a ship to the current fleet selection instead of replacing it — tracked
  // globally rather than read off the click event, since Babylon GUI's click payload doesn't
  // carry keyboard modifier state.
  let isShiftDown = false;
  const onShiftKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Shift") isShiftDown = true;
  };
  const onShiftKeyUp = (e: KeyboardEvent) => {
    if (e.key === "Shift") isShiftDown = false;
  };
  window.addEventListener("keydown", onShiftKeyDown);
  window.addEventListener("keyup", onShiftKeyUp);

  // Single-press hotkeys — panel toggles and fleet-select shortcuts. Safe to reference panels/
  // selection state declared later in this function: this listener only ever runs from a real,
  // later keypress, long after the whole synchronous setup below has finished (same forward-
  // reference pattern used throughout this file).
  const onHotkeyDown = (e: KeyboardEvent) => {
    if (suspended || ui.focusedControl || choosingProfile) return;
    if (e.altKey || e.metaKey || (e.ctrlKey && !/^(Digit|Numpad)/.test(e.code))) return;
    if (e.key.toLowerCase()==="b"){office.open();return;}
    if (fleet.handleGroupKey(e)) { e.preventDefault(); return; }
    if (e.key.toLowerCase() === "m") {
      if (!e.repeat) togglePin();
      return;
    }
    switch (e.key.toLowerCase()) {
      case "e":
        toggleEmpire();
        break;
      case "t":
        toggleSidePanel(techTree.panel, refreshTechTree);
        break;
      case "p":
        togglePause();
        break;
      case "g":
        toggleSidePanel(settings.panel);
        break;
      case "j":
        toggleSidePanel(journalView!.panel, journalView!.refresh);
        break;
      case "c":
        fleet.clearSelection();
        fleet.selectAllCombats();
        break;
      case "r":
        fleet.clearSelection();
        fleet.selectAllRadars();
        break;
      case "v":
        fleet.clearSelection();
        fleet.selectAllSupports();
        break;
      case "escape":
        sidePanels.forEach((p) => (p.isVisible = false));
        developPanel.isVisible = false;
        fleet.clearSelection();
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  window.addEventListener("keydown", onHotkeyDown);

  const ui = AdvancedDynamicTexture.CreateFullscreenUI("StrategicUI", true, scene);
  // Ships can draw outside the transformed mapRoot bounds. Babylon's dirty-rectangle
  // pass otherwise skips the entire map when only a distant ship moves.
  ui.useInvalidateRectOptimization = false;
  const pause = createPause(ui, (paused, since) => {
    // The mission cooldown is stored as a date: push it back by the time spent paused.
    if (!paused && missionReadyAt > since) missionReadyAt += Date.now() - since;
  });

  // ---------------------------------------------------------------------
  // Starfield background (procedurally scattered star sprites, fixed — does not pan/zoom)
  // ---------------------------------------------------------------------
  const backdrop = new Rectangle("backdrop");
  backdrop.width = "100%";
  backdrop.height = "100%";
  backdrop.thickness = 0;
  backdrop.background = "#102542";
  // Only the bare map receives these orders. HUD controls and bodies handle their own clicks.
  backdrop.onPointerClickObservable.add(evt => {
    if (evt.buttonIndex !== 0 || hasDragged || pinching || suspended || gameOver || choosingProfile) return;
    const { width, height } = ui.getSize();
    const destination = new Vector3(
      (evt.x - width / 2 - mapRoot.leftInPixels) / (BASE_SCALE * mapRoot.scaleX),
      0,
      (evt.y - height / 2 - mapRoot.topInPixels) / (BASE_SCALE * mapRoot.scaleY)
    );
    fleet.orderSelectedTo(destination, isShiftDown);
  });
  ui.addControl(backdrop);
  const nebula = new Nebula();
  ui.addControl(nebula);

  for (let i = 0; i < 160; i++) {
    const star = new Image(`star-${i}`, STAR_ICONS[i % STAR_ICONS.length]);
    const size = 4 + Math.random() * 10;
    star.widthInPixels = size;
    star.heightInPixels = size;
    star.alpha = 0.35 + Math.random() * 0.65;
    star.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    star.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    star.leftInPixels = (Math.random() - 0.5) * 1800;
    star.topInPixels = (Math.random() - 0.5) * 1200;
    star.isHitTestVisible = false;
    ui.addControl(star);
  }

  // ---------------------------------------------------------------------
  // Map root: every planet/resource/ship icon lives here. Panning moves this
  // container's left/top; zooming scales it — both apply to all children for free.
  // ---------------------------------------------------------------------
  const mapRoot = new Container("mapRoot");
  mapRoot.width = "100%";
  mapRoot.height = "100%";
  mapRoot.isHitTestVisible = false;
  // Container clips children to its own measured rect by default, and that clip box doesn't
  // rescale consistently with scaleX/scaleY — at low zoom this silently clips out bodies that
  // are mathematically within view, cutting the whole system down to whatever's near the center.
  mapRoot.clipChildren = false;
  mapRoot.clipContent = false;
  ui.addControl(mapRoot);

  const arc = createPlanetArc<DevelopTarget>(ui, [
    { icon: "fit", label: "Centrer", run: target => focusOnPlanet(target.mapPosition) },
    { icon: "building", label: "Gérer", run: target => openDevelopmentPanel(target) },
    { icon: "tech", label: "Tech", run: () => toggleSidePanel(techTree.panel, refreshTechTree) },
  ]);
  function showArc(target: DevelopTarget) {
    if (hasDragged || isShiftDown || ui.getSize().width < 720 || fleet.selectedShips().length) return;
    const pos = target.mapPosition;
    arc.show(target, mapRoot.leftInPixels + pos.x * BASE_SCALE * mapRoot.scaleX,
      mapRoot.topInPixels + pos.z * BASE_SCALE * mapRoot.scaleY);
  }
  canvas.addEventListener("pointermove", event => {
    if (!arc.target) return;
    const pos = arc.target.mapPosition;
    const dx = event.offsetX - canvas.clientWidth / 2 - mapRoot.leftInPixels - pos.x * BASE_SCALE * mapRoot.scaleX;
    const dy = event.offsetY - canvas.clientHeight / 2 - mapRoot.topInPixels - pos.z * BASE_SCALE * mapRoot.scaleY;
    if (hasDragged || Math.hypot(dx, dy) > 170) arc.hide();
  });
  canvas.addEventListener("click", arc.hide);
  canvas.addEventListener("wheel", arc.hide);
  canvas.addEventListener("pointerleave", arc.hide);
  window.addEventListener("resize", arc.hide);

  function mapToPixels(mapX: number, mapZ: number) {
    return { left: mapX * BASE_SCALE, top: mapZ * BASE_SCALE };
  }

  // Orbit rings scale normally with zoom (so they visibly "close in" as you zoom out), but every
  // icon/ring/label registered here is counter-scaled to stay a constant, readable on-screen size —
  // otherwise bodies far from the star would shrink to sub-pixel and vanish long before the system
  // actually finishes fitting on screen.
  const zoomIndependentControls: Control[] = [];
  const nameLabels: TextBlock[] = [];
  function applyZoomCounterScale(mapScale: number) {
    for (const name of nameLabels) name.alpha = mapScale < NAME_LABEL_MIN_ZOOM ? 0 : 1;
    // Partial (not full) compensation: icons stay much more visible when zoomed way out than
    // raw linear shrinking would allow, but still shrink somewhat at extreme zoom-out so nearby
    // bodies don't fully overlap once positions compress enough to fit the whole system on screen.
    const counterScale = Math.max(1, Math.pow(1 / mapScale, 0.55));
    for (const control of zoomIndependentControls) {
      control.scaleX = counterScale;
      control.scaleY = counterScale;
    }
  }

  const frames: Array<{ image: Image; draw: () => string; drawn: string }> = [];
  function createPlanetFrame(name: string, p: { left: number; top: number }, scale = 1) {
    const image = new Image(name);
    image.widthInPixels = FRAME_SIZE * scale;
    image.heightInPixels = FRAME_SIZE * scale;
    image.leftInPixels = p.left;
    image.topInPixels = p.top;
    image.isHitTestVisible = false;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    return image;
  }
  function refreshPlanetFrames() {
    for (const frame of frames) {
      if (!frame.image.isVisible) continue;
      const svg = frame.draw();
      if (svg === frame.drawn) continue;
      frame.drawn = svg;
      frame.image.source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }
  }

  // ---------------------------------------------------------------------
  // Town Center (home planet icon)
  // ---------------------------------------------------------------------
  const townCenterPos = new Vector3(0, 0, 0);
  const townCenterIcon = new PlanetGlobe("townCenter", "temperate", 17);
  const globes = [townCenterIcon];
  // The capital is drawn larger than any colony, so that its infrastructures can be made out.
  const CAPITAL_SCALE = 1.4;
  townCenterIcon.widthInPixels = 44 * CAPITAL_SCALE;
  townCenterIcon.heightInPixels = 44 * CAPITAL_SCALE;
  townCenterIcon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  townCenterIcon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  {
    const p = mapToPixels(townCenterPos.x, townCenterPos.z);
    townCenterIcon.leftInPixels = p.left;
    townCenterIcon.topInPixels = p.top;
  }
  let pendingPlanet:DevelopTarget|undefined;
  let pendingTimer:number|undefined;
  function inspectPlanet(planet:DevelopTarget){
    window.clearTimeout(pendingTimer);
    if(pendingPlanet===planet){
      pendingPlanet=undefined;
      if(!suspended&&!gameOver&&!choosingProfile){developPanel.isVisible=false;visit(planet,undefined,true)}
      return;
    }
    pendingPlanet=planet;
    pendingTimer=window.setTimeout(()=>{
      pendingPlanet=undefined;
      if(!suspended&&!gameOver&&!choosingProfile&&!office.root.open)toggleDevelopmentPanel(planet);
    },300);
  }
  townCenterIcon.onPointerEnterObservable.add(() => showArc(homeTarget));
  townCenterIcon.onPointerClickObservable.add(() => {
    arc.hide();
    if (isShiftDown && fleet.selectedShips().length) {
      fleet.orderSelectedTo(townCenterPos, true);
      return;
    }
    inspectPlanet(homeTarget);
  });
  const homeFrame = createPlanetFrame("homeFrame", mapToPixels(townCenterPos.x, townCenterPos.z), CAPITAL_SCALE);
  mapRoot.addControl(townCenterIcon);
  // Added after the planet, so its infrastructures are drawn over it.
  zoomIndependentControls.push(townCenterIcon);

  const townCenterLabel = new TextBlock("townCenterLabel", "Base");
  townCenterLabel.color = "#cfe8ff";
  townCenterLabel.fontSize = 14;
  townCenterLabel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  townCenterLabel.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  townCenterLabel.isHitTestVisible = false;
  townCenterLabel.leftInPixels = townCenterIcon.leftInPixels;
  townCenterLabel.topInPixels = townCenterIcon.topInPixels + 70;
  mapRoot.addControl(townCenterLabel);
  zoomIndependentControls.push(townCenterLabel);

  // ---------------------------------------------------------------------
  // The galaxy's planets: a randomly generated layout every session, spanning two systems laid
  // out back-to-back on one continuous map (see generateGalaxy()/generateSolarSystem() — the
  // AI empire's bases end up in the farther, second system, since base placement always prefers
  // the farthest bodies). A few bodies are mineable (claimable by clicking, then yield passively
  // until depleted) and track towards "conquering" the galaxy; the rest are decorative backdrop.
  // ---------------------------------------------------------------------
  let ownedPlanetsCount = 0;
  // Declared here (not down in the Era/Develop-Planet section where they're used) so the HUD's
  // very first synchronous refreshHud() call — which runs before that section executes — can
  // read them without hitting a temporal-dead-zone error.
  let alloysDiscovered = savedData?.alloysDiscovered ?? false;
  const stats: GameStats = { ...createDefaultStats(), ...savedData?.stats };
  const homeTarget: DevelopTarget = {
    key: "home",
    getName: () => "Base",
    buildings: savedData ? reconcileBuildings(savedData.home.buildings) : createDefaultBuildings(),
    storage: savedData?.home.storage ?? { minerals: 300, energy: 150, alloys: 0, tools: 0 },
    capacity: savedData?.home.capacity ?? HOME_STORAGE_CAPACITY,
    mapPosition: townCenterPos,
    population: savedData?.home.population ?? HOME_BASE_POPULATION,
    populationCap: savedData?.home.populationCap ?? HOME_BASE_POPULATION_CAP,
    growthProgress: 0,
    specialization: "balanced",
    integrity: HOME_INTEGRITY_MAX,
    graceMs: 0,
  };
  frames.push({ image: homeFrame, draw: cachedPlanetSvg(homeTarget, (b) => frameSvg(frameLook(b), true)), drawn: "" });
  townCenterIcon.settlement = homeTarget;townCenterIcon.development=sector(extra,"home");
  const journal: JournalEntry[] = savedData?.journal ?? [];
  let missionReadyAt = savedData?.missionReadyAt ?? 0;
  const allDevelopTargets: DevelopTarget[] = [homeTarget];
  const occupied=(key:string)=>!!extra.sectors[key]?.occupied;
  const localBenefits=(p:DevelopTarget)=>bonuses(extra.regions,p,occupied);
  let currentDevelopTarget: DevelopTarget = homeTarget;

  const clouds=mist(systems);
  const solarSystem = savedData ? reconstructSolarSystem(savedData.solarSystem) : generateGalaxy();

  // The zoom-out floor is derived from this system's actual size and the current viewport,
  // not a fixed guess — however many bodies exist, the overview fits the entire galaxy.
  const maxBodyRadius = Math.max(...solarSystem.map((b) => b.pos.length()), 1);
  const viewportMin = Math.min(canvas.clientWidth || 1200, canvas.clientHeight || 800);
  const dynamicMinZoom = Math.min(MAX_ZOOM, Math.max(0.003, (viewportMin * 0.46) / (maxBodyRadius * BASE_SCALE)));

  // ---------------------------------------------------------------------
  // The home region is charted at launch. Moving the camera never charts new territory.
  const INITIAL_REVEAL_RADIUS = 14;
  const radarRadius = maxBodyRadius + RADAR_SCAN_RANGE;
  const exploration = createExploration(radarRadius, savedData?.exploration);
  exploration.scan(townCenterPos, INITIAL_REVEAL_RADIUS);
  // Older saves only recorded known bodies, not the routes between them.
  if (savedData && !savedData.exploration) {
    savedData.discovered.forEach((known, i) => {
      if (known) exploration.scan(solarSystem[i].pos, STANDARD_SCAN_RANGE);
    });
  }
  const bodyControls: Control[][] = solarSystem.map(() => []);
  const discovered: boolean[] = solarSystem.map(() => false);

  function registerBodyControl(index: number, control: Control) {
    control.isVisible = discovered[index];
    bodyControls[index].push(control);
  }

  let surveyActive = false;
  function revealBody(index: number) {
    if (discovered[index]) return;
    discovered[index] = true;
    if (surveyActive) speak("Nouvel astre détecté.");
    bodyControls[index].forEach((c) => (c.isVisible = true));
  }

  /** Decorative planets, tracked outside the GUI so a raw right-click can hit-test them directly. */
  interface DecorativePlanet {
    index: number;
    pos: Vector3;
    sizePx: number;
    globe: PlanetGlobe;
    colonizedRing: Image;
    colonized: boolean;
    name: string;
    nameLabel: TextBlock;
    developTarget: DevelopTarget;
  }
  const decorativePlanets: DecorativePlanet[] = [];
  /** Lets save/load restore mineable-node claim state without duplicating the claim logic.
   * getRemaining/setRemaining/depleteOne back the resource-depletion mechanic — a claimed node
   * eventually runs dry rather than yielding forever, pushing the player to keep expanding. */
  const resourceNodeClaims = new Map<
    number,
    { claim: () => void; isOwned: () => boolean; getRemaining: () => number; setRemaining: (value: number) => void; depleteOne: () => number }
  >();

  function createPlanetNameLabel(
    index: number,
    name: string,
    p: { left: number; top: number },
    offsetY: number
  ): TextBlock {
    const label = new TextBlock(`name-${name}`, name);
    label.color = "#c9d6e8";
    label.fontSize = 12;
    label.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    label.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    label.isHitTestVisible = false;
    label.leftInPixels = p.left;
    label.topInPixels = p.top + offsetY;
    mapRoot.addControl(label);
    zoomIndependentControls.push(label);
    nameLabels.push(label);
    registerBodyControl(index, label);
    return label;
  }

  const fog = new Fog(exploration, radarRadius);
  mapRoot.addControl(fog);
  const charted = (i: number) => systemKnown(i, solarSystem, discovered);
  if(record.stars){
    class StarChart extends Control {
      override _draw(ctx:ICanvasRenderingContext) {
        const zoom=mapRoot.scaleX;
        if(zoom>.32)return;
        const {left,top,width,height}=this._currentMeasure;
        ctx.save();
        ctx.translate(left+width/2,top+height/2);
        ctx.scale(1/zoom,1/zoom);
        ctx.beginPath();
        systems.filter((_,i)=>charted(i)).forEach(({x,z})=>ctx.lineTo(x*BASE_SCALE*zoom,z*BASE_SCALE*zoom));
        ctx.closePath();
        ctx.setLineDash([4,7]);
        ctx.lineWidth=1;
        ctx.strokeStyle="rgba(96,211,248,.48)";
        ctx.stroke();
        ctx.font="bold 13px sans-serif";
        systems.forEach(({x,z,name},i)=>{
          if(!charted(i))return;
          const u=x*BASE_SCALE*zoom,v=z*BASE_SCALE*zoom;
          ctx.fillStyle=["#ffde87","#9ce5ff","#ffa795"][i % 3];
          ctx.beginPath();
          ctx.arc(u,v,5,0,2*Math.PI);
          ctx.fill();
          ctx.fillText(name,u+9,v-10);
        });
        ctx.restore();
      }
    }
    const chart=new StarChart("starChart");
    chart.clipContent=chart.isHitTestVisible=false;
    chart.zIndex=-1;
    mapRoot.addControl(chart);
  }

  // Faint orbit rings, purely decorative.
  solarSystem.forEach((body, i) => {
    const sun=record.stars?nearestSun(body.pos):systems[0];
    const orbitDiameterPx=distance(body.pos,sun)*BASE_SCALE*2;
    const orbitRing = new Ellipse(`orbitRing-${i}`);
    orbitRing.widthInPixels = orbitDiameterPx;
    orbitRing.heightInPixels = orbitDiameterPx;
    orbitRing.leftInPixels=sun.x*BASE_SCALE;orbitRing.topInPixels=sun.z*BASE_SCALE;
    orbitRing.zIndex = -2;
    orbitRing.thickness = 1;
    orbitRing.color = "rgba(255,255,255,0.12)";
    orbitRing.background = "transparent";
    orbitRing.isHitTestVisible = false;
    orbitRing.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    orbitRing.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(orbitRing);
    registerBodyControl(i, orbitRing);
  });

  solarSystem.forEach((body, i) => {
    if (!body.mineable) {
      // Decorative planet: a random variant sprite, colonizable by right-clicking it
      // once a colonist ship is occupying it (see isColonistShipAt below).
      const p = mapToPixels(body.pos.x, body.pos.z);

      const colonizedRing = createPlanetFrame(`colonizedRing-${i}`, p);
      colonizedRing.isVisible = false;

      const biome = biomeAt(body.pos.x, body.pos.z);
      const icon = new PlanetGlobe(`planet-${i}`, biome.id, i + 101, body.kind === "moon");
      globes.push(icon);
      const size = icon.giant ? 54 : body.kind === "planet" ? 26 + Math.random() * 16 : 10 + Math.random() * 8;
      icon.widthInPixels = size;
      icon.heightInPixels = size;
      icon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
      icon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
      icon.leftInPixels = p.left;
      icon.topInPixels = p.top;

      const nameLabel = createPlanetNameLabel(i, body.name, p, size / 2 + 14);

      const planetState: DecorativePlanet = {
        index: i,
        pos: body.pos,
        globe: icon,
        sizePx: size,
        colonizedRing,
        colonized: false,
        name: body.name,
        nameLabel,
        developTarget: {
          key: `planet-${i}`,
          biome,
          getName: () => planetState.name,
          rename: (newName: string) => {
            planetState.name = newName;
            planetState.nameLabel.text = newName;
          },
          buildings: createDefaultBuildings(),
          storage: emptyStorage(),
          capacity: body.kind === "planet" ? PLANET_STORAGE_CAPACITY : MOON_STORAGE_CAPACITY,
          mapPosition: body.pos,
          // Nobody lives here until it's colonized — markPlanetColonized() seeds real values.
          population: 0,
          populationCap: 0,
          growthProgress: 0,
          specialization: body.specialization,
          integrity: COLONY_INTEGRITY_MAX,
          graceMs: 0,
        },
      };

      icon.onPointerEnterObservable.add(() => {
        if (planetState.colonized) showArc(planetState.developTarget);
      });
      icon.onPointerClickObservable.add(() => {
        arc.hide();
        const base = enemy.baseByIndex.get(i);
        if (base && base.alive) {
          orderBaseAttack(base);
          return;
        }
        const hasFleetSelection = fleet.selectedShips().length > 0;
        if(discovered[i]&&!planetState.colonized&&!hasFleetSelection&&(primitive(i)||empire.isClaimed(i))){visit(planetState.developTarget);return;}
        if (planetState.colonized && !(isShiftDown && hasFleetSelection)) {
          inspectPlanet(planetState.developTarget);
        } else {
          fleet.orderSelectedTo(body.pos, isShiftDown);
        }
      });
      mapRoot.addControl(icon);
      zoomIndependentControls.push(icon);
      registerBodyControl(i, icon);
      decorativePlanets.push(planetState);
      return;
    }

    const p = mapToPixels(body.pos.x, body.pos.z);

    const claimedRing = new Ellipse(`claimedRing-${i}`);
    claimedRing.widthInPixels = 60;
    claimedRing.heightInPixels = 60;
    claimedRing.thickness = 3;
    claimedRing.color = "#36d44c";
    claimedRing.background = "transparent";
    claimedRing.isVisible = false;
    claimedRing.isHitTestVisible = false;
    claimedRing.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    claimedRing.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    claimedRing.leftInPixels = p.left;
    claimedRing.topInPixels = p.top;
    mapRoot.addControl(claimedRing);
    zoomIndependentControls.push(claimedRing);

    const icon = new Ellipse(`resourceNode-${i}`);
    icon.widthInPixels = 30;
    icon.heightInPixels = 30;
    icon.thickness = 2;
    icon.color = body.yieldType === "tools" ? "#d8dee8" : "#ffd98a";
    icon.background = body.yieldType === "tools" ? "#5a6678" : "#8a6a2a";
    icon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    icon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    icon.leftInPixels = p.left;
    icon.topInPixels = p.top;
    createPlanetNameLabel(i, body.name, p, 32);

    let owned = false;
    let remaining = Math.round(NODE_RESERVE_BASE * (0.75 + Math.random() * 0.5));
    const claim = () => {
      if (owned) return;
      owned = true;
      claimedRing.isVisible = true;
      ownedPlanetsCount++;
      refreshPlanetsStat();
      notify(`${body.name} revendiqué : il produit des ${RESOURCE_LABELS[body.yieldType]}.`, body.pos);
      playSfx("claim");
      stats.nodesClaimed++;
    };
    resourceNodeClaims.set(i, {
      claim,
      isOwned: () => owned,
      getRemaining: () => remaining,
      setRemaining: (value) => {
        remaining = value;
        if (remaining <= 0) {
          icon.background = "#2a2a2a";
          icon.color = "#4a4a4a";
        }
      },
      depleteOne: () => {
        if (remaining <= 0) return 0;
        const amount = Math.min(MINERALS_PER_TICK, remaining);
        remaining -= amount;
        if (remaining <= 0) {
          icon.background = "#2a2a2a";
          icon.color = "#4a4a4a";
          notify(`Le gisement de ${body.name} est épuisé.`, body.pos);
        }
        return amount;
      },
    });

    icon.onPointerClickObservable.add(() => claim());
    mapRoot.addControl(icon);
    zoomIndependentControls.push(icon);
    registerBodyControl(i, icon);
  });

  // Reveal whatever's initially close enough to be "known" from the start.
  solarSystem.forEach((body, i) => {
    if (body.pos.length() <= INITIAL_REVEAL_RADIUS) revealBody(i);
  });

  // ---------------------------------------------------------------------
  // AI empire: the farthest couple of decorative planets become hostile bases.
  // ---------------------------------------------------------------------
  let homeIntegrity = HOME_INTEGRITY_MAX;
  let gameOver: "defeat" | null = null;
  const sensors: Sensor[] = [];
  const fleet = createFleet({
    shipBonus: u=>speedBonus(extra,u),
    surveyCenter:()=>new Vector3(-mapRoot.leftInPixels/(BASE_SCALE*mapRoot.scaleX),0,-mapRoot.topInPixels/(BASE_SCALE*mapRoot.scaleY)),
    shieldFactor:()=>powerGain(extra.power[2]),
    speedFactor: () => powerGain(extra.power[0])*(hasTech(record,8)?1.25:1)*(record.archaeology===3?1.3:1),
    weaponFactor: () => ruler().shipPowerFactor*powerGain(extra.power[1]),
    exploration: () => exploration,
    threats: (): AiRaider[] => enemy.raiders.filter(raider => inSight(raider.mapPosition, sensors)),
    mapRoot,
    zoomIndependentControls,
    refreshZoom: () => applyZoomCounterScale(mapRoot.scaleX),
    isShiftDown: () => isShiftDown,
    homePos: () => townCenterPos,
    notify: (message) => notify(message),
    onStockChanged: () => {
      refreshHud();
      if (developPanel.isVisible) refreshDevelopPanel();
    },
  });
  const { combatShips, radarShips, supportShips, selection, selectedCombats, selectedRadars, selectedSupports } = fleet;
  // Development only: ?ships=frigate,repair,drill,saboteur,combat starts with those ships at the home planet.
  if (import.meta.env.DEV) {
    for (const name of (new URLSearchParams(location.search).get("ships") ?? "").split(",")) {
      if (name === "frigate") fleet.spawnCombatShip(townCenterPos, true);
      else if (name === "carrier") fleet.spawnCombatShip(townCenterPos, false, true);
      else if (name === "combat") fleet.spawnCombatShip(townCenterPos);
      else if (isSupportRole(name)) fleet.spawnSupportShip(name, townCenterPos);
    }
  }
  const battleFx = createBattleFx(mapRoot, savedData?.debris);
  const probe = createProbe(mapRoot, zoomIndependentControls, () => applyZoomCounterScale(mapRoot.scaleX));
  function orderBaseAttack(base: AiBase) {
    if (gameOver || suspended || hasDragged || !base.alive) return;
    if (!base.badge.isVisible || !selectedCombats.size) {
      fleet.orderSelectedTo(base.pos, isShiftDown);
      return;
    }
    const name = decorativePlanets.find(p => p.index === base.planetIndex)!.name;
    if (!window.confirm(tr(`Attaquer la base de ${name} avec ${selectedCombats.size} vaisseau(x) ?`))) return;
    fleet.attackBase(base.pos, isShiftDown, base.planetIndex);
    notify(`Ordre d’attaque · ${name} · ${selectedCombats.size} vaisseau(x)`);
    saveGame();
  }

  const enemy = createEnemy({
    concealed:p=>concealed(clouds,p),
    occupy:(target,i)=>{const a=sector(extra,target.key);a.occupied=true;a.former=i;notify(target.getName()+" · Occupation ennemie");},
    onBaseClick: orderBaseAttack,
    experience, strength,
    stationPower: key => (allDevelopTargets.filter(p=>p.key===key&&!occupied(key)).reduce((sum,p)=>sum+localBenefits(p).defense,0))+empire.defensePower(key)+moduleDefense(record,key)+(extra.sectors[key]?.focus===2?18:0),
    monitored: (base) => record.event!==1 && intelRemaining(base, playMs) > 0,
    fx: battleFx,
    mapRoot,
    zoomIndependentControls,
    refreshZoom: () => applyZoomCounterScale(mapRoot.scaleX),
    registerBodyControl,
    planets: decorativePlanets,
    minBaseDistance: INITIAL_REVEAL_RADIUS * 2,
    reinforced: savedData?.reinforcementSpawned ?? false,
    fleet,
    diplomacy,
    stats,
    home: () => homeTarget,
    homePos: () => townCenterPos,
    targets: () => allDevelopTargets,
    eraIndex: () => currentEraIndex,
    ruler,
    difficulty,
    awake: () => !gameOver && !pause.isPaused() && isSpaceProgramUnlocked(),
    notify: (message) => notify(message),
    breakTruce: () => breakTruce(),
    leaderSays: (event) => leaderSays(event),
    damageHome: (damage, losses) => {
      homeIntegrity = Math.max(0, homeIntegrity - damage);
      notify(`La base est attaquée : intégrité -${damage}.${losses}`);
      breakBuildings(homeTarget, 1);
      refreshHomeIntegrityStat();
      if (homeIntegrity <= 0) triggerDefeat();
    },
    onColonyAttacked: (target, sacked) => breakBuildings(target, sacked ? 2 : 1),
    onColonyChanged: (target) => {
      refreshHud();
      if (currentDevelopTarget === target) refreshDevelopPanel();
    },
    onBaseLost: pos=>sequence(tr("Chute de la base ennemie"),pos),
    onAllBasesDestroyed: () => notify("Dernière base détruite. Consultez les victoires du Conseil."),
  });
  window.setInterval(() => repeatForSpeed(enemy.tick), AI_TICK_MS);
  if (import.meta.env.DEV && (new URLSearchParams(location.search).get("ships") ?? "").includes("troop@base")) {
    // Dev only: parks assault troops beside the base an assault would target.
    window.setTimeout(() => {
      const target = enemy.nearestBase();
      if (target) fleet.spawnSupportShip("troop", target.pos.add(new Vector3(1, 0, 0)));
    }, 1500);
  }

  // ---------------------------------------------------------------------
  // Random events — small, mostly-positive swings that land at Home on an
  // unpredictable cadence, independent of era/AI gating (flavor from turn one).
  // ---------------------------------------------------------------------
  startRandomEvents({
    home: () => homeTarget,
    canRun: () => !gameOver && !pause.isPaused(),
    notify: (message) => notify(message),
    afterwards: () => {
      refreshHud();
      if (developPanel.isVisible) refreshDevelopPanel();
    },
  });

  // ---------------------------------------------------------------------
  // GUI: minimap — a fixed-scale overview of the whole system, independent of
  // the main view's zoom/pan, so you never lose track of what's been found.
  // Dots reuse the same bodyControls/revealBody plumbing as the real icons,
  // so they appear in lockstep with fog-of-war discovery, for free.
  // ---------------------------------------------------------------------
  const fleetBar = createFleetBar(
    ui,
    (kind) => SHIP_DEFS.find((def) => def.kind === kind)?.label ?? kind,
    (kind) => fleet.selectKind(kind)
  );
  window.setInterval(() => {
    const selected = new Set<FleetBarKind>();
    selectedCombats.forEach(ship => selected.add(combatKind(ship)));
    selectedSupports.forEach(ship => selected.add(ship.role));
    if (selectedRadars.size) selected.add("radar");
    fleetBar.update(fleetCounts(combatShips, radarShips.length, supportShips), selected);
  }, 500);

  const cloudMarkers=clouds.map((point,i)=>{
    const zone=new Ellipse("mist-"+i);
    zone.widthInPixels=zone.heightInPixels=24*BASE_SCALE;
    zone.background="rgba(141,83,241,.22)";
    zone.thickness=1;zone.color="#a48cce";
    zone.leftInPixels=point.x*BASE_SCALE;zone.topInPixels=point.z*BASE_SCALE;
    zone.isHitTestVisible=false;zone.isVisible=extra.cosmos.clouds.includes(i);
    zone.zIndex=-2;mapRoot.addControl(zone);
    return zone;
  });
  // Older three-system saves also get a gravity well near Sol.
  const zones = galacticZones(profile.systemCount ? systems : systems.slice(0,1));
  const applyEnvironment = createEnvironment(zones);
  const zoneMarkers = zones.map((zone,i) => {
    const icon = new TextBlock("zone-"+i, zoneGlyphs[zone.kind]);
    if(zone.kind==="blackhole"){
      const disk=new Image("accretion-"+i, "assets/accretion.svg");
      disk.widthInPixels=disk.heightInPixels=zone.radius*2*BASE_SCALE;
      disk.leftInPixels=zone.pos.x*BASE_SCALE;
      disk.topInPixels=zone.pos.z*BASE_SCALE;
      disk.isHitTestVisible=disk.isVisible=false;
      disk.zIndex=-1;
      mapRoot.addControl(disk);
      scene.onBeforeRenderObservable.add(()=>{disk.isVisible=icon.isVisible});
    }
    icon.widthInPixels = icon.heightInPixels = 38;
    icon.fontSize = 30; icon.color = "#cc9dff";
    icon.leftInPixels = zone.pos.x * BASE_SCALE; icon.topInPixels = zone.pos.z * BASE_SCALE;
    icon.isVisible = zone.kind==="blackhole" && exploration.isCharted(zone.pos);
    icon.onPointerClickObservable.add(() => {notify(zoneLabels[zone.kind]); fleet.orderSelectedTo(new Vector3(zone.pos.x,0,zone.pos.z),isShiftDown);});
    mapRoot.addControl(icon); zoomIndependentControls.push(icon);
    return icon;
  });
  const sites = [...sitesFor(solarSystem.map(body => body.pos)), ...zones.flatMap((zone,i) => zone.kind === "blackhole" ? [{id:100000+i,pos:{x:zone.pos.x+5,z:zone.pos.z-4},name:"Alliages rares",resource:"alloys" as const,amount:60,color:"#ffc95a",glyph:"◆"}] : [])];
  // Site indices start at 1. Positive IDs are detected, negative IDs have paid out.
  const surveyed = new Set(savedData?.surveyedSites ?? []);
  const relicShips=ancientWrecks(solarSystem.map(body=>body.pos));
  const archives=()=>relicShips.filter(site=>surveyed.has(-site.id)).length;
  const canDock=(site:typeof relicShips[number])=>surveyed.has(site.id)&&
    fleet.allShips().some(u=>distance(site.pos,u.mapPosition)<=4);
  const dockAncient=(site:typeof relicShips[number])=>{
    if(!canDock(site)||gameOver||suspended)return;
    visit(homeTarget,"wreck",false,{kind:"ancient",success(){
      if(!surveyed.delete(site.id))return;
      surveyed.add(-site.id);
      record.relics++;
      notify(tr("Archives récupérées · durée des recherches réduite de 5 %"),site.pos);
    }});
  };
  const relicMarkers=relicShips.map(site=>{
    const icon=new Image("ancient-"+site.id,"assets/ancient-wreck.svg");
    icon.widthInPixels=icon.heightInPixels=46;
    icon.leftInPixels=site.pos.x*BASE_SCALE;
    icon.topInPixels=site.pos.z*BASE_SCALE;
    icon.isVisible=surveyed.has(site.id);
    icon.onPointerClickObservable.add(()=>{
      if(hasDragged||pinching)return;
      if(canDock(site))dockAncient(site);
      else if(fleet.selectedShips().length)fleet.orderSelectedTo(new Vector3(site.pos.x,0,site.pos.z),isShiftDown);
      else notify(tr("Épave antique · approchez un vaisseau à moins de 4 unités"),site.pos);
    });
    mapRoot.addControl(icon);
    zoomIndependentControls.push(icon);
    return icon;
  });
  const researchFactor = () => empire.researchTimeFactor()*archiveBonus(archives())*(1-Math.min(.4,allDevelopTargets.reduce((n,p)=>n+(occupied(p.key)?0:localBenefits(p).research),0)))* (Object.values(extra.sectors).some(v=>v.focus===3&&!v.occupied)?.8:1)* (hasTech(record,7)?0.8:1)*(record.officers&2?0.85:1)*ruler().researchTimeFactor * Math.max(0.75,
    1 - 0.05 * sites.filter(site => site.resource === "xp" && surveyed.has(-site.id)).length);
  const markers = sites.map(site => {
    const icon = new TextBlock("anomaly-" + site.id, site.glyph);
    icon.widthInPixels = icon.heightInPixels = 32;
    icon.fontSize = 26;
    icon.color = site.color;
    icon.leftInPixels = site.pos.x * BASE_SCALE;
    icon.topInPixels = site.pos.z * BASE_SCALE;
    icon.isVisible = surveyed.has(site.id);
    icon.onPointerClickObservable.add(() => fleet.orderSelectedTo(new Vector3(site.pos.x, 0, site.pos.z), isShiftDown));
    mapRoot.addControl(icon);
    zoomIndependentControls.push(icon);
    return icon;
  });
  const secretMarkers = SECRET_SITES.map((site, i) => {
    const icon = new TextBlock("secret-" + i, "✦");
    icon.widthInPixels = icon.heightInPixels = 32;
    icon.fontSize = 26;
    icon.color = "#ffd36b";
    icon.leftInPixels = site.x * BASE_SCALE;
    icon.topInPixels = site.z * BASE_SCALE;
    icon.isVisible = false;
    icon.onPointerClickObservable.add(() => fleet.orderSelectedTo(new Vector3(site.x, 0, site.z), isShiftDown));
    mapRoot.addControl(icon);
    zoomIndependentControls.push(icon);
    return icon;
  });
  /** The alien world whose capital is being stormed on foot. */
  let capital: number | undefined;

  function surveyAnomalies(shipSensors: readonly Sensor[]) {
    relicShips.forEach((site,i)=>{
      if(!surveyed.has(site.id)&&!surveyed.has(-site.id)&&surveySite(site.pos,shipSensors)!=="unknown"){
        surveyed.add(site.id);
        notify(tr("Épave antique · approchez un vaisseau à moins de 4 unités"),site.pos);
      }
      relicMarkers[i].isVisible=surveyed.has(site.id);
    });
    sites.forEach((site, i) => {
      if (surveyed.has(-site.id)) return;
      const status = surveySite(site.pos, shipSensors);
      if (status === "unknown") return;
      if (status === "seen") {
        if (!surveyed.has(site.id)) {
          surveyed.add(site.id);
          markers[i].isVisible = true;
          notify(`Anomalie : ${site.name}. Approchez un vaisseau.`, site.pos);
        }
        return;
      }
      markers[i].isVisible = false;
      surveyed.delete(site.id);
      surveyed.add(-site.id);
      if(site.resource==="xp"||site.resource==="tools")record.relics++;
      let gain: number = site.amount;
      if (site.resource === "xp") {
        commanderXp += gain;
        notify(`Technologie ancienne : recherches accélérées de ${Math.round(100 * (1 - researchFactor() / ruler().researchTimeFactor))} %.`);
      } else {
        const before = homeTarget.storage[site.resource];
        depositTo(homeTarget.storage, site.resource, gain, homeTarget.capacity);
        gain = homeTarget.storage[site.resource] - before;
      }
      const unit = site.resource === "xp" ? "XP" : RESOURCE_LABELS[site.resource];
      notify(`Analyse terminée · ${site.name} · +${Math.floor(gain)} ${unit}`, site.pos);
      refreshHud();
    });
  }

  const navigation = new Navigation(
    fleet.selectedShips,
    (ship: ColonistShip) => sensors.find(sensor => sensor.pos === ship.mapPosition)?.range ?? STANDARD_SCAN_RANGE,
    ship => fleet.shipSpeed(ship) * speed, fleet.waypoints, fleet.surveyDestination
  );
  mapRoot.addControl(navigation);

  const pins: { x: number; z: number; icon: TextBlock }[] = [];
  function addPin(x: number, z: number) {
    const icon = new TextBlock("mapPin", "⚑");
    icon.color = "#ffad72";
    icon.fontSize = 26;
    icon.widthInPixels = icon.heightInPixels = 32;
    icon.leftInPixels = x * BASE_SCALE;
    icon.topInPixels = z * BASE_SCALE;
    icon.isHitTestVisible = false;
    icon.zIndex = 2;
    mapRoot.addControl(icon);
    pins.push({ x, z, icon });
  }
  for (const pin of savedData?.pins ?? []) addPin(pin.x, pin.z);
  function togglePin() {
    const scale = BASE_SCALE * mapRoot.scaleX;
    const x = -mapRoot.leftInPixels / scale, z = -mapRoot.topInPixels / scale;
    const at = pins.findIndex(p => Math.hypot(p.x - x, p.z - z) * scale < 22);
    if (at >= 0) pins.splice(at, 1)[0].icon.dispose();
    else if (pins.length < 12 && Math.hypot(x, z) <= radarRadius) addPin(x, z);
    else notify("Placez au maximum 12 repères dans la galaxie.");
  }

  const radar = createMinimap(ui, scene, {
    order: (x, z) => fleet.orderSelectedTo(new Vector3(x, 0, z), isShiftDown),
    view() {
      const scale = BASE_SCALE * mapRoot.scaleX;
      const { width, height } = ui.getSize();
      return { x: -mapRoot.leftInPixels / scale, z: -mapRoot.topInPixels / scale, width: width / scale, height: height / scale };
    },
    contacts: () => [
      ...pins.map(({ x, z }) => ({ x, z, color: "#ffad72" })),
      ...enemy.raiders.filter(r => r.image.isVisible).map(r => ({ x: r.mapPosition.x, z: r.mapPosition.z, color: "#ff6249" })),
      ...relicShips.filter(site=>surveyed.has(site.id)).map(site=>({...site.pos,color:"#94faff"})),
      ...sites.filter(site => surveyed.has(site.id)).map(site => ({ ...site.pos, color: site.color })),
    ],
    bodies: solarSystem,
    radius: radarRadius,
    exploration,
    groups: [fleet.colonistShips, fleet.cargoShips, combatShips, supportShips, radarShips],
    register: registerBodyControl,
    jumpTo(mapX, mapZ) {
      mapRoot.leftInPixels = -mapX * BASE_SCALE * mapRoot.scaleX;
      mapRoot.topInPixels = -mapZ * BASE_SCALE * mapRoot.scaleY;
    },
  });

  // ---------------------------------------------------------------------
  // Per-frame ship movement
  // ---------------------------------------------------------------------
  function scan(position: Vector3, range: number) {
    range=(range+(hasTech(record,6)?2:0))*solarRange(record.event)*powerGain(extra.power[3]);
    sensors.push({ pos: position, range });
    exploration.scan(position, range);
    scanFromShip(position, range, solarSystem, discovered, revealBody);
  }

  function updateWorld(dt: number) {
    if (pause.isPaused() || !isFinite(dt) || dt <= 0) return;

    if (!gameOver) {
      updateExpansion(dt);
      congressTick(extra.congress,record,empire.state.aliens,dt);
      stepFrontiers(dt);
      playMs += dt * 1000;
      if(record.event!==1)probe.update(dt);
    }
    for (const globe of globes) globe.update(dt);
    nebula.update(dt, mapRoot.leftInPixels, mapRoot.topInPixels, mapRoot.scaleX);
    for (const group of [fleet.colonistShips, fleet.cargoShips, combatShips, supportShips, radarShips]) {
      for (const ship of group) {
        if (!ship.target) continue;
        const exit = empire.portalArrival(ship.mapPosition, ship.target);
        if (exit) ship.mapPosition.set(exit.x, 0, exit.z);
      }
    }
    fleet.move(dt);
    applyEnvironment([...fleet.colonistShips, ...fleet.cargoShips, ...combatShips, ...supportShips, ...radarShips],dt,placeMarker);
    sensors.length = 0;
    for (const target of allDevelopTargets) {
      const range = (target === homeTarget ? INITIAL_REVEAL_RADIUS : 7) + empire.surveillanceRange(target.key);
      sensors.push({ pos: target.mapPosition, range });
    }

    for (const group of [fleet.colonistShips, fleet.cargoShips, combatShips]) {
      for (const ship of group) scan(ship.mapPosition, STANDARD_SCAN_RANGE);
    }
    for (const ship of supportShips) {
      const range = ship.role === "scout" ? SCOUT_SCAN_RANGE : STANDARD_SCAN_RANGE;
      scan(ship.mapPosition, range);
    }
    for (const ship of radarShips) scan(ship.mapPosition, RADAR_SCAN_RANGE);
    // A scout next to an enemy base keeps it under watch, without raising the alert.
    for (const base of watchedBases(supportShips.filter((s) => s.role === "scout").map((s) => s.mapPosition), enemy.bases)) {
      base.intelUntil = Math.max(base.intelUntil ?? 0, playMs + SCOUT_INTEL_MS);
    }

    if (!gameOver) {
      enemy.advance(dt);
      empire.update(dt);
      const mobile=sensors.slice(allDevelopTargets.length);
      surveyAnomalies(mobile);
      clouds.forEach((c,i)=>{
        if(!cloudMarkers[i].isVisible && mobile.some(s=>distance(s.pos,c)<12)){
          cloudMarkers[i].isVisible=true;extra.cosmos.clouds.push(i);
          notify(tr("Nébuleuse détectée · embuscade possible"));
        }
      });
    }
    zones.forEach((zone,i) => {if(inSight(zone.pos,sensors)) zoneMarkers[i].isVisible = true;});
    fog.setSensors(sensors);
    for (const raid of enemy.raiders) raid.image.isVisible = inSight(raid.mapPosition, sensors);
    for (const base of enemy.bases) {
      const seen = base.alive && discovered[base.planetIndex] && (inSight(base.pos, sensors) || (record.event!==1 && intelRemaining(base, playMs) > 0));
      base.ring.isVisible = base.badge.isVisible = seen;
    }
    battleFx.update(dt);

    colonizeButton.isVisible =
      selection.colonist !== null &&
      decorativePlanets.some(
        (p) =>
          !p.colonized &&
          !empire.isClaimed(p.index) && !enemy.baseByIndex.get(p.index)?.alive &&
          Vector3.Distance(selection.colonist!.mapPosition, p.pos) <= COLONIZE_RANGE
      );

    queue.tick(dt * 1000);
  }
  scene.onBeforeRenderObservable.add(() => updateWorld((engine.getDeltaTime() / 1000) * speed));

  // ---------------------------------------------------------------------
  // Right-click colonize: hit-tested manually against raw pointer coordinates
  // rather than via GUI control click observables, since button-aware picking
  // on Babylon GUI controls is not reliable across browsers/pointer types.
  // ---------------------------------------------------------------------
  function markPlanetColonized(planet: DecorativePlanet) {
    if (planet.colonized) return;
    planet.colonized = true;
    planet.colonizedRing.isVisible = true;
    planet.globe.widthInPixels = planet.globe.heightInPixels = planet.sizePx = 44;
    const construct=extra.cosmos.settlements[planet.index];
    if(construct==="machine"||construct==="habitat"){
      const belt=new Ellipse("ringworld-"+planet.index);
      belt.widthInPixels=82;belt.heightInPixels=construct==="machine"?41:27;
      belt.rotation=construct==="machine"?Math.PI/4:-Math.PI/6;
      belt.color=construct==="machine"?"#f8c378":"#72ffdc";
      belt.thickness=3;belt.isHitTestVisible=false;
      belt.leftInPixels=planet.pos.x*BASE_SCALE;belt.topInPixels=planet.pos.z*BASE_SCALE;
      belt.zIndex=2;mapRoot.addControl(belt);zoomIndependentControls.push(belt);
    }
    planet.globe.settlement = planet.developTarget;planet.globe.development=sector(extra,planet.developTarget.key);
    frames.push({ image: planet.colonizedRing, draw: cachedPlanetSvg(planet.developTarget, (b) => frameSvg(frameLook(b), false)), drawn: "" });
    // The badge reaches below the planet: move the name out of its way.
    planet.nameLabel.topInPixels = planet.colonizedRing.topInPixels + 50;
    // The colonists aboard the transport ship become this planet's first citizens.
    planet.developTarget.population = COLONY_BASE_POPULATION;
    planet.developTarget.populationCap = COLONY_BASE_POPULATION_CAP;
    allDevelopTargets.push(planet.developTarget);
    ownedPlanetsCount++;
    refreshPlanetsStat();
    notify(`${planet.name} colonisée !`, planet.pos);
    playSfx("colonize");
    stats.planetsColonized++;
    sequence(planet.name,planet.pos);
  }

  function overRadar(evt: MouseEvent) {
    return radar.isVisible && Math.hypot(evt.offsetX - radar.centerX, evt.offsetY - radar.centerY) <= radar.widthInPixels * radar.scaleX / 2;
  }

  function tryColonizeAt(evt: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const clickX = evt.clientX - rect.left - rect.width / 2;
    const clickY = evt.clientY - rect.top - rect.height / 2;

    for (const planet of decorativePlanets) {
      if (primitive(planet.index) || planet.colonized || empire.isClaimed(planet.index) || enemy.baseByIndex.get(planet.index)?.alive) continue;
      const screenX = mapRoot.leftInPixels + planet.pos.x * BASE_SCALE * mapRoot.scaleX;
      const screenY = mapRoot.topInPixels + planet.pos.z * BASE_SCALE * mapRoot.scaleY;
      const hitRadius = (planet.sizePx / 2) * mapRoot.scaleX + 6;
      const dx = clickX - screenX;
      const dy = clickY - screenY;
      if (dx * dx + dy * dy > hitRadius * hitRadius) continue;

      if (fleet.isColonistShipAt(planet.pos)) {
        markPlanetColonized(planet);
      }
      return;
    }
  }

  /** The reliable, device-agnostic path: colonize whichever planet the selected ship is sitting on. */
  function tryColonizeFromSelectedShip() {
    if (!selection.colonist) return;
    const planet = decorativePlanets.find(
      (p) =>
        !primitive(p.index) && !p.colonized &&
        !empire.isClaimed(p.index) && !enemy.baseByIndex.get(p.index)?.alive &&
        Vector3.Distance(selection.colonist!.mapPosition, p.pos) <= COLONIZE_RANGE
    );
    if (!planet) return;
    markPlanetColonized(planet);
  }

  // ---------------------------------------------------------------------
  // Map pan (drag) + zoom (wheel) — moves/scales mapRoot; children ride along.
  // ---------------------------------------------------------------------
  const box = new Rectangle("selectionRectangle");
  box.isHitTestVisible = false;
  box.color = "#72ffe0";
  box.background = "#55ffd728";
  box.thickness = 1;
  box.isVisible = false;
  box.zIndex = 5;
  ui.addControl(box);
  let selecting = false;
  function worldAt(x: number, y: number) {
    const rect = canvas.getBoundingClientRect();
    return new Vector3((x - rect.left - rect.width / 2 - mapRoot.leftInPixels) / (BASE_SCALE * mapRoot.scaleX),
      0, (y - rect.top - rect.height / 2 - mapRoot.topInPixels) / (BASE_SCALE * mapRoot.scaleY));
  }
  function cancelSelection() {
    selecting = isPointerDown = box.isVisible = false;
    isShiftDown = false;
  }
  window.addEventListener("blur", cancelSelection);
  canvas.addEventListener("pointercancel", cancelSelection);
  let isPointerDown = false;
  let hasDragged = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastX = 0;
  let lastY = 0;

  // Two fingers on the map zoom it.
  const fingers = new Map<number, { x: number; y: number }>();
  let pinching = false;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onFingerDown = (e: PointerEvent) => {
    if (e.pointerType !== "touch" || suspended) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) pinching = true;
  };
  const onFingerMove = (e: PointerEvent) => {
    if (!fingers.has(e.pointerId)) return;
    const before = fingers.size === 2 ? spread() : 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (before > 0) changeZoom(Math.min(MAX_ZOOM, Math.max(dynamicMinZoom, (mapRoot.scaleX * spread()) / before)));
  };
  const onFingerUp = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (fingers.size === 0) pinching = false;
  };
  canvas.addEventListener("pointerdown", onFingerDown);
  canvas.addEventListener("pointermove", onFingerMove);
  canvas.addEventListener("pointerup", onFingerUp);
  canvas.addEventListener("pointercancel", onFingerUp);

  scene.onPointerObservable.add((pointerInfo) => {
    switch (pointerInfo.type) {
      case PointerEventTypes.POINTERDOWN: {
        const evt = pointerInfo.event as PointerEvent;
        if (overRadar(evt)) return;
        if (evt.button === 2) {
          tryColonizeAt(evt);
          return;
        }
        selecting = (evt.shiftKey || !!mobile?.box) && evt.button === 0;
        isPointerDown = true;
        hasDragged = false;
        dragStartX = evt.clientX;
        dragStartY = evt.clientY;
        lastX = evt.clientX;
        lastY = evt.clientY;
        break;
      }
      case PointerEventTypes.POINTERMOVE: {
        if (pinching) isPointerDown = false;
        if (!isPointerDown) return;
        const evt = pointerInfo.event as PointerEvent;
        if (!hasDragged) {
          const totalDx = evt.clientX - dragStartX;
          const totalDy = evt.clientY - dragStartY;
          if (Math.abs(totalDx) > DRAG_THRESHOLD_PX || Math.abs(totalDy) > DRAG_THRESHOLD_PX) {
            hasDragged = true;
          }
        }
        if (hasDragged && selecting) {
          const rect = canvas.getBoundingClientRect();
          box.isVisible = true;
          box.widthInPixels = Math.abs(evt.clientX - dragStartX);
          box.heightInPixels = Math.abs(evt.clientY - dragStartY);
          box.leftInPixels = (evt.clientX + dragStartX - rect.width) / 2 - rect.left;
          box.topInPixels = (evt.clientY + dragStartY - rect.height) / 2 - rect.top;
        } else if (hasDragged) {
          mapRoot.leftInPixels += evt.clientX - lastX;
          mapRoot.topInPixels += evt.clientY - lastY;
        }
        lastX = evt.clientX;
        lastY = evt.clientY;
        break;
      }
      case PointerEventTypes.POINTERUP: {
        if (selecting && box.isVisible && !pinching) {
          const evt = pointerInfo.event as PointerEvent;
          if(mobile)mobile.box=false;
          fleet.selectRectangle(worldAt(dragStartX, dragStartY), worldAt(evt.clientX, evt.clientY), evt.ctrlKey);
        }
        selecting = box.isVisible = false;
        isPointerDown = false;
        hasDragged = false;
        break;
      }
    }
  });

  // ---------------------------------------------------------------------
  // GUI: OGame-style top resource bar
  // ---------------------------------------------------------------------
  const topBar = createTopBar(ui);

  // ---------------------------------------------------------------------
  // GUI: notifications ("toast") — a lightweight event log so a completed
  // build, a colonization, or a newly claimed node don't pass by silently.
  // ---------------------------------------------------------------------
  const showNotification = createNotifications(ui);
  // Assigned once the side panels exist; events raised before that still reach the journal array.
  let journalView: ReturnType<typeof createJournalPanel> | undefined;
  /** Suppressed while replaying a save on load — those events already happened, nothing "new" to announce. */
  let suppressNotifications = false;

  // Colorblind-safe palette — swaps the afford/can't-afford tile colors (the one color-coded
  // signal that actually gates a gameplay decision) from red/green to blue/orange.
  let colorblindMode = localStorage.getItem("orbitalConquest.accessibility.colorblind") === "1";
  const PROCLAIMED: SpeechKind[] = ["objective", "era", "defended", "hit", "alert", "conquest", "setback", "colony", "truce", "war"];
  function notify(message: string, pin?: Pick<Vector3,"x"|"z">) {
    if (suppressNotifications) return;
    const entry = { at: Date.now(), text: message };
    journal.push(entry);
    if (journal.length > JOURNAL_MAX_ENTRIES) journal.shift();
    journalView?.refresh();
    const { kind, quote } = speechFor(entry, ruler().voice);
    if (suspended && (kind === "alert" || kind === "hit")) onMissionAlert(message);

    // Only the events that matter get the ruler's voice; routine ones stay discreet.
    const grave = kind === "alert" || kind === "hit";
    if (grave || PROCLAIMED.includes(kind) || /construit|passe au niveau|Anomalie|Analyse terminée|Projet orbital terminé|Mission réussie/.test(message)) speak(message, grave);
    const position = pin ?? notificationPosition(message, allDevelopTargets);
    showNotification(message, PROCLAIMED.includes(kind) ? { quote, emblem: profile.emblem, grave } : undefined,
      position ? () => focusOnPlanet(position) : undefined);
  }

  function refreshPlanetsStat() {
    topBar.set("planet", `${ownedPlanetsCount}/${solarSystem.length}`, "planètes");
  }

  function refreshHomeIntegrityStat() {
    const hurt = homeIntegrity < HOME_INTEGRITY_MAX * 0.4;
    topBar.set("shield", `${Math.round(homeIntegrity)}/${HOME_INTEGRITY_MAX}`, "intégrité", hurt ? THEME.danger : THEME.muted);
  }

  // ---------------------------------------------------------------------
  // GUI: victory/defeat overlay
  // ---------------------------------------------------------------------
  function restartGame() {
    if(!checkpoint())return notify("Archivage impossible.");
    sessionStorage.removeItem(SAVE_KEY + ".paused");
    window.localStorage.removeItem(SAVE_KEY);
    window.location.reload();
  }
  function endSummary(): Array<[string, string]> {
    return [
      ["Ère atteinte", ERA_NAMES[currentEraIndex]],
      ["Planètes tenues", `${ownedPlanetsCount}/${solarSystem.length}`],
      ["Vaisseaux construits", `${stats.shipsBuilt}`],
      ["Missions réussies", `${stats.missionsWon}`],
      ["Raids repoussés", `${stats.raidsRepelled}`],
      ["Bases ennemies détruites", `${stats.aiBasesDestroyed}`],
    ];
  }
  function showGameOverOverlay(won: boolean) {
    showEndOfGame(ui, {
      speech: won ? "Plus aucune bannière ne se dresse contre la nôtre." : "Ainsi s'achève notre règne. Que d'autres fassent mieux.",
      summary: endSummary(),
      title: won ? "VICTOIRE" : "DÉFAITE",
      text: won ? "Toutes les bases ennemies sont détruites." : "L'intégrité de la base est tombée à zéro.",
      color: won ? "#4ae2a0" : "#e24a4a",
      buttonLabel: "Nouvelle partie",
      onClick: restartGame,
    });
  }


  function triggerDefeat() {
    if (gameOver) return;
    gameOver = "defeat";
    if(record.survival){
      try{localStorage.setItem(boardKey,JSON.stringify([...scores(),record.wave].sort((a,b)=>b-a).slice(0,5)))}catch{ /* Storage unavailable. */ }
    }
    playSfx("defeat");
    showGameOverOverlay(false);
  }

  function refreshHud() {
    // This bar always shows the HOME planet's storage specifically — colonized planets keep
    // their own separate stock, visible only in their own development panel.
    const s = homeTarget.storage;
    const income = districtOutput(extra.regions,homeTarget,production(extra,"home",policyIncome(record,computeProduction(homeTarget.buildings, homeTarget.specialization, alloysDiscovered))),occupied);
    for (const [index, node] of resourceNodeClaims) {
      if (node.isOwned()) income[solarSystem[index].yieldType] += Math.min(MINERALS_PER_TICK, node.getRemaining());
    }
    for (const resource of ["minerals", "energy", "tools", "alloys"] as const satisfies readonly StatId[]) {
      if (resource === "alloys" && !alloysDiscovered) {
        topBar.set(resource, "—", "alliages");
      } else if (s[resource] >= homeTarget.capacity) {
        topBar.set(resource, `${Math.floor(s[resource])}`, "stock plein", THEME.warning);
      } else {
        const perMinute = Math.round((income[resource] * 60_000) / PASSIVE_TICK_MS);
        topBar.set(resource, `${Math.floor(s[resource])}`, `+${perMinute}/min`, perMinute > 0 ? THEME.gain : THEME.muted);
      }
    }
    topBar.set("population", `${Math.floor(homeTarget.population)}/${homeTarget.populationCap}`, "citoyens");
  }
  refreshHud();
  refreshPlanetsStat();
  refreshHomeIntegrityStat();

  // ---------------------------------------------------------------------
  // Production queue: ships and building upgrades all take
  // real time to complete; only the front item actively counts down.
  // ---------------------------------------------------------------------
  const queue = createProductionQueue(ui, (order) => completeOrder(order));
  const productionQueue = queue.items;
  const queueProduction = queue.add;
  const isQueued = queue.isQueued;

  function completeOrder(order: ProductionOrder) {
    if (order.type === "era") {
      const era = ERAS[currentEraIndex];
      if (!era) return;
      currentEraIndex++;
      sequence(tr(era.name),townCenterPos);
      if (era.discoversAlloys) alloysDiscovered = true;
      if (currentDevelopTarget === homeTarget) rebuildDevelopRows();
      notify(`Nouvelle ère : ${era.name}.`);
      playSfx("era");
      stats.erasCompleted++;

      return;
    }
    const target = allDevelopTargets.find((t) => t.key === order.targetKey);
    if (!target) return;
    if (order.type === "building") {
      const b = target.buildings.find((candidate) => candidate.id === order.buildingId);
      if (!b) return;
      b.level++;
      if (b.id === "habitat") target.populationCap += 2;
      if (b.id === "farm") target.populationCap += 1;
      if (b.id === "warehouse") target.capacity += 200;
      refreshHud();
      if (currentDevelopTarget === target) refreshDevelopPanel();
      notify(`${target.getName()} : ${buildingDisplayName(b)} passe au niveau ${b.level}.`, target.mapPosition);
      playSfx("build");
      stats.buildingsUpgraded++;
      return;
    }
    const origin = target.mapPosition;
    if (order.kind === "transport") fleet.spawnColonistShip(origin);
    else if (order.kind === "cargo") fleet.spawnCargoShip(origin);
    else if (order.kind === "combat") fleet.spawnCombatShip(origin);
    else if (order.kind === "frigate") fleet.spawnCombatShip(origin, true);
    else if (order.kind === "carrier") fleet.spawnCombatShip(origin, false, true);
    else if (isSupportRole(order.kind)) fleet.spawnSupportShip(order.kind, origin);
    else fleet.spawnRadarShip(origin);
    if (currentDevelopTarget === target) refreshDevelopPanel();
    notify(`${SHIP_DEFS.find((def) => def.kind === order.kind)?.label} construit à ${target.getName()}.`, target.mapPosition);
    playSfx("build");
    stats.shipsBuilt++;
  }

  // ---------------------------------------------------------------------
  // Guided objectives, incursions and ground assaults
  // ---------------------------------------------------------------------
  const incursion: IncursionState = savedData?.incursion ?? createIncursionState();
  let objectiveIndex = savedData?.objectiveIndex ?? 0;
  const missions = createMissionLaunch(
    diplomacy,
    onLaunchMission,
    (context) => {
      setSpeed(1);
      if (context.kind === "assault" || context.kind === "sabotage" || context.kind === "infiltration") breakTruce();
      // Save the cooldown so reloading mid-mission cannot skip it.
      if (context.kind !== "incursion") missionReadyAt = Date.now() + MISSION_COOLDOWN_MS;
      saveGame();
    },
    () => notify("Chargement de la mission impossible. Réessayez."),
  );

  const cornerStack = new StackPanel("cornerStack");
  cornerStack.widthInPixels = 220;
  cornerStack.spacing = 6;
  cornerStack.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  cornerStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  cornerStack.leftInPixels = -12;
  // Raised above the dock, which can reach this far on narrow windows.
  cornerStack.topInPixels = -84;
  ui.addControl(cornerStack);

  const ancientButton=createButton("ancientVisit",tr("Explorer l’épave antique"),{width:220,height:48,background:"#175364"},()=>{
    const site=relicShips.find(canDock);
    if(site)dockAncient(site);
  });
  ancientButton.isVisible=false;
  cornerStack.addControl(ancientButton);
  const incursionButton = createButton("incursionButton", "", { width: 220, height: 36, background: "#8a2a2a" }, () => {
    if (incursion.remainingMs <= 0) return;
    startMission({ planetName: "Base", specialization: "balanced", eraIndex: currentEraIndex, kind: "incursion" });
  });
  cornerStack.addControl(incursionButton);

  const sabotageDelayMs = 90_000;
  const troopsAt = () => fleet.supportShips.filter((s) => s.role === "troop").map((s) => s.mapPosition);
  function launchOffensive(kind: "assault" | "sabotage" | "infiltration", base = assaultTarget()) {
    if (!base || missionCooldownRemaining(missionReadyAt, pause.now()) > 0) return;
    const planet = decorativePlanets.find((p) => p.index === base.planetIndex);
    const troops = kind === "assault" ? assaultSupport(troopsAt(), base.pos) : null;
    if (troops?.backed) notify("Les troupes du transport appuient l'assaut : -30 % de dégâts subis, +25 % de butin.");
    startMission(
      {
        planetName: planet?.name ?? "Base ennemie",
        specialization: planet?.developTarget.specialization ?? "balanced",
        eraIndex: currentEraIndex,
        kind,
        leader: diplomacy.leader,
        ...(troops?.backed ? { damageFactor: troops.damageFactor, lootFactor: troops.lootFactor } : {}),
      },
      base.planetIndex
    );
  }
  const sabotageButton = createButton("sabotageButton", "", { width: 220, height: 36, background: "#205368" },
    () => launchOffensive("sabotage"));
  cornerStack.addControl(sabotageButton);
  const assaultButton = createButton("assaultButton", "", { width: 220, height: 36, background: "#6a2a5a" },
    () => launchOffensive("assault"));
  cornerStack.addControl(assaultButton);

  const objectiveCard = createCard("objectiveCard", 210, 60);
  glass(objectiveCard);
  objectiveCard.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  objectiveCard.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  objectiveCard.leftInPixels = 12;
  objectiveCard.topInPixels = 66;
  ui.addControl(objectiveCard);
  const objectiveText = new TextBlock("objectiveText", "");
  objectiveText.color = "#a9ffeb";
  objectiveText.fontSize = 12;
  objectiveText.textWrapping = true;
  objectiveCard.addControl(objectiveText);

  function breakTruce() {
    if (diplomacy.stance !== "truce") return;
    declareWar(diplomacy);
    notify("La trêve est rompue : c'est la guerre.");
    leaderSays("broken");
  }

  function leaderSays(event: LeaderEvent) {
    diplomacy.said = event;
    const leader = leaderOf(diplomacy);
    showNotification(`${leader.name}, ${leader.title.toLowerCase()}`, { quote: leader.lines[event], emblem: "flag", grave: true });
  }

  function progress(): Progress {
    return {
      eraIndex: currentEraIndex,
      planets: ownedPlanetsCount,
      shipsBuilt: stats.shipsBuilt,
      missionsWon: stats.missionsWon,
      raidsRepelled: stats.raidsRepelled,
      basesDestroyed: stats.aiBasesDestroyed,
      tributes: diplomacy.tributes,
      commanderLevel: commanderLevel(commanderXp),
      won: extra.victories ? profile.difficulty : null,
    };
  }

  function checkCampaign() {
    const next = currentChapter(progress(), chapter);
    if (next === chapter) return;
    chapter = next;
    const opened = CHAPTERS[chapter];
    notify(opened ? `Nouveau chapitre : ${opened.title}. Voir Partie, Histoire.` : "L'histoire est achevée. Voir Partie, Histoire.");
  }

  function checkAchievements() {
    const fresh = unlock(records, progress());
    if (fresh.length === 0) return;
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    for (const achievement of fresh) notify(`Succès débloqué : ${achievement.label}.`);
  }

  function recordVictory() {
    if (recordWin(records, profile.difficulty, playMs)) localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  }

  function payTribute() {
    if (!spendFrom(homeTarget.storage, tributeCost(diplomacy))) {
      notify("La base n'a pas de quoi payer ce tribut.");
      return;
    }
    signTruce(diplomacy);
    leaderSays("tribute");
    [...enemy.raiders].forEach(enemy.destroyRaider);
    notify("Trêve conclue : l'ennemi rappelle ses raids.");
    refreshHud();
    saveGame();
  }

  function chooseSpaceMission(planet: DevelopTarget, display = ui, depart?: () => void, cancel?: () => void) {
      const ready = () => isSpaceProgramUnlocked() && missionCooldownRemaining(missionReadyAt, pause.now()) <= 0;
      if (!ready()) return;
      let hull = chosenHull();
      const context = (goal: SpaceGoal): MissionContext => ({
        planetName: planet.getName(),
        specialization: planet.specialization,
        eraIndex: currentEraIndex,
        kind: "space",
        goal,
        hull,
      });
      const titles: Record<SpaceGoal, string> = {
        fighters: "Chasse aux pirates",
        escort: "Escorte d'un cargo",
        mothership: "Assaut du vaisseau-mère",
        mining: "Extraction sous le feu",
      };
      const sorties = SPACE_GOALS.map((goal) => {
        const { minerals, energy, tools } = planMission(context(goal)).reward;
        return { id: goal, title: titles[goal], reward: `+${minerals} minerais · +${energy} énergie · +${tools} outils` };
      });
      showSortieChoice(display, sorties, (goal, picked) => {
        if (!ready()) return;
        hull = picked;
        depart?.();
        startMission(context(goal as SpaceGoal));
      }, cancel);
  }

  function startMission(request: MissionContext, baseIndex?: number) {
    const context: MissionContext = {
      ...request,
      carrierSupport:combatShips.some(u=>u.carrier),
      gear:extra.gear, vehicle:extra.vehicle,
      stealthLevel,
      damageFactor: difficulty().missionDamageFactor * (request.damageFactor ?? 1),
      commanderLevel: commanderLevel(commanderXp),
    };
    void missions.start(context, baseIndex);
  }

  function assaultTarget(): AiBase | undefined {
    if (gameOver || !isSpaceProgramUnlocked()) return undefined;
    return enemy.bases.filter(b=>b.alive&&discovered[b.planetIndex]).sort((a,b)=>a.pos.length()-b.pos.length())[0];
  }

  function refreshCorner() {
    ancientButton.isVisible=relicShips.some(canDock);
    incursionButton.isVisible = incursion.remainingMs > 0;
    if (incursionButton.textBlock) {
      incursionButton.textBlock.text = `Incursion ! Repousser (${formatMs(incursion.remainingMs)})`;
    }
    const base = assaultTarget();
    assaultButton.isVisible = Boolean(base);
    const cooldown = missionCooldownRemaining(missionReadyAt, pause.now());
    sabotageButton.isVisible = Boolean(base);
    sabotageButton.isEnabled = cooldown <= 0;
    if (sabotageButton.textBlock) {
      sabotageButton.textBlock.text = cooldown > 0
        ? `Sabotage dans ${formatMs(cooldown)}`
        : `Saboter · retarder le raid de ${sabotageDelayMs / 1000} s`;
    }
    assaultButton.background = cooldown > 0 ? "#3a3a3a" : "#6a2a5a";
    if (assaultButton.textBlock) {
      assaultButton.textBlock.text =
        cooldown > 0
          ? `Assaut au sol dans ${formatMs(cooldown)}`
          : `Assaut au sol (${base?.assaults ?? 0}/${ASSAULTS_TO_DESTROY_BASE})${base && assaultSupport(troopsAt(), base.pos).backed ? " · troupes en place" : ""}`;
    }
    const objective = OBJECTIVES[objectiveIndex];
    objectiveCard.isVisible = !coarse && Boolean(objective);
    if (objective) {
      const reward = formatCost(objective.reward).join(", ");
      objectiveText.text = `Objectif ${objectiveIndex + 1}/${OBJECTIVES.length}\n${objective.label}\nRécompense : ${reward}`;
    }
  }

  function checkObjectives() {
    const result = advanceObjectives(objectiveIndex, {
      nodesClaimed: stats.nodesClaimed,
      farmLevel: buildingLevel(homeTarget.buildings, "farm"),
      extractorLevel: buildingLevel(homeTarget.buildings, "extractor"),
      eraIndex: currentEraIndex,
      missionsWon: stats.missionsWon,
      shipsBuilt: stats.shipsBuilt,
      planetsColonized: stats.planetsColonized,
      aiBasesDestroyed: stats.aiBasesDestroyed,
    });
    objectiveIndex = result.index;
    for (const objective of result.completed) {
      depositReward(objective.reward);
      notify(`Objectif atteint : ${objective.label}.`);
      playSfx("claim");
    }
  }

  function depositReward(reward: Partial<PlanetStorage>) {
    const deposit = calculateRewardDeposit(homeTarget.storage, reward, homeTarget.capacity);
    Object.assign(homeTarget.storage, deposit.storage);
    refreshHud();
    return deposit;
  }

  function loseIncursion() {
    sackStorage(homeTarget.storage);
    notify("L'incursion a pillé la base : 30 % du stock perdu.");
    breakBuildings(homeTarget, 2);
    playSfx("raidDamage");
    refreshHud();
  }

  function tickWorldEvents(dtMs: number) {
    // The timer holds while the player is down there fighting it.
    if (!missions.defending) {
      const event = tickIncursion(incursion, dtMs, !gameOver && isSpaceProgramUnlocked());
      if (event === "started") {
        notify("Incursion ennemie près de la base ! Repoussez-la avant le pillage.");
        playSfx("raidWarning");
      } else if (event === "expired") {
        loseIncursion();
      }
    }
    checkObjectives();
    checkAchievements();
    checkCampaign();
    refreshCorner();
  }

  
  function concludeSiege(id: number, won: boolean) {
    const world = decorativePlanets.find((p) => p.index === id);
    const owner = empire.state.aliens.findIndex((a) => a.claims.includes(id));
    if (!world || world.colonized || owner < 0) return;
    if (!won) {
      record.siege[id] = 20;
      notify(tr("Assaut de la capitale repoussé · défenses reconstituées"));
      return;
    }
    const alien = empire.state.aliens[owner];
    reputation(extra.congress, owner, -18);
    alien.claims = alien.claims.filter((index) => index !== id);
    sector(extra, world.developTarget.key).former = owner;
    markPlanetColonized(world);
    delete record.siege[id];
    capture(extra.intrigue, owner);
    notify(tr("Capitale conquise") + " · " + world.name);
  }

  function finishMission(result: MissionResult) {
    const mission = missions.finish();
    if (!mission) return;
    
    const kind = mission.context.kind ?? "expedition";
    if (kind === "expedition" && result.success && mission.context.biome) {
      const colony = decorativePlanets.find((p) => p.index === mission.baseIndex && p.colonized)?.developTarget;
      if (colony?.biome && (colony.samples ?? 0) < 3) {
        colony.samples = (colony.samples ?? 0) + 1;
        notify(`${colony.biome.rareResource} · ${colony.samples}/3 · +${60_000 / PASSIVE_TICK_MS} ${RESOURCE_LABELS[colony.biome.bonus]}/min si production active`);
      }
    }
    const { stored, overflow } = depositReward(result.reward);
    if (result.success) { stats.missionsWon++;extra.operations++;if(extra.operations%5===0){extra.gear|=8;notify("Artefact de commandement · +10 % de dégâts");} }
    const levelBefore = commanderLevel(commanderXp);
    commanderXp += missionXp(result.success, kind);
    const level = commanderLevel(commanderXp);
    if (level > levelBefore) notify(`Promotion : commandant niveau ${level} (${PERKS[level]}).`);
    if (kind !== "incursion") missionReadyAt = Date.now() + MISSION_COOLDOWN_MS;

    if (kind === "incursion") {
      endIncursion(incursion);
      if (result.success) notify("Incursion repoussée.");
      else loseIncursion();
    } else if (kind === "infiltration" && result.success) {
      for (const base of enemy.bases) {
        intercept(base, playMs, "infiltration");
      }
      notify("Réseau infiltré. Surveillance des bases pendant 3 min.");
    } else if (kind === "sabotage" && result.success) {
      if (mission.baseIndex !== undefined && enemy.sabotageBase(mission.baseIndex, sabotageDelayMs)) {
        notify(`Sabotage à ${mission.context.planetName} : prochain raid retardé de ${sabotageDelayMs / 1000} s.`);
      } else {
        notify("Sabotage terminé. La base a déjà été détruite.");
      }
    } else if (kind === "assault" && capital !== undefined && mission.baseIndex === capital) {
      concludeSiege(capital, result.success);
      capital = undefined;
    } else if (kind === "assault" && result.success) {
      const base = enemy.bases.find((b) => b.planetIndex === mission.baseIndex && b.alive);
      if (base) {
        base.assaults++;
        notify(`Assaut au sol · ${mission.context.planetName} · ${base.assaults}/${ASSAULTS_TO_DESTROY_BASE}`);
        if (base.assaults >= ASSAULTS_TO_DESTROY_BASE) enemy.destroyBase(base);
        else notify(`Base de ${mission.context.planetName} ébranlée : un autre assaut la détruira.`);
      }
    } else {
      notify(result.success ? `Mission réussie à ${mission.context.planetName}.` : `Mission échouée à ${mission.context.planetName}.`);
    }
    const loot = formatCost(stored);
    const lost = formatCost(overflow);
    if (loot.length) notify(["Butin stocké", ...loot].join(" · "));
    else if (lost.length) notify("Aucun butin stocké.");
    if (lost.length) notify(["Surplus perdu", ...lost].join(" · "));
    checkObjectives();
    refreshCorner();
    if (developPanel.isVisible) refreshDevelopPanel();
    saveGame();
  }

  // ---------------------------------------------------------------------
  // Develop Planet: every colonized planet (plus the home Town Center) has its
  // own independent set of buildings; upgrading any of them feeds the same
  // shared economy. Clicking a planet (colonized or home) opens its panel.
  // ---------------------------------------------------------------------
  // ---------------------------------------------------------------------
  // Civilization eras: the whole point — space conquest doesn't exist until the
  // home planet's civilization has advanced through every prior age, discovering
  // new raw materials (Alloys, from the Bronze Age on) along the way.
  // ---------------------------------------------------------------------
  // index into ERA_NAMES; ERAS[currentEraIndex] is the next one to research
  // Dev only: ?era=4 starts a new game in that era (e.g. to reach the space program at once).
  const devEra = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get("era")) || 0 : 0;
  let currentEraIndex = savedData?.currentEraIndex ?? devEra;

  const empire = createEmpireView({
    expansion:extra,
    canAct: () => !gameOver && !suspended,
    mapRoot, interfaceRoot: ui, home: homeTarget, colonies: () => allDevelopTargets,
    canTrade: i=>![2,3].includes(record.relations[i]),
    exchange: i=>Boolean(record.exchanges & (1<<i)),
    worlds: () => decorativePlanets.map(p => ({
      index: p.index, name: p.name, pos: p.pos, specialization: p.developTarget.specialization,
      colonized: p.colonized, visible: discovered[p.index], reserved: !!enemy.baseByIndex.get(p.index)?.alive || (primitive(p.index)&&!savedData?.empire?.aliens.some(a=>a.claims.includes(p.index))),
    })),
    eraIndex: () => currentEraIndex, saved: savedData?.empire, scale: () => mapRoot.scaleX,
    onChange: () => { refreshHud(); saveGame(); },
    onComplete: colony => notify(`Projet orbital terminé à ${colony.getName()}.`),
  });

  function isSpaceProgramUnlocked(): boolean {
    return currentEraIndex >= SPACE_AGE_ERA_INDEX;
  }

  function isShipUnlocked(kind: ShipKind): boolean {
    return currentEraIndex >= SHIP_UNLOCK_ERA_INDEX[kind];
  }
  function shipUnlockEraName(kind: ShipKind): string {
    return ERA_NAMES[SHIP_UNLOCK_ERA_INDEX[kind]];
  }

  function tryAdvanceEra() {
    const nextEra = ERAS[currentEraIndex];
    if (!nextEra) return;
    if (isQueued("era-advance")) return;
    if (nextEra.requiredOwnedPlanets && ownedPlanetsCount < nextEra.requiredOwnedPlanets) {
      notify(`${nextEra.name} : il faut ${nextEra.requiredOwnedPlanets} planètes (vous en avez ${ownedPlanetsCount}).`);
      return;
    }
    const missingBuilding = (nextEra.requiredBuildings ?? []).find((req) => {
      const b = homeTarget.buildings.find((bb) => bb.id === req.id);
      return !b || b.level < req.level;
    });
    if (missingBuilding) {
      notify(`${nextEra.name} : ${buildingName(missingBuilding.id)} niveau ${missingBuilding.level} requis.`);
      return;
    }
    if (!spendFrom(homeTarget.storage, nextEra.cost)) return;
    refreshHud();
    queueProduction({ type: "era" }, `Recherche : ${nextEra.name}`, nextEra.durationMs * researchFactor());
    if (currentDevelopTarget === homeTarget) rebuildDevelopRows();
  }

  function buildingName(id: string): string {
    const found = homeTarget.buildings.find((b) => b.id === id);
    return found ? found.name : id;
  }

  function upgradeBuilding(target: DevelopTarget, b: PlanetBuilding) {
    const buildingKey = `${target.key}:${b.id}`;
    if (isQueued(buildingKey)) return; // one upgrade in flight at a time
    if (!spendFrom(target.storage, { minerals: buildingCost(b, target.capacity), tools: buildingToolsCost(b) })) return;
    refreshHud();
    const yards = supportShips.filter((s) => s.role === "builder").map((s) => s.mapPosition);
    const durationMs = (hasTech(record,4)?0.8:1)*
      (BUILDING_BASE_DURATION_MS + b.level * BUILDING_DURATION_PER_LEVEL_MS) * ruler().buildTimeFactor * builderFactor(yards, target.mapPosition);
    queueProduction(
      { type: "building", targetKey: target.key, buildingId: b.id },
      `${target.getName()} : ${buildingDisplayName(b)} niv. ${b.level + 1}`,
      durationMs
    );
    if (currentDevelopTarget === target) refreshDevelopPanel();
  }

  const shipCardOf = (target: DevelopTarget) => (def: (typeof SHIP_DEFS)[number]) =>
    shipCard(target, { ...def, buildMs: def.buildMs * empire.shipTimeFactor(target.key)*localBenefits(target).shipTime }, isQueued(`${target.key}:ship-${def.kind}`), isShipUnlocked(def.kind) ? null : shipUnlockEraName(def.kind));

  function passiveTick() {
    runCouncil();
    for (const target of allDevelopTargets) {
      if(extra.sectors[target.key]?.occupied) continue;
      if (target.population < target.populationCap) {
        const growthMult = extra.sectors[target.key]?.focus===4?2:target.specialization === "agricultural" ? 1.5 : 1;
        target.growthProgress += POPULATION_GROWTH_PER_TICK * (1 + buildingLevel(target.buildings, "farm") * 0.4) * growthMult*localBenefits(target).growth;
        const gained = Math.floor(target.growthProgress);
        if (gained > 0) {
          target.population = Math.min(target.populationCap, target.population + gained);
          target.growthProgress -= gained;
        }
      }
      const output = districtOutput(extra.regions,target,production(extra,target.key,policyIncome(record,computeProduction(target.buildings, target.specialization, alloysDiscovered, target.biome, target.samples)),target.biome?.penalty),occupied);
      for (const resource of ["minerals", "energy", "alloys", "tools"] as const) {
        if (output[resource] > 0) depositTo(target.storage, resource, output[resource], target.capacity);
      }
    }
    // Claimed resource nodes yield passively — no unit needs to sit there mining them.
    for (const [index, node] of resourceNodeClaims) {
      if (node.isOwned()) {
        const amount = node.depleteOne();
        if (amount > 0) depositTo(homeTarget.storage, solarSystem[index].yieldType, amount, homeTarget.capacity);
      }
    }
    // Combat ships slowly patch themselves up between engagements.
    for (const ship of combatShips) {
      const full = maxHpOf(ship, COMBAT_SHIP_MAX_HP);
      if (ship.hp < full) ship.hp = Math.min(full, ship.hp + COMBAT_SHIP_HP_REGEN_PER_TICK*(ship.specialty===2?3:1));
    }
    // Repair ships mend the wounded around them; drill ships bring home what the deposit beside them holds.
    const supportAt = (role: string) => supportShips.filter((s) => s.role === role).map((s) => s.mapPosition);
    repairFleet(combatShips, supportAt("repair"), COMBAT_SHIP_MAX_HP);
    carrierHeal(combatShips, COMBAT_SHIP_MAX_HP);
    for (const deposit of drilledDeposits(supportAt("drill"), solarSystem, discovered)) {
      depositTo(homeTarget.storage, deposit.yieldType, DRILL_YIELD, homeTarget.capacity);
    }
    refreshHud();
    if (developPanel.isVisible) refreshDevelopPanel();
  }
  window.setInterval(() => {
    if (!pause.isPaused()) repeatForSpeed(passiveTick);
  }, PASSIVE_TICK_MS);

  const TRANSFER_RESOURCES: Array<keyof PlanetStorage> = ["minerals", "energy", "tools", "alloys"];
  let transferResourceIndex = 0;
  const baseActions: Parameters<typeof createBasePanel>[1] = {
    onRepairIntegrity: () => {
      repairIntegrity(currentDevelopTarget);
      afterRepair();
    },
    onRepairAll: () => {
      repairEverything(currentDevelopTarget);
      afterRepair();
    },
    onCard: (tab: BaseTab, id: string) => {
      if (tab === "ships" || tab === "fleet") {
        const def = SHIP_DEFS.find((d) => d.kind === id);
        if (def) buildShip(currentDevelopTarget, def);
      } else {
        const b = currentDevelopTarget.buildings.find((candidate) => candidate.id === id);
        if (b?.damaged) repairBuilding(currentDevelopTarget, b);
        else if (b) upgradeBuilding(currentDevelopTarget, b);
      }
      refreshDevelopPanel();
    },
    onResearch: () => tryAdvanceEra(),
    // Hands off to the on-foot phase; the reward is applied to the save when the mission ends.
    onSpaceMission: () => chooseSpaceMission(currentDevelopTarget),
    onMission: () => {
      if (missionCooldownRemaining(missionReadyAt, pause.now()) > 0) return;
      const colony = decorativePlanets.find((p) => p.developTarget === currentDevelopTarget);
      startMission({
        planetName: currentDevelopTarget.getName(),
        biome: currentDevelopTarget.biome?.id,
        specialization: currentDevelopTarget.specialization,
        eraIndex: currentEraIndex,
      }, colony?.index);
    },
    onRename: (name: string) => {
      currentDevelopTarget.rename?.(name);
      refreshDevelopPanel();
    },
    onCycleResource: () => {
      transferResourceIndex = (transferResourceIndex + 1) % TRANSFER_RESOURCES.length;
      refreshDevelopPanel();
    },
    // Resources don't teleport: this sends the nearest idle cargo ship on the run.
    onTransfer: (direction: "in" | "out") => {
      if (currentDevelopTarget === homeTarget) return;
      const resource = TRANSFER_RESOURCES[transferResourceIndex];
      const [from, to] = direction === "in" ? [homeTarget, currentDevelopTarget] : [currentDevelopTarget, homeTarget];
      fleet.dispatchCargoShip(from, to, resource, CARGO_TRIP_AMOUNT);
    },
  };
  const baseView = createBasePanel(ui, baseActions);
  const developPanel = baseView.panel;

  let lastEventTick = Date.now();
  window.setInterval(() => {
    const now = Date.now();
    if (!pause.isPaused()) {
      const elapsed = now - lastEventTick;
      // The mission cooldown is a date: bring it closer by the time gained.
      if (missionReadyAt > now) missionReadyAt -= elapsed * (speed - 1);
      tickWorldEvents(elapsed * speed);
    }
    lastEventTick = now;
  }, 1000);

  function buildShip(target: DevelopTarget, def: ShipDef) {
    if (!isShipUnlocked(def.kind)) return;
    const shipKey = `${target.key}:ship-${def.kind}`;
    if (isQueued(shipKey)) return; // one ship of this kind at a time per planet
    if (target.population < CREW_PER_SHIP) {
      notify(`Pas assez de citoyens à ${target.getName()} pour un équipage.`);
      return;
    }
    if (!spendFrom(target.storage, def.cost)) return;
    target.population -= CREW_PER_SHIP;
    refreshHud();
    if (currentDevelopTarget === target) refreshDevelopPanel();
    queueProduction({ type: "ship", targetKey: target.key, kind: def.kind }, `${target.getName()} : ${def.label}`, def.buildMs * empire.shipTimeFactor(target.key));
  }

  const cardFor = (target: DevelopTarget, b: PlanetBuilding) =>
    buildingCard(target, b, isQueued(`${target.key}:${b.id}`), alloysDiscovered);

  function refreshDevelopPanel() {
    const target = currentDevelopTarget;
    const isHome = target === homeTarget;
    const s = target.storage;
    const { biome, samples = 0 } = target;
    const rates = districtOutput(extra.regions,target,production(extra,target.key,policyIncome(record,computeProduction(target.buildings, target.specialization, alloysDiscovered, biome, samples)),biome?.penalty),occupied);
    const perMinute = (value: number) => Math.round((value * 60_000) / PASSIVE_TICK_MS);
    const shown = (["minerals", "energy", "tools", "alloys"] as const).filter((r) => r !== "alloys" || alloysDiscovered);

    let subtitle = `${ERA_NAMES[currentEraIndex]} · ${Math.floor(target.population)}/${target.populationCap} citoyens`;
    if (!isHome) {
      const grace = target.graceMs > 0 ? ` (répit ${formatMs(target.graceMs)})` : "";
      const info = SPECIALIZATION_INFO[target.specialization];
      subtitle =
        `${info.label} (${info.bonus}) · ${Math.floor(target.population)}/${target.populationCap} citoyens` +
        ` · intégrité ${Math.round(target.integrity)}/${COLONY_INTEGRITY_MAX}${grace}`;
      if(biome && extra.sectors[target.key]?.terraform===3)subtitle+="\n"+tr("Monde terraformé");
      else if (biome) subtitle += `\n+25 % ${RESOURCE_LABELS[biome.bonus]} · −25 % ${RESOURCE_LABELS[biome.penalty]} · ${biome.rareResource} · ${samples}/3`;
    }

    const nextEra = ERAS[currentEraIndex];
    const eraQueued = productionQueue.some((item) => item.order.type === "era");
    const era = !nextEra
      ? { text: "Empire intergalactique atteint : votre histoire est complète.", button: "", ready: false }
      : {
          text: eraQueued ? `Recherche en cours : ${nextEra.name}` : `${nextEra.name} : ${eraRequirements(nextEra).join(", ")}`,
          button: eraQueued ? "En cours…" : "Rechercher",
          ready:
            !eraQueued &&
            canAffordFrom(homeTarget.storage, nextEra.cost) &&
            ownedPlanetsCount >= (nextEra.requiredOwnedPlanets ?? 0) &&
            (nextEra.requiredBuildings ?? []).every((req) => buildingLevel(homeTarget.buildings, req.id) >= req.level),
        };

    const queued = productionQueue.find((item) => item.order.type !== "era" && item.order.targetKey === target.key);
    const cooldown = missionCooldownRemaining(missionReadyAt, pause.now());
    const resource = RESOURCE_LABELS[TRANSFER_RESOURCES[transferResourceIndex]];

    (mobile?.base ?? baseView.update)({
      title: biome ? `${target.getName()} · ${biome.name}` : target.getName(),
      subtitle,
      portrait: biome ? PLANET_VARIANT_ICONS[biomeIcon[biome.id]] : PLANET_ICON,
      stock: `Stock (max ${target.capacity}) : ` + shown.map((r) => `${Math.floor(s[r])} ${RESOURCE_LABELS[r]}`).join(" · "),
      production: "Par minute : " + shown.map((r) => `+${perMinute(rates[r])} ${RESOURCE_LABELS[r]}`).join(" · "),
      defences:
        `Tir ${buildingLevel(target.buildings, "flak") * FLAK_POWER_PER_LEVEL + buildingLevel(target.buildings, "satellite") * SATELLITE_POWER_PER_LEVEL}` +
        ` · bouclier ${buildingLevel(target.buildings, "shield") * SHIELD_ABSORB_PER_LEVEL}` +
        ` · mines -${buildingLevel(target.buildings, "minefield") * MINEFIELD_REDUCTION_PER_LEVEL}` +
        ` · missiles ${buildingLevel(target.buildings, "missileBattery") * MISSILE_DAMAGE_PER_LEVEL}` +
        ` · cadre ${DEFENCE_RANKS[frameLook(target.buildings).rank].name}`,
      era: isHome ? era : null,
      transferResource: resource.charAt(0).toUpperCase() + resource.slice(1),
      canRename: Boolean(target.rename),
      cards: {
        buildings: target.buildings.filter((b) => !DEFENCE_IDS.includes(b.id)).map((b) => cardFor(target, b)),
        fleet: SHIP_DEFS.filter((def) => FLEET_KINDS.includes(def.kind)).map(shipCardOf(target)),
        ships: SHIP_DEFS.filter((def) => !FLEET_KINDS.includes(def.kind)).map(shipCardOf(target)),
        defences: target.buildings.filter((b) => DEFENCE_IDS.includes(b.id)).map((b) => cardFor(target, b)),
      },
      queue: queued
        ? {
            label: queued === productionQueue[0] ? `${queued.label} : ${formatMs(queued.remainingMs)}` : `${queued.label} : en attente`,
            ratio: 1 - queued.remainingMs / queued.totalMs,
          }
        : null,
      mission: cooldown > 0 ? `Mission au sol dans ${formatMs(cooldown)}` : biome ? `Expédition · ${biome.name}` : "Lancer une mission",
      missionReady: cooldown <= 0,
      space: !isSpaceProgramUnlocked() ? null : cooldown > 0 ? `Mission spatiale dans ${formatMs(cooldown)}` : "Mission spatiale",
      repair: repairState(target),
    });
  }

  const missingIntegrity = (target: DevelopTarget) =>
    target === homeTarget ? HOME_INTEGRITY_MAX - homeIntegrity : COLONY_INTEGRITY_MAX - target.integrity;

  function repairState(target: DevelopTarget) {
    const missing = missingIntegrity(target);
    const total = totalRepairCost(target.buildings, missing);
    if (total === 0) return null;
    const hull = integrityRepairCost(missing);
    const minerals = target.storage.minerals;
    return {
      hull: hull > 0 ? `Réparer l'intégrité : ${hull} minerais` : "Intégrité complète",
      hullReady: hull > 0 && minerals >= hull,
      all: `Tout réparer : ${total} minerais`,
      allReady: minerals >= total,
    };
  }

  function breakBuildings(target: DevelopTarget, count: number) {
    const hit = damageBuildings(target.buildings, count);
    if (hit.length === 0) return;
    notify(`Endommagé à ${target.getName()} : ${hit.map(buildingDisplayName).join(", ")}.`);
  }

  function repairBuilding(target: DevelopTarget, b: PlanetBuilding) {
    if (b.damaged && spendFrom(target.storage, { minerals: repairCost(b) })) {
      b.damaged = false;
      b.repairGrace = 180;
      const mood = life(extra, target.key);
      mood.happiness = Math.min(100, mood.happiness + 5);
    }
  }

  function repairIntegrity(target: DevelopTarget) {
    const missing = missingIntegrity(target);
    if (gameOver || missing <= 0 || !spendFrom(target.storage, { minerals: integrityRepairCost(missing) })) return;
    if (target === homeTarget) homeIntegrity = HOME_INTEGRITY_MAX;
    else target.integrity = COLONY_INTEGRITY_MAX;
  }

  function repairEverything(target: DevelopTarget) {
    // All or nothing: the single repairs are there for a short stock.
    if (target.storage.minerals < totalRepairCost(target.buildings, missingIntegrity(target))) return;
    repairIntegrity(target);
    for (const b of target.buildings) repairBuilding(target, b);
  }

  function afterRepair() {
    playSfx("build");
    refreshHud();
    refreshHomeIntegrityStat();
    saveGame();
  }

  /** Called when the panel changes planet; the per-frame refresh handles everything else. */
  function rebuildDevelopRows() {
    baseView.clearRename();
    refreshDevelopPanel();
  }
  scene.onBeforeRenderObservable.add(() => {
    if (developPanel.isVisible) refreshDevelopPanel();
  });

  function eraRequirements(era: (typeof ERAS)[number]): string[] {
    const parts = formatCost(era.cost);
    if (era.requiredOwnedPlanets) parts.push(`${ownedPlanetsCount}/${era.requiredOwnedPlanets} planètes`);
    (era.requiredBuildings ?? []).forEach((req) => {
      parts.push(`${buildingName(req.id)} ${buildingLevel(homeTarget.buildings, req.id)}/${req.level}`);
    });
    return parts;
  }

  function openDevelopmentPanel(target: DevelopTarget) {
    currentDevelopTarget = target;
    developPanel.isVisible = true;
    rebuildDevelopRows();
  }

  function toggleDevelopmentPanel(target: DevelopTarget) {
    if (developPanel.isVisible && currentDevelopTarget === target) {
      developPanel.isVisible = false;
    } else {
      openDevelopmentPanel(target);
    }
  }

  rebuildDevelopRows();

  // ---------------------------------------------------------------------
  // GUI: action buttons
  // ---------------------------------------------------------------------
  const colonizeButton = Button.CreateSimpleButton("colonizePlanetButton", "Coloniser");
  colonizeButton.width = "220px";
  colonizeButton.height = "48px";
  colonizeButton.color = "white";
  colonizeButton.fontSize = 15;
  colonizeButton.background = "#4a90e2";
  colonizeButton.cornerRadius = 6;
  colonizeButton.thickness = 1;
  colonizeButton.onPointerUpObservable.add(() => {
    tryColonizeFromSelectedShip();
  });
  colonizeButton.isVisible = false;
  cornerStack.addControl(colonizeButton);
  scene.onBeforeRenderObservable.add(() => {
    cornerStack.topInPixels = radar.isVisible ? radar.topInPixels - radar.heightInPixels - 8 : -84;
  });

  const changeZoom = (scale: number) => {
    mapRoot.scaleX = scale;
    mapRoot.scaleY = scale;
    applyZoomCounterScale(scale);
  };

  function togglePause() {
    const paused = pause.toggle();
    if (paused) sessionStorage.setItem(SAVE_KEY + ".paused", "1");
    else sessionStorage.removeItem(SAVE_KEY + ".paused");
    pauseControl.icon.source = iconSource(paused ? "play" : "pause", "#cfe0ff");
  }

  function setSpeed(value: number) {
    speed = value;
    speedControl.icon.source = iconSource("forward", value > 1 ? THEME.warning : "#cfe0ff");
  }

  const [pauseControl, speedControl] = createZoomColumn(ui, [
    { icon: "pause", onClick: togglePause },
    { icon: "forward", onClick: () => setSpeed(speed === 1 ? 2 : 1) },
    { icon: "plus", onClick: () => changeZoom(Math.min(MAX_ZOOM, mapRoot.scaleX * 1.2)) },
    { icon: "minus", onClick: () => changeZoom(Math.max(dynamicMinZoom, mapRoot.scaleX / 1.2)) },
    {
      icon: "fit",
      onClick: () => {
        mapRoot.leftInPixels = 0;
        mapRoot.topInPixels = 0;
        changeZoom(dynamicMinZoom);
      },
    },
  ]);

  // ---------------------------------------------------------------------
  // Planet List: a way to reach the system's known
  // bodies regardless of how crowded or overlapping the spatial map gets at
  // low zoom — pick one from the list and the map jumps straight to it.
  // ---------------------------------------------------------------------
  function focusOnPlanet(pos: Pick<Vector3,"x"|"z">) {
    mapRoot.leftInPixels = -pos.x * BASE_SCALE * mapRoot.scaleX;
    mapRoot.topInPixels = -pos.z * BASE_SCALE * mapRoot.scaleY;
  }

  function planetRows(): PlanetRow[] {
    return solarSystem.flatMap((body, index) => {
      if (!discovered[index]) return [];
      const node = resourceNodeClaims.get(index);
      return [{
        index,
        name: body.name,
        isPlanet: body.kind === "planet",
        biome: empire.isClaimed(index) ? "Territoire étranger" : body.mineable ? undefined : biomeAt(body.pos.x, body.pos.z).name,
        resource: body.mineable ? body.yieldType : null,
        remaining: node ? Math.floor(node.getRemaining()) : 0,
        specialty: body.mineable ? "—" : SPECIALIZATION_INFO[body.specialization].label.replace("Colonie ", ""),
        distance: body.pos.length(),
        owned: node?.isOwned() ?? decorativePlanets.some((p) => p.index === index && p.colonized),
        enemy: Boolean(enemy.baseByIndex.get(index)?.badge.isVisible),
      }];
    });
  }

  const planetList = createPlanetListPanel(ui, () => ({ rows: planetRows(), total: solarSystem.length }), (index) => {
    // The panel sits over the middle of the map, which is where the body is about to appear.
    planetList.panel.isVisible = false;
    focusOnPlanet(solarSystem[index].pos);
  });

  const eraIcons: TechEra["icon"][] = ["home", "alloys", "cargo", "plane", "rocket", "flag", "sword", "crown"];
  // The era label is only 82 px wide: past two names, give a count instead.
  const shipList = (names: string[]) => (names.length > 2 ? `${names.length} vaisseaux` : names.join(", "));
  const eraShortNames = ["Pierre", "Bronze", "Industriel", "Aviation", "Spatial", "Coloniale", "Domination", "Empire"];
  const techTree = createTechTreePanel(
    ui,
    ERA_NAMES.map((_, index) => {
      const ships = SHIP_DEFS.filter((d) => SHIP_UNLOCK_ERA_INDEX[d.kind] === index).map((d) => d.label);
      const era = ERAS[index - 1];
      const planets = era?.requiredOwnedPlanets ? `${era.requiredOwnedPlanets} planètes` : "";
      const unlock = index === 0 ? "Départ" : era.discoversAlloys ? "Alliages" : shipList(ships) || planets;
      return { name: eraShortNames[index], unlock, icon: eraIcons[index] };
    }),
    () => {
      tryAdvanceEra();
      refreshTechTree();
    }
  );

  function refreshTechTree() {
    const era = ERAS[currentEraIndex];
    if (!era) {
      techTree.update({ currentIndex: currentEraIndex, requirements: [], button: "", ready: false, hint: "" });
      return;
    }
    const queued = productionQueue.find((item) => item.order.type === "era");
    const requirements: TechRequirement[] = [];
    // Once the research is queued its cost has been paid, so there is nothing left to gather.
    if (!queued) {
      for (const resource of ["minerals", "alloys", "energy", "tools"] as const) {
        const need = era.cost[resource];
        if (!need) continue;
        const name = RESOURCE_LABELS[resource];
        requirements.push({ icon: resource, label: name[0].toUpperCase() + name.slice(1), have: homeTarget.storage[resource], need });
      }
      if (era.requiredOwnedPlanets) {
        requirements.push({ icon: "planet", label: "Planètes", have: ownedPlanetsCount, need: era.requiredOwnedPlanets });
      }
      for (const req of era.requiredBuildings ?? []) {
        requirements.push({ icon: "building", label: buildingName(req.id), have: buildingLevel(homeTarget.buildings, req.id), need: req.level });
      }
    }
    const ready = !queued && requirements.every((req) => req.have >= req.need);
    const overCapacity = !queued && Object.values(era.cost).some((need) => need > homeTarget.capacity);
    let button = ready ? `Rechercher (${Math.round((era.durationMs * researchFactor()) / 1000)} s)` : "Conditions manquantes";
    if (queued) {
      button = queued === productionQueue[0] ? `En cours : ${Math.ceil(queued.remainingMs / 1000)} s` : "En file d'attente";
    }
    techTree.update({
      currentIndex: currentEraIndex,
      requirements,
      button,
      ready,
      hint: overCapacity ? `Stock maximum : ${homeTarget.capacity}. Agrandissez votre stockage.` : queued ? "Coût payé, recherche lancée." : "",
    });
  }
  scene.onBeforeRenderObservable.add(() => {
    if (techTree.panel.isVisible) refreshTechTree();
  });

  journalView = createJournalPanel(ui, journal, () => ({ name: profile.name, emblem: profile.emblem, voice: ruler().voice }));
  const statsView = createStatsPanel(ui, () => ({
    stats,
    eraIndex: currentEraIndex,
    eraCount: ERAS.length,
    eraName: ERA_NAMES[currentEraIndex],
    integrity: homeIntegrity,
    integrityMax: HOME_INTEGRITY_MAX,
    planetsOwned: ownedPlanetsCount,
    planetsTotal: solarSystem.length,
  }));
  scene.onBeforeRenderObservable.add(() => {
    if (statsView.panel.isVisible) statsView.refresh();
  });
  const settings = createSettingsPanel(ui, engine, scene, {
    get: () => colorblindMode,
    toggle: () => {
      colorblindMode = !colorblindMode;
      localStorage.setItem("orbitalConquest.accessibility.colorblind", colorblindMode ? "1" : "0");
      refreshDevelopPanel();
    },
  }, () => saveGame());

  // The left-docked panels share one spot, so opening one closes the others.
  const recordsView = createRecordsPanel(ui, records);
  const helpView = createHelpPanel(ui);
  const campaignView = createCampaignPanel(ui, () => ({ chapter, ruler: profile.name }));
  const gameMenu = createGameMenu(ui, {
    showRecords: () => toggleSidePanel(recordsView.panel, recordsView.refresh),
    showStory: () => toggleSidePanel(campaignView.panel, campaignView.refresh),
    showHelp: () => toggleSidePanel(helpView.panel),
    save: () => saveGame(),
    snapshot,
    notify,
    restart: () => restartGame(),
  });
  const diplomacyView = createDiplomacyPanel(ui, {
    playMs: () => playMs,
    stealth: () => stealthLevel,
    upgrade() {
      const cost = stealthCosts[stealthLevel];
      if (!cost || gameOver || !isSpaceProgramUnlocked()) return;
      if (!spendFrom(homeTarget.storage, cost)) return notify("Ressources insuffisantes.");
      stealthLevel++;
      refreshHud();
      notify(`Furtivité niveau ${stealthLevel} · détection réduite de ${stealthLevel * 10} %`);
      saveGame();
    },
    get bases(){return enemy.bases.filter(b=>discovered[b.planetIndex]);},
    nameOf: (base) => decorativePlanets.find((p) => p.index === base.planetIndex)?.name ?? "Base ennemie",
    remaining: (base) => record.event===1 ? 0 : intelRemaining(base, playMs),
    probing: probe.inFlight,
    cooldown: () => missionCooldownRemaining(missionReadyAt, pause.now()),
    sendProbe(base) {
      if (gameOver || !base.alive) return;
      if(record.event===1)return notify(tr("Tempête solaire · liaison des sondes suspendue"));
      probe.launch(townCenterPos, base.pos, () => {
        if (!intercept(base, playMs, "probe", stealthLevel)) return notify("Sonde sans cible. Base détruite.");
        exploration.scan(base.pos, STANDARD_SCAN_RANGE);
        revealBody(base.planetIndex);
        notify("Sonde en position. Consultez les renseignements.");
        saveGame();
      });
    },
    infiltrate: (base) => {
      if (!gameOver && base.alive) launchOffensive("infiltration", base);
    },
    state: diplomacy,
    known: ()=>isSpaceProgramUnlocked() && enemy.bases.some(b=>discovered[b.planetIndex]),
    canPay: () => canAffordFrom(homeTarget.storage, tributeCost(diplomacy)),
    pay: payTribute,
    declare: () => {
      declareWar(diplomacy);
      notify("Guerre déclarée à l'empire ennemi !");
      leaderSays("declared");
    },
  });
  function toggleEmpire() {
    if (empire.panel.isVisible) empire.panel.isVisible = false;
    else {
      sidePanels.forEach(panel => panel.isVisible = false);
      developPanel.isVisible = false;
      empire.open();
    }
  }
  const fleetCommands = createFleetCommandHud(ui, fleet);
  const sidePanels = [empire.panel, recordsView.panel, diplomacyView.panel, planetList.panel, techTree.panel, journalView.panel, statsView.panel, settings.panel, gameMenu.panel];
  function toggleSidePanel(panel: Rectangle, refresh?: () => void) {
    const show = !panel.isVisible;
    sidePanels.forEach((p) => (p.isVisible = false));
    panel.isVisible = show;
    // Every window is centred, where the development panel also sits.
    if (show) developPanel.isVisible = false;
    if (show) refresh?.();
  }

  const zoomColumn = ui.getControlByName("zoomColumn")!;
  scene.onBeforeRenderObservable.add(() => {
    // Keep the five controls above the radar on short screens.
    const bottom = ui.getSize().height / 2 + cornerStack.topInPixels - cornerStack.heightInPixels;
    const top = 66 - ui.getSize().height / 2;
    const available = bottom - top - 9;
    const scale = Math.min(1, Math.max(0.6, available / Math.max(1, zoomColumn.heightInPixels)));
    zoomColumn.scaleX = zoomColumn.scaleY = scale;
    zoomColumn.topInPixels = Math.min(0, bottom - zoomColumn.heightInPixels * scale / 2 - 9);
  });

  const dockItems: Parameters<typeof createDock>[1] = [
    { icon: "planet", label: "Astres", panel: planetList.panel, onClick: () => toggleSidePanel(planetList.panel, planetList.refresh) },
    { icon: "tech", label: "Tech", panel: techTree.panel, onClick: () => toggleSidePanel(techTree.panel, refreshTechTree) },
    { icon: "flag", label: "Diplomatie", panel: diplomacyView.panel, onClick: () => toggleSidePanel(diplomacyView.panel, diplomacyView.refresh) },
    { icon: "journal", label: "Journal", panel: journalView.panel, onClick: () => toggleSidePanel(journalView!.panel, journalView!.refresh) },
    { icon: "stats", label: "Bilan", panel: statsView.panel, onClick: () => toggleSidePanel(statsView.panel, statsView.refresh) },
    { icon: "crown", label: "Empire", panel: empire.panel, onClick: toggleEmpire },
    { icon: "settings", label: "Réglages", panel: settings.panel, onClick: () => toggleSidePanel(settings.panel) },
    { icon: "save", label: "Partie", panel: gameMenu.panel, onClick: () => toggleSidePanel(gameMenu.panel) },
  ];
  const dock = createDock(ui,dockItems);
  scene.onBeforeRenderObservable.add(() => {
    fleetCommands.refresh(!coarse && !choosingProfile && !developPanel.isVisible && !sidePanels.some(panel => panel.isVisible));
    const guide = ui.rootContainer.children.find(control => control.name === "guideCard");
    if (guide&&!coarse) guide.topInPixels = fleetCommands.panel.isVisible ? -fleetCommands.panel.heightInPixels - 90 : -128;
    for (const pin of pins) pin.icon.scaleX = pin.icon.scaleY = 1 / mapRoot.scaleX;
    dock.refresh();
    diplomacyView.refresh();
    recordsView.refresh();
  });
  scene.onBeforeRenderObservable.add(refreshPlanetFrames);
  fitToScreen(ui, scene);


  // ---------------------------------------------------------------------
  // Save / Load: restores the exact system layout (not a fresh random one)
  // plus each planet's progress and the production queue.
  // ---------------------------------------------------------------------
  function snapshot() {
    return collectSaveData(
      {
        profile, diplomacy, commanderXp, chapter, playMs, stealthLevel, currentEraIndex, alloysDiscovered,
        expansion:extra, frontiers: record,
        pins: pins.map(({ x, z }) => ({ x, z })), debris: battleFx.debris(), empire: empire.save(), fleetOrders: fleet.exportOrders(), surveyedSites: [...surveyed],
        exploration: exploration.encode(), discovered, homeIntegrity, stats, journal, missionReadyAt, incursion, objectiveIndex,
      },
      { solarSystem, homeTarget, decorativePlanets, resourceNodeClaims, fleet, enemy, productionQueue },
    );
  }

  function saveGame() {
    if (choosingProfile) return;
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot()));
    } catch (err) {
      console.warn("[SaveGame] Failed to save.", err);
    }
  }

  function spawnWave(number:number, power:number, galaxyWide=false) {
    for(let i=0;i<number;i++){
      const a=playMs*.0003+i*Math.PI*2/number;
      const target=galaxyWide?allDevelopTargets[i%allDevelopTargets.length]:homeTarget;
      const origin=target.mapPosition.add(new Vector3(46*Math.cos(a),0,46*Math.sin(a)));
      enemy.createRaider(origin,target,power,true);
    }
  }
  function stepFrontiers(dt:number){
    const s=record;
    s.cooldown=Math.max(0,s.cooldown-dt);
    if(s.event){
      s.eventLeft-=dt;
      if(s.eventLeft<=0){s.eventLeft=0;s.event=0;s.nextEvent=115;notify("Fin des perturbations.");}
    }else if((s.nextEvent-=dt)<=0){
      s.nextEvent=0;s.event=1+Math.floor(Math.random()*4);s.eventLeft=24;
      notify(s.event===1?tr("Tempête solaire · 24 s · énergie −75 %, radar −35 %, sondes suspendues"):events[s.event]+" · 24 s");
      if(s.event===3 && record.cinema && !suspended && !document.hidden){
        sequence(tr("Supernova"));
        const film=document.querySelector(".oc-film");
        if(film){
          const world=document.createElement("div");
          world.className="oc-collapse";
          film.append(world);
          for(let i=0;i<72;i++){
            const fragment=document.createElement("i");
            const a=i*2.4,r=10+Math.random()*38;
            fragment.style.left=(50+Math.cos(a)*r)+"%";
            fragment.style.top=(50+Math.sin(a)*r)+"%";
            world.append(fragment);
            fragment.animate([{opacity:0},{opacity:1,offset:.12},
              {transform:"translate("+Math.cos(a)*r*8+"px,"+Math.sin(a)*r*8+"px) rotate(390deg)",opacity:0}],
              {duration:1700,delay:1150,fill:"both"});
          }
        }
      }
    }
    if(s.survival && (s.nextWave-=dt)<=0){
      s.wave++;s.nextWave=Math.max(18,48-s.wave);
      spawnWave(Math.min(10,1+Math.floor(s.wave/3)),6+3*s.wave);
      notify("Vague de survie · "+s.wave);
    }
    if(currentEraIndex>=6 && s.crisis<4){
      s.crisisClock+=dt;
      if(s.crisisClock>=90){
        if(s.crisis===3 && enemy.raiders.length)return;
        s.crisisClock=0;s.crisis++;
        if(s.crisis<=3){
          invasion(extra.congress,empire.state.aliens,s.crisis);
          for(const [i,a] of empire.state.aliens.entries()){
            if(a.blocked||![1,4].includes(s.relations[i])) continue;
            const port=decorativePlanets.find(p=>a.claims.includes(p.index)&&discovered[p.index]);
            if(port)battleFx.volley(port.pos,townCenterPos.add(new Vector3(40,0,0)));
          }
        }
        if(s.crisis===1)spawnWave(4,26,true);
        if(s.crisis===2){homeTarget.storage.energy*=.5;spawnWave(3,34,true);}
        if(s.crisis===3)spawnWave(6,42,true);
        const name=["","Invasion extragalactique","Mutinerie des machines","Retour des anciens","Crise résolue"][s.crisis];
        notify(name);sequence(tr(name),townCenterPos);
        if(s.crisis===4)s.credits+=600;
      }
    }
    s.wars+=dt;
    if(s.wars>=65){
      s.wars=0;
      empire.state.aliens.forEach((a,i)=>{
        if(s.relations[i]!==2)return;
        const ally=empire.state.aliens.findIndex((v,j)=>[1,4].includes(s.relations[j]) &&
          !extra.distress[j] && v.claims.some(id=>discovered[id]));
        if(ally>=0 && !a.blocked && (a.reserve??0)>=100){
          a.reserve!-=40;
          extra.distress[ally]=60;
          notify("Un allié demande des renforts · Diplomatie");
        }
        const origin=decorativePlanets.find(p=>a.claims.includes(p.index));
        if(!origin||a.blocked||(a.reserve??0)<50)return;
        a.reserve!-=50;
        const lost=allDevelopTargets.find(p=>extra.sectors[p.key]?.former===i&&!extra.sectors[p.key]?.occupied);
        enemy.createRaider(origin.pos.clone(),lost??homeTarget,10+a.tech*4+(lost?42:0),false,lost?i:undefined);
        if(lost)notify(lost.getName()+" · Reconquête en approche");
      });
    }
  }
  function runCouncil(){
    if(gameOver)return;
    if(councilCycle(record,allDevelopTargets.reduce((n,p)=>n+p.population,0))){
      breakBuildings(homeTarget,1);notify("Révolte à la capitale.");
    }
    if(record.cycles%5===0){
      record.credits+=influence(extra.cosmos);
      for(const p of allDevelopTargets){
        if(occupied(p.key))continue;
        const perks=localBenefits(p);
        record.credits+=perks.income;
        if(perks.maintenance&&record.cycles%30===0){
          const damaged=p.buildings.find(b=>b.damaged);
          if(damaged){damaged.damaged=false;damaged.repairGrace=180;}
        }
      }
      for(const p of allDevelopTargets){
        if(productionQueue.length>=3)break;
        if(occupied(p.key))continue;
        if(govern(town(extra.regions,p),p,record,b=>isQueued(p.key+":"+b.id),b=>upgradeBuilding(p,b)))continue;
        const id=["","extractor","powerplant","farm","factory"][record.governors[p.key]??0];
        const building=p.buildings.find(b=>b.id===id);
        if(building && !building.damaged && building.level<10)upgradeBuilding(p,building);
      }
    }
  }
  function engage(raid:AiRaider){
    const units=selectedCombats.size?[...selectedCombats]:combatShips.slice();
    if(!units.length||!enemy.raiders.includes(raid)||suspended||gameOver)return;
    suspended=true;scene.detachControl();pause.hold(true);office.update(false);mobile?.hide();
    const resume=()=>{combatScene=undefined;suspended=false;scene.attachControl();pause.hold(false)};
    import("./tactical").then(({tacticalBattle})=>{
      combatScene=tacticalBattle(engine,units,raid.power,record,extra,(won,hp)=>{
        resume();
        units.forEach((u,i)=>fleet.applyDamageToFleet([u],Math.max(0,u.hp-hp[i])));
        if(won){
          experience(units.filter(u=>u.hp>0));battleFx.blast(raid.mapPosition);
          enemy.destroyRaider(raid);stats.raidsRepelled++;record.credits+=60;
          notify("Victoire tactique · +60 CR");
        }else notify("Retrait tactique. Le raid poursuit sa route.");
        saveGame();
      });
    }).catch(err=>{console.error(err);resume();notify("Combat 3D indisponible.");});
  }
  function checkpoint(){
    return archive(localStorage,JSON.stringify(snapshot()));
  }
  let historyTime=playMs;
  const wins=["Victoire militaire","Victoire économique","Victoire scientifique","Victoire territoriale"];
  function victoryProgress():[string,number,number][]{
    const total=decorativePlanets.length+1;
    const held=allDevelopTargets.filter(c=>!extra.sectors[c.key]?.occupied).length;
    const threats=enemy.bases.filter(b=>b.alive).length+empire.state.aliens.filter((a,i)=>a.claims.length&&record.relations[i]===2).length;
    return [
      [wins[0],Number(currentEraIndex>=5)+Number(threats===0),2],
      [wins[1],extra.revenue,5000],
      [wins[2],(record.research&511).toString(2).split("1").length-1+Number(currentEraIndex===ERAS.length),10],
      [wins[3],held,Math.ceil(total*.75)]
    ];
  }
  const passengerMarkers=new Map<object,ReturnType<typeof createVesselMarker>>();
  function updateExpansion(dt:number){
    colonyTick(extra,allDevelopTargets,dt,Math.random,(planet,cause)=>{
      const message=cause==="unrest"?"Dégâts causés par une révolte":"Dégâts causés par une catastrophe";
      notify(planet.getName()+" · "+tr(message));
    });
    for(const [ship,marker] of passengerMarkers)if(!extra.passengers.includes(ship as typeof extra.passengers[number])){marker.image.dispose();marker.ring.dispose();passengerMarkers.delete(ship);}
    for(const ship of extra.passengers){
      const a=allDevelopTargets.find(p=>p.key===ship.from),b=allDevelopTargets.find(p=>p.key===ship.to);if(!a||!b)continue;
      let marker=passengerMarkers.get(ship);if(!marker){marker=createVesselMarker(mapRoot,"passenger-"+passengerMarkers.size,"colonist");marker.image.isHitTestVisible=false;passengerMarkers.set(ship,marker);}
      marker.image.scaleX=marker.image.scaleY=1/mapRoot.scaleX;
      marker.image.rotation=Math.atan2(b.mapPosition.x-a.mapPosition.x,a.mapPosition.z-b.mapPosition.z);
      marker.image.leftInPixels=(a.mapPosition.x+(b.mapPosition.x-a.mapPosition.x)*ship.progress)*BASE_SCALE;
      marker.image.topInPixels=(a.mapPosition.z+(b.mapPosition.z-a.mapPosition.z)*ship.progress)*BASE_SCALE;
    }
    if(playMs-historyTime>=90000){historyTime=playMs;checkpoint();}
    extra.spyTimer=Math.max(0,extra.spyTimer-dt);
    const plot=extra.intrigue;
    secretMarkers.forEach((marker,i)=>marker.isVisible=i<archives()&&!plot.claimed[i]);
    const secret=claimSecret(plot,archives(),combatShips.map(u=>u.mapPosition));
    if(secret){record.credits+=secret.credits;record.relics++;notify(tr("Système secret découvert")+" · "+tr(secret.name)+" · +"+secret.credits+" CR");}
    const spy=spyTick(plot,dt,empire.state.aliens.flatMap((a,i)=>a.claims.length&&record.relations[i]===2?[i]:[]));
    if(spy?.caught)notify(tr("Agent ennemi capturé"));
    else if(spy){
      const stolen=Math.min(60,Math.floor(record.credits*.1));
      if(stolen){record.credits-=stolen;notify(tr("Espionnage ennemi · fonds volés")+" · -"+stolen+" CR");}
    }
    extra.distress.forEach((time,i)=>{
      if(!time)return;
      const ally=empire.state.aliens[i];
      if(!ally||![1,4].includes(record.relations[i])||!record.relations.includes(2)){extra.distress[i]=0;return}
      const world=decorativePlanets.find(p=>ally.claims.includes(p.index)&&discovered[p.index]);
      if(!world){extra.distress[i]=0;return}
      const guards=combatShips.filter(u=>distance(u.mapPosition,world.pos)<10);
      if(guards.length){
        battleFx.skirmish(world.pos.add(new Vector3(6,0,0)),guards[0].mapPosition,true);
        extra.distress[i]=0;reputation(extra.congress,i,12);record.credits+=75;experience(guards);notify("Allié défendu · +75 CR");
      }else if((extra.distress[i]=Math.max(0,time-dt))===0){
        ally.reserve=Math.max(0,(ally.reserve??0)-60);
        ally.blocked=Math.max(30,ally.blocked??0);
        notify("Port allié endommagé · échanges interrompus pendant 30 s");
      }
    });
    for(const r of extra.routes){
      const {start,end}=routeEnds(r,allDevelopTargets);
      if(!start||!end)continue;
      const point=convoyPoint(start.mapPosition,end.mapPosition,r.progress);
      const guards=combatShips.filter(u=>u.escort===extra.routes.indexOf(r));
      const convoy=new Vector3(point.x,0,point.z);
      guards.forEach((u,i)=>{
        if(distance(u.mapPosition,point)>1.5)u.target=convoy.add(new Vector3(0,0,(i%3)-1));
      });
      const defended=guards.find(u=>distance(u.mapPosition,point)<9);
      const pirate=pirateTick(r,point,dt,!!defended);
      if(pirate==="ambush")notify("Pirates en approche · 10 s avant abordage");
      if(pirate==="robbed")notify("Pillage du marchand · repaire localisé");
      if(pirate==="repelled" && defended){
        battleFx.skirmish(convoy.add(new Vector3(2,0,2)),defended.mapPosition,true);
        record.credits+=35;notify("Escorte victorieuse · +35 CR");
      }
      const delivered=sail(r,allDevelopTargets,guards.length?dt*.31:dt,extra);
      if(delivered){
        record.credits+=delivered;extra.revenue+=delivered;
      }
    }
    extra.fortClock+=dt;
    if(extra.fortClock<3)return;
    extra.fortClock=0;
    for(const [i,a] of empire.state.aliens.entries()){
      if(record.relations[i]===2){
        for(const id of a.claims){
          const world=decorativePlanets.find(p=>p.index===id);
          if(!world||!discovered[id]||!isBlockaded(world.pos,combatShips))continue;
          a.blocked=Math.max(a.blocked??0,6);
          a.reserve=Math.max(0,(a.reserve??0)-5);
          record.siege[id]=Math.max(0,(record.siege[id]??20+5*a.tech)-1);
        }
      }
      const intervention=extra.congress.remaining>0 && extra.congress.motion===2 && extra.congress.target===i;
      if(intervention && record.relations[i]===2){
        const target=decorativePlanets.find(p=>a.claims.includes(p.index)&&discovered[p.index]&&record.siege[p.index]!==0);
        if(target){
          record.siege[target.index]=Math.max(0,(record.siege[target.index]??20+5*a.tech)-2);
          a.reserve=Math.max(0,(a.reserve??0)-4);
        }
      }
      if(a.blocked||![1,4].includes(record.relations[i])||!a.claims.length)continue;
      const ally=decorativePlanets.find(p=>a.claims.includes(p.index)&&discovered[p.index]);
      if(!ally)continue;
      const threat=enemy.raiders.find(r=>r.image.isVisible && distance(r.mapPosition,r.targetPlanet.mapPosition)<20);
      if(threat && (a.reserve??0)>=5){
        a.reserve!-=5;
        threat.power-=3+a.tech;
        battleFx.volley(ally.pos,threat.mapPosition);
        if(threat.power<=0){enemy.destroyRaider(threat);stats.raidsRepelled++;battleFx.blast(threat.mapPosition);}
      }
    }
    if(federationActive(extra.intrigue,record.relations)){
      const threat=enemy.raiders.find(r=>r.image.isVisible && distance(r.mapPosition,r.targetPlanet.mapPosition)<20);
      if(threat){
        threat.power-=4;
        if(threat.power<=0){enemy.destroyRaider(threat);stats.raidsRepelled++;battleFx.blast(threat.mapPosition);}
      }
    }
    for(const u of combatShips){
      const damage=1-u.hp/maxHpOf(u,COMBAT_SHIP_MAX_HP);
      if(damage>.25)battleFx.damage(u.mapPosition,damage);
    }
    for(const titan of combatShips.filter(u=>u.titan)){
      const foe=enemy.raiders.find(r=>r.image.isVisible && distance(r.mapPosition,titan.mapPosition)<32);
      if(!foe)continue;
      battleFx.volley(titan.mapPosition,foe.mapPosition);
      foe.power-=14;
      if(foe.power<=0){battleFx.blast(foe.mapPosition);enemy.destroyRaider(foe);stats.raidsRepelled++;}
    }
    for(const fort of extra.forts){
      const foe=enemy.raiders.find(r=>distance(r.mapPosition,fort)<14);
      if(!foe)continue;
      battleFx.skirmish(foe.mapPosition,new Vector3(fort.x,0,fort.z),true);
      foe.power-=6;
      if(foe.power<=0){battleFx.blast(foe.mapPosition);enemy.destroyRaider(foe);stats.raidsRepelled++;}
    }
    if(!record.survival && !suspended && !choosingProfile){
      victoryProgress().forEach(([name,progress,total],i)=>{
        if(progress<total || (extra.victories&(1<<i)))return;
        extra.victories|=1<<i;
        recordVictory();playSfx("victory");notify(name);sequence(tr(name),townCenterPos);saveGame();
      });
    }
  }
  const nearbyWreck=()=>battleFx.nearby(pos=>combatShips.some(u=>distance(u.mapPosition,pos)<=10));
  function bridgeFor(p:DevelopTarget):TitanBridge {
    return {
      worlds:()=>[homeTarget,...decorativePlanets.filter(q=>discovered[q.index]).map(q=>q.developTarget)].map(t=>{
        const body=decorativePlanets.find(q=>q.developTarget===t);
        return {id:t.key,name:t.getName(),x:t.mapPosition.x,z:t.mapPosition.z,owner:allDevelopTargets.includes(t)?"player" as const:
          body&&(empire.isClaimed(body.index)||enemy.baseByIndex.get(body.index)?.alive)?"enemy" as const:"neutral" as const};
      }),
      command(order,id){
        const body=decorativePlanets.find(q=>discovered[q.index]&&q.developTarget.key===id);
        const target=id===homeTarget.key?homeTarget:body?.developTarget;
        if(!target||gameOver)return;
        changeZoom(.65);focusOnPlanet(target.mapPosition);
        if(order==="colony"){if(allDevelopTargets.includes(target))openDevelopmentPanel(target);return}
        if(!fleet.selectedShips().length)fleet.selectAllCombats();
        const base=body&&enemy.baseByIndex.get(body.index);
        if(order==="attack"&&base?.alive){orderBaseAttack(base);return}
        fleet.orderSelectedTo(target.mapPosition,false);
        if(order==="attack")notify(isEnglish()?"Start the siege in Council → Diplomacy":"Lancez le siège dans Conseil → Diplomatie");
      },
      power:()=>[...extra.power],
      setPower(value){extra.power=readPower(value);saveGame()},
      snapshot(){
        const nearby=(u:{mapPosition:Vector3})=>distance(u.mapPosition,p.mapPosition)<45;
        const foes=enemy.raiders.filter(u=>u.image.isVisible&&nearby(u));
        const allies=fleet.allShips().filter(nearby);
        const contact=(u:{mapPosition:Vector3},hostile:boolean)=>({
          x:u.mapPosition.x-p.mapPosition.x,z:u.mapPosition.z-p.mapPosition.z,hostile,
          firing:(hostile?combatShips:foes).some(other=>distance(other.mapPosition,u.mapPosition)<7)
        });
        return {
          commander:profile.name,
          colonies:allDevelopTargets.map(t=>t.getName()),
          history:journal.filter(e=>/colonisée|conquête|base ennemie|capturé|archives récupérées|libérée/i.test(e.text)).slice(-12).map(e=>tr(e.text)),
          alert:foes.length>0||incursion.remainingMs>0,
          contacts:[...foes.map(u=>contact(u,true)),...allies.map(u=>contact(u,false))]
        };
      }
    };
  }
  function sortie(p:DevelopTarget,kind:"landing"|"mining"|"eva"){
    if(suspended||gameOver||!allDevelopTargets.includes(p))return;
    suspended=true;scene.detachControl();pause.hold(true);office.update(false);mobile?.hide();
    const resume=()=>{combatScene=undefined;suspended=false;scene.attachControl();pause.hold(false)};
    let done=false;
    import("../mission/DeepFlightScene").then(({createDeepFlightScene})=>{
      const game=createDeepFlightScene(engine,{kind,planetName:p.getName(),specialization:p.specialization,biome:p.biome?.id,eraIndex:currentEraIndex},result=>{
        if(done)return;
        done=true;
        queueMicrotask(()=>{
          resume();game.dispose();
          if(!result.success)return;
          if(kind==="landing"){visit(p);return}
          const gains:string[]=[];
          for(const key of ["minerals","energy","tools"] as const){
            const before=p.storage[key];
            depositTo(p.storage,key,result.reward[key],p.capacity);
            if(result.reward[key])gains.push("+"+(p.storage[key]-before)+" "+tr(RESOURCE_LABELS[key]));
          }
          const ship=combatShips.filter(u=>u.hp<maxHpOf(u,COMBAT_SHIP_MAX_HP)).sort((a,b)=>Number(!!b.titan)-Number(!!a.titan)||a.hp-b.hp)[0];
          if(ship&&result.repaired){
            const max=maxHpOf(ship,COMBAT_SHIP_MAX_HP), hp=ship.hp;
            ship.hp=Math.min(max,hp+Math.ceil(max*result.repaired));
            gains.push("+"+(ship.hp-hp)+(isEnglish()?" HP":" PV"));
          }
          notify(p.getName()+" · "+gains.join(" · "));refreshHud();saveGame();
        });
      });
      combatScene=game.scene;
    }).catch(error=>{console.error(error);resume();notify("Visite indisponible.")});
  }
  function visit(p:DevelopTarget,mode?:"ship"|"wreck"|"armory",orbit=false,
    operation?:{kind:"ancient"|"boarding";success:()=>void}){
    if(suspended||gameOver)return;
    suspended=true;scene.detachControl();pause.hold(true);office.update(false);mobile?.hide();
    const resume=()=>{combatScene=undefined;suspended=false;scene.attachControl();pause.hold(false)};
    if(mode){
      const wreck=!operation&&mode==="wreck"?nearbyWreck():undefined;
      if(!operation&&mode==="wreck"&&!wreck&&sector(extra,p.key).salvaged){resume();return}
      import("../mission/interior").then(({interior})=>{
        combatScene=interior(engine,p,mode,completed=>{
          if(completed){
            if(operation)operation.success();
            else if(wreck)battleFx.salvage(wreck);
            else sector(extra,p.key).salvaged=true;
          }
          resume();refreshHud();saveGame();
        },commanderLevel(commanderXp),{
          bridge:bridgeFor(p),expedition:operation?.kind,
          excursion:mode!=="wreck"?kind=>sortie(p,kind):undefined,
          liveMap:mode==="ship" ? enabled=>{
            pause.hold(!enabled);
            if(enabled&&pause.isPaused()){
              pause.hold(true);
              return false;
            }
            return enabled;
          }:undefined,
          available: ()=>!gameOver&&isSpaceProgramUnlocked(),
          remaining: () => missionCooldownRemaining(missionReadyAt,pause.now()),
          choose: (display,depart,cancel)=>chooseSpaceMission(p,display,depart,cancel),
        });
        if(mode==="ship"){
          const deck=combatScene;
          deck.onBeforeRenderObservable.add(()=>{
            if(deck!==combatScene||pause.isPaused())return;
            updateWorld((engine.getDeltaTime()/1000)*speed);
            if(gameOver)queueMicrotask(()=>{if(deck===combatScene){deck.dispose();resume()}});
          });
        }
      }).catch(error=>{console.error(error);resume();notify("Visite indisponible.");});
      return;
    }
    import("../mission/tour").then(({tour})=>{
      const district=town(extra.regions,p),body=decorativePlanets.find(q=>q.developTarget===p);
      combatScene=tour(engine,p,extra.vehicle,record.cinema,()=>{resume();refreshHud();saveGame()},district.services,orbit,{
        district,queued:b=>isQueued(p.key+":"+b.id),build:b=>upgradeBuilding(p,b),life:life(extra,p.key),
        civilization:(empire.state.aliens.find(a=>body&&a.claims.includes(body.index))??empire.state.aliens[extra.sectors[p.key]?.former??-1])?.id,
        guest:!allDevelopTargets.includes(p)
      });
    }).catch(error=>{console.error(error);resume();notify("Visite indisponible.");});
  }
  const cosmicAvailable=(id:number)=>!!discovered[id] && !solarSystem[id]?.mineable &&
    !extra.cosmos.settlements[id] && !empire.isClaimed(id) && !enemy.baseByIndex.get(id)?.alive &&
    decorativePlanets.some(p=>p.index===id&&!p.colonized);
  const office=council({
    cosmic:{
      bodies:solarSystem,clock:()=>playMs,clouds,available:cosmicAvailable,
      decide(id,policy){
        const world=decorativePlanets.find(p=>p.index===id);
        if(!world)return false;
        if(policy==="archive"){
          const ships=[...fleet.colonistShips,...fleet.cargoShips,...combatShips,...supportShips,...radarShips];
          if(!surveyRuins(extra.cosmos,id,discovered[id],ships.map(s=>s.mapPosition),world.pos))return false;
          record.relics++;
          if(extra.cosmos.ruins.length===3)record.credits+=500;
          return true;
        }
        if(!cosmicAvailable(id))return false;
        if(policy==="machine"||policy==="habitat"){
          if(primitive(id)||solarSystem[id].kind!=="moon"||currentEraIndex<5||record.credits<600||homeTarget.storage.alloys<250)return false;
          record.credits-=600;homeTarget.storage.alloys-=250;
        extra.cosmos.settlements[id]=policy;
          markPlanetColonized(world);
          const target=world.developTarget;
          if(policy==="habitat")target.populationCap+=50;
          else for(const b of target.buildings)if(["extractor","factory","generator"].includes(b.id))b.level=Math.max(b.level,3);
          target.capacity+=1000;
          target.rename?.((policy==="machine"?"⚙ ":"◎ ")+world.name);
        }else{
          if(!primitive(id))return false;
          if(policy==="teach"){
            if(homeTarget.storage.tools<150)return false;
            homeTarget.storage.tools-=150;
          }
          if(policy==="conquer"){
            if(combatShips.filter(u=>distance(u.mapPosition,world.pos)<6).length<2)return false;
            record.morale=Math.max(0,record.morale-10);markPlanetColonized(world);
          }
          empire.state.aliens.forEach((a,i)=>{
            if(a.claims.some(index=>discovered[index]))reputation(extra.congress,i,policy==="conquer"?-8:4);
          });
        }
        extra.cosmos.settlements[id]=policy;return true;
      }
    },
    firePrototype(ship,i){
      const weapon=prototypes[i];
      if(!weapon||!combatShips.includes(ship)||record.cooldown>0||homeTarget.storage.energy<weapon.cost||pause.isPaused())return false;
      const foes=prototypeTargets(ship.mapPosition,enemy.raiders,i);
      if(!foes.length)return false;
      homeTarget.storage.energy-=weapon.cost;
      record.cooldown=35;
      for(const foe of foes){
        battleFx.volley(ship.mapPosition,foe.mapPosition);
        if(i===2)foe.stun=15;
        foe.power-=weapon.power;
        if(foe.power<=0){battleFx.blast(foe.mapPosition);enemy.destroyRaider(foe);experience([ship]);stats.raidsRepelled++;}
      }
      refreshHud();return true;
    },
    wreckAvailable:()=>!!nearbyWreck(),
    archives,
    territory(id){
      const world=decorativePlanets.find(p=>p.index===id);
      const i=empire.state.aliens.findIndex(a=>a.claims.includes(id));
      if(!world||world.colonized||!discovered[id]||i<0||record.credits<450||![1,4].includes(record.relations[i]))return false;
      const ally=empire.state.aliens[i];
      if(ally.claims.length<2||enemy.baseByIndex.get(id)?.alive)return false;
      record.credits-=450;ally.reserve=(ally.reserve??0)+450;
      ally.claims=ally.claims.filter(n=>n!==id);
      markPlanetColonized(world);delete record.siege[id];return true;
    },
    commission(){
      if(combatShips.some(u=>u.titan)||currentEraIndex<5||homeTarget.storage.alloys<400||record.credits<800)return false;
      homeTarget.storage.alloys-=400;record.credits-=800;
      const titan=fleet.spawnCombatShip(homeTarget.mapPosition,false,true);
      titan.titan=true;equipTitan(titan);titan.callsign="Titan";titan.hp=maxHpOf(titan,COMBAT_SHIP_MAX_HP);
      return true;
    },
    deploy(titan){
      if(!titan.titan||!combatShips.includes(titan)||homeTarget.storage.minerals<120||homeTarget.storage.alloys<40)return false;
      homeTarget.storage.minerals-=120;homeTarget.storage.alloys-=40;
      fleet.spawnCombatShip(titan.mapPosition);return true;
    },
    escort(){fleet.stopSelected()},
    hunt(r){
      if(!r.den||r.den.warning>0)return false;
      const hunters=combatShips.filter(u=>distance(u.mapPosition,r.den!)<7);
      if(hunters.length<2)return false;
      battleFx.skirmish(new Vector3(r.den.x,0,r.den.z),hunters[0].mapPosition,true);
      record.credits+=150;experience(hunters);delete r.den;r.safe=90;return true;
    },
    extra,charted,checkpoint,visit,sortie,stations:p=>empire.open(p.key),
    rescue(p){
      if(!life(extra,p.key).disaster||suspended||gameOver)return;
      visit(p);
    },
    goals:()=>victoryProgress().map(([name,n,max])=>[name,n+" / "+max]),
    pact:i=>empire.pact(i),
    recall(id){
      const group=extra.squads[id-1];fleet.recallSquad(id);
      if(isFormation(group.formation))fleet.setFormation(group.formation);
    },
    fort(){
      const pos={x:-mapRoot.leftInPixels/(BASE_SCALE*mapRoot.scaleX),z:-mapRoot.topInPixels/(BASE_SCALE*mapRoot.scaleY)};
      if(record.credits<300||!exploration.isCharted(pos)||extra.forts.some(f=>distance(f,pos)<8))return false;
      extra.forts.push(pos);record.credits-=300;return true;
    },
    board(){
      const raid=enemy.raiders.find(r=>r.image.isVisible&&r.power<=15&&supportShips.some(u=>u.role==="troop"&&distance(u.mapPosition,r.mapPosition)<=5));
      if(!raid)return false;
      const troop=supportShips.find(u=>u.role==="troop"&&distance(u.mapPosition,raid.mapPosition)<=5)!;
      if(suspended||gameOver)return false;
      office.root.close();
      visit(homeTarget,"wreck",false,{kind:"boarding",success(){
        if(!enemy.raiders.includes(raid)||!supportShips.includes(troop))return;
        fleet.removeSupportShip(troop);
        const prize=fleet.spawnCombatShip(raid.mapPosition.clone());
        prize.hp=COMBAT_SHIP_MAX_HP*.5;
        prize.callsign="CR-"+(++extra.captured);
        enemy.destroyRaider(raid);
        const foe=empire.state.aliens.findIndex((a,i)=>a.claims.length&&record.relations[i]===2);
        if(foe>=0)capture(extra.intrigue,foe);
        stats.raidsRepelled++;
        notify(tr("Abordage réussi · chasseur capturé"),prize.mapPosition);
      }});
      return true;
    },
    escortFleet(){
      for(let i=0;i<2;i++)fleet.spawnCombatShip(townCenterPos.clone());
    },
    liberate(p){
      const troops=supportShips.find(u=>u.role==="troop"&&distance(u.mapPosition,p.mapPosition)<=6);
      if(!troops)return false;
      fleet.removeSupportShip(troops);sector(extra,p.key).occupied=false;return true;
    },

    state:record,empire:empire.state,home:homeTarget,colonies:allDevelopTargets,worlds:decorativePlanets,
    ships:combatShips,discovered,raids:enemy.raiders,select:()=>[...selectedCombats],
    era:()=>currentEraIndex,save:()=>{refreshHud();saveGame();},
    canOpen:()=>!choosingProfile&&!suspended&&!gameOver,
    focus:(x,z,scale)=>{changeZoom(Math.max(dynamicMinZoom,scale));focusOnPlanet(new Vector3(x,0,z));},
    travel(i){
      if(!record.stars||!charted(i)||!fleet.selectedShips().length||homeTarget.storage.energy<35)return false;
      const travelers=fleet.selectedShips().filter(u=>!("job" in u && u.job));
      if(!travelers.length)return false;
      homeTarget.storage.energy-=35;
      const sun=systems[i];
      fleet.stopSelected();
      travelers.forEach((unit,n)=>{
        const a=n*2*Math.PI/travelers.length;
        unit.mapPosition.set(sun.x+4*Math.cos(a),0,sun.z+4*Math.sin(a));unit.target=null;placeMarker(unit);
      });
      changeZoom(.55);focusOnPlanet(new Vector3(sun.x,0,sun.z));
      return true;
    },
    attack(id,land){
      const p=decorativePlanets.find(p=>p.index===id);
      const alien=empire.state.aliens.find(a=>a.claims.includes(id));
      if(!p||!alien||p.colonized||enemy.baseByIndex.get(id)?.alive)return false;
      const near=(unit:ColonistShip)=>distance(unit.mapPosition,p.pos)<=6;
      const guards=combatShips.filter(near);
      if(!land){
        if(!guards.length||homeTarget.storage.energy<25||record.siege[id]===0)return false;
        homeTarget.storage.energy-=25;
        record.siege[id]=Math.max(0,(record.siege[id]??20+5*alien.tech)-Math.ceil(strength(guards)*6));
        battleFx.skirmish(guards[0].mapPosition,p.pos,false);
        fleet.applyDamageToFleet(guards,alien.tech*2);experience(guards);
      }else{
        const troops=supportShips.find(ship=>ship.role==="troop"&&near(ship));
        if(!troops||(record.siege[id]??100)>(record.officers&4?10:0))return false;
        if(suspended||gameOver||missionCooldownRemaining(missionReadyAt,pause.now())>0)return false;
        fleet.removeSupportShip(troops);
        office.root.close();capital=id;
        startMission({planetName:p.name,specialization:p.developTarget.specialization,eraIndex:currentEraIndex,kind:"assault",biome:p.developTarget.biome?.id,leader:diplomacy.leader},id);
      }
      return true;
    },
    ability(unit){
      if(record.flagship===2){
        for(const u of combatShips)if(distance(u.mapPosition,unit.mapPosition)<12)u.hp=Math.min(maxHpOf(u,COMBAT_SHIP_MAX_HP),u.hp+25);
      }else{
        const targets=enemy.raiders.filter(r=>r.image.isVisible&&distance(r.mapPosition,unit.mapPosition)<24);
        if(!targets.length)return false;
        for(const r of targets.slice(0,record.flagship===0?1:4)){
          battleFx.skirmish(r.mapPosition,unit.mapPosition,true);r.power-=record.flagship===0?36:15;
          if(r.power<=0){enemy.destroyRaider(r);experience([unit]);stats.raidsRepelled++;}
        }
      }
      record.cooldown=35;return true;
    },
    battle:engage,launch:()=>{
      if(!combatShips.length)fleet.spawnCombatShip(townCenterPos);
      record.nextWave=15;office.root.close();
    },theater:title=>sequence(title,townCenterPos)
  });
  if(coarse){
    mobile=createMobileHud(baseActions,fleet,topBar.stats,dockItems,{
      radialMap:{
        home:townCenterIcon, target:homeTarget, planets:decorativePlanets,
        focus:focusOnPlanet, manage:openDevelopmentPanel,
        visit:target=>visit(target,undefined,true),
        canMoveTo:planet=>!enemy.baseByIndex.get(planet.index)?.alive,
        attack:planet=>{
          const base=enemy.baseByIndex.get(planet.index);
          if(base?.alive)orderBaseAttack(base);
        }
      },
      visit:mode=>visit(currentDevelopTarget,mode),canBoard:()=>combatShips.length>0,
      close:()=>developPanel.isVisible=false,home:()=>openDevelopmentPanel(homeTarget),
      pause:togglePause,council:office.open,speed:()=>setSpeed(speed===1?2:1),
      fit:()=>{mapRoot.leftInPixels=mapRoot.topInPixels=0;changeZoom(dynamicMinZoom)}
    });
    scene.onDisposeObservable.add(()=>mobile?.dispose());
    developPanel.alpha=0;
    developPanel.isHitTestVisible=false;
    for(const id of ["topBar","zoomColumn","dock"]) {
      const control=ui.getControlByName(id);
      if(control)control.isVisible=false;
    }
  }
  scene.onBeforeRenderObservable.add(()=>{
    if(mobile){
      const size=mobile.large?204:104;
      radar.isVisible=!choosingProfile&&!developPanel.isVisible&&!sidePanels.some(p=>p.isVisible);
      radar.scaleX=radar.scaleY=size/204;
      radar.leftInPixels=(204-size)/2-8;
      radar.topInPixels=(204-size)/2-72;
      cornerStack.topInPixels=-size-78;
      if(choosingProfile||suspended||gameOver||office.root.open||sidePanels.some(p=>p.isVisible)) mobile.hide();
      else mobile.update(developPanel.isVisible,pause.isPaused(),OBJECTIVES[objectiveIndex]?objectiveText.text:"");
    }
    office.update(!choosingProfile&&!suspended&&!gameOver&&!developPanel.isVisible&&!sidePanels.some(p=>p.isVisible));
    for(const ship of combatShips){
      if(ship.outfit)equipOutfit(ship,ship.outfit);
      ship.image.shadowColor=palette[record.color];
      ship.image.shadowBlur=ship.flagship?12:5;
      ship.ring.color=palette[record.color];
      const size=ship.titan?116:ship.flagship?84:ship.carrier?58:ship.frigate?50:42;
      ship.image.widthInPixels=ship.image.heightInPixels=size;
    }
  });


  if (savedData) {
    suppressNotifications = true;
    applySavedState(savedData, {
      homeTarget, decorativePlanets, resourceNodeClaims, allDevelopTargets, townCenterPos,
      fleet, enemy, markPlanetColonized, revealBody,
      placeMarker(ship){
        if("titan" in ship && ship.titan)equipTitan(ship);
        placeMarker(ship);
      },
      setHomeIntegrity: (value) => { homeIntegrity = value; },
    });
    fleet.restoreOrders(savedData.fleetOrders);
    // Early saves from before ship-based discovery may have no way to reach a deposit.
    if (!isSpaceProgramUnlocked() && !supportShips.length && !combatShips.length && !radarShips.length && !fleet.colonistShips.length) {
      fleet.spawnSupportShip("scout", townCenterPos);
    }
    refreshHud();
    refreshPlanetsStat();
    suppressNotifications = false;
  }
  // Restoring replays colonize/destroy actions, which bump the counters a second time.
  if (savedData?.stats) Object.assign(stats, savedData.stats);
  refreshHomeIntegrityStat();
  if (!gameOver && homeIntegrity <= 0) triggerDefeat();
  savedData?.productionQueue?.forEach((item) => queueProduction(item.order, item.label, item.totalMs, item.remainingMs));
  refreshCorner();

  surveyActive = true;
  const AUTOSAVE_INTERVAL_MS = 30000;
  window.setInterval(saveGame, AUTOSAVE_INTERVAL_MS);

  function guideSteps(): GuideStep[] {
    const onScreen = (pos: Vector3) => ({
      x: mapRoot.leftInPixels + pos.x * BASE_SCALE * mapRoot.scaleX,
      y: mapRoot.topInPixels + pos.z * BASE_SCALE * mapRoot.scaleY,
    });
    const nearestFreeNode = () =>
      [...resourceNodeClaims]
        .filter(([index, node]) => discovered[index] && !node.isOwned())
        .map(([index]) => solarSystem[index].pos)
        .sort((a, b) => Vector3.Distance(a, townCenterPos) - Vector3.Distance(b, townCenterPos))[0];
    return [
      {
        text: () => "Cliquez sur votre base, entourée en jaune, pour ouvrir son panneau.",
        target: () => onScreen(townCenterPos),
        done: () => developPanel.isVisible && currentDevelopTarget === homeTarget,
      },
      {
        text: () => "Construisez l'extracteur minier : il produira des minerais en continu.",
        // Offsets of the first building card inside the centred base panel.
        target: () => (developPanel.isVisible ? { x: -236, y: 23 } : onScreen(townCenterPos)),
        done: () => buildingLevel(homeTarget.buildings, "extractor") > 0 || isQueued(`${homeTarget.key}:extractor`),
      },
      {
        text: () => !developPanel.isVisible && !nearestFreeNode()
          ? "Choisissez un éclaireur puis cliquez dans le vide pour chercher un gisement."
          : "Fermez le panneau (croix ou Échap), puis cliquez un gisement pour le revendiquer.",
        target: () => {
          if (developPanel.isVisible) return { x: 306, y: -326 };
          const node = nearestFreeNode();
          return node ? onScreen(node) : null;
        },
        done: () => stats.nodesClaimed > 0,
      },
      {
        text: () => "Ouvrez « Tech » en bas : vous verrez ce qu'exige la prochaine ère.",
        // Second of the seven dock buttons.
        target: () => ({ x: -148, y: ui.getSize().height / 2 - 43 }),
        done: () => techTree.panel.isVisible,
      },
    ];
  }
  if (choosingProfile) {
    pause.hold(true);
    const setup = coarse ? (start:Parameters<typeof mobileProfile>[0])=>{setupPanel=mobileProfile(start)} : (start:Parameters<typeof mobileProfile>[0])=>showProfileSetup(ui,start);
    setup((chosen) => {
      sessionStorage.setItem("orbitalConquest.newProfile", JSON.stringify(chosen));
      location.reload();
    });
  } else {
    if (pendingProfile) { fleet.spawnSupportShip("scout", townCenterPos); saveGame(); }
    pause.hold(false);
    if (sessionStorage.getItem(SAVE_KEY + ".paused")) togglePause();
    startGuide(ui, scene, guideSteps());
  }

  return {
    scene,
    render: () => (combatScene ?? scene).render(),
    update: updateWorld,
    setSuspended(value: boolean) {
      suspended = value;
      if(setupPanel)setupPanel.hidden=value;
      if(value){office.update(false);mobile?.hide();}
      cancelSelection();
      isShiftDown = false;
      if (value) scene.detachControl();
      else scene.attachControl();
    },
    finishMission,
    eraIndex: () => currentEraIndex,
    setMissionAlertListener(listener) {
      onMissionAlert = listener;
    },
  };
}
