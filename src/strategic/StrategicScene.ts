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
import { InputText } from "@babylonjs/gui/2D/controls/inputText";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { ScrollViewer } from "@babylonjs/gui/2D/controls/scrollViewers/scrollViewer";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";

import { playSfx } from "../core/AudioManager";
import type { MissionContext, MissionResult } from "../mission/missions";
import { createIncursionState, endIncursion, tickIncursion, type IncursionState } from "./incursions";
import { advanceObjectives, OBJECTIVES } from "./objectives";
import {
  ARRIVE_EPSILON,
  MINERALS_PER_TICK,
  NODE_RESERVE_BASE,
  PASSIVE_TICK_MS,
  COLONIST_SPEED,
  COLONIZE_RANGE,
  BUILDING_BASE_DURATION_MS,
  BUILDING_DURATION_PER_LEVEL_MS,
  HOME_STORAGE_CAPACITY,
  PLANET_STORAGE_CAPACITY,
  MOON_STORAGE_CAPACITY,
  CARGO_SPEED,
  CARGO_TRIP_AMOUNT,
  COMBAT_SPEED,
  RADAR_SPEED,
  RADAR_SCAN_RANGE,
  CREW_PER_SHIP,
  AI_BASE_COUNT,
  AI_BASE_INITIAL_POWER,
  AI_BASE_MAX_POWER,
  AI_BASE_POWER_REGEN_PER_TICK,
  AI_RAIDER_POWER,
  AI_RAIDER_SPEED,
  AI_BASE_RAID_COOLDOWN_MS,
  AI_RAID_STAGGER_MS,
  AI_CONTACT_RANGE,
  AI_DEFENSE_RANGE,
  AI_LATE_WARNING_RANGE,
  ASSAULTS_TO_DESTROY_BASE,
  AI_TICK_MS,
  COLONY_GRACE_MS,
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
  JOURNAL_MAX_ENTRIES,
  PLANET_ICON,
  COLONIST_ICON,
  MINERALS_ICON,
  ENERGY_ICON,
  POPULATION_ICON,
  PLANETS_STAT_ICON,
  ALLOYS_ICON,
  TOOLS_ICON,
  CARGO_ICON,
  COMBAT_ICON,
  RADAR_ICON,
  AI_BASE_ICON,
  AI_RAIDER_ICON,
  HOME_INTEGRITY_ICON,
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
} from "./config";
import { generateGalaxy, reconstructSolarSystem } from "./galaxy";
import {
  buildingCost,
  buildingLevel,
  buildingToolsCost,
  canAffordFrom,
  COMBAT_SHIP_POWER,
  computeProduction,
  createDefaultStats,
  depositTo,
  distributeDamage,
  emptyStorage,
  FLAK_POWER_PER_LEVEL,
  formatMs,
  MINEFIELD_REDUCTION_PER_LEVEL,
  MISSILE_DAMAGE_PER_LEVEL,
  MISSION_COOLDOWN_MS,
  missionCooldownRemaining,
  raidOutcome,
  sackStorage,
  SHIELD_ABSORB_PER_LEVEL,
  spendFrom,
} from "./rules";
import { loadSaveData, SAVE_KEY } from "./save";
import type {
  AiBase,
  AiRaider,
  CargoShip,
  ColonistShip,
  CombatShip,
  DevelopTarget,
  GameStats,
  JournalEntry,
  PlanetBuilding,
  PlanetStorage,
  ProductionItem,
  ProductionOrder,
  RadarShip,
  SaveData,
  ShipDef,
  ShipKind,
} from "./types";
import {
  createButton,
  createIconBadge,
  createJournalPanel,
  createSettingsPanel,
  createSidePanel,
  createStatsPanel,
  showEndOfGame,
  showTutorial,
} from "./ui";

/** The map stays alive while the player is on foot, so nothing in progress is lost. */
export interface StrategicController {
  scene: Scene;
  /** Advances ships and construction; only needed while this scene is not being rendered. */
  update(dtSeconds: number): void;
  /** Ignores all input while a mission is on screen. */
  setSuspended(suspended: boolean): void;
  finishMission(result: MissionResult): void;
}

export function createStrategicScene(engine: Engine, onLaunchMission: (context: MissionContext) => void): StrategicController {
  const savedData = loadSaveData();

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
  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    if (suspended) return;
    tryColonizeAt(e);
  };
  canvas.addEventListener("contextmenu", onContextMenu);

  // Zoom is wired to the native "wheel" event directly, not Babylon's PointerEventTypes.POINTERWHEEL:
  // that abstraction depends on camera.attachControl() having been called to hook up wheel handling,
  // which this GUI-only scene deliberately never does (no 3D content for a camera to control here).
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (suspended) return;
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.min(MAX_ZOOM, Math.max(dynamicMinZoom, mapRoot.scaleX * zoomFactor));
    mapRoot.scaleX = newScale;
    mapRoot.scaleY = newScale;
    applyZoomCounterScale(newScale);
    revealVisibleBodies();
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
    revealVisibleBodies();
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
    if (suspended || ui.focusedControl) return;
    switch (e.key.toLowerCase()) {
      case "t":
        toggleSidePanel(techTree.panel, rebuildTechTreeRows);
        break;
      case "g":
        toggleSidePanel(settings.panel);
        break;
      case "j":
        toggleSidePanel(journalView!.panel, journalView!.refresh);
        break;
      case "c":
        selectedRadars.forEach((s) => setRadarSelected(s, false));
        selectedRadars.clear();
        if (selectedColonist) setColonistSelected(selectedColonist, false);
        selectedColonist = null;
        combatShips.forEach((s) => {
          selectedCombats.add(s);
          setCombatSelected(s, true);
        });
        break;
      case "r":
        selectedCombats.forEach((s) => setCombatSelected(s, false));
        selectedCombats.clear();
        if (selectedColonist) setColonistSelected(selectedColonist, false);
        selectedColonist = null;
        radarShips.forEach((s) => {
          selectedRadars.add(s);
          setRadarSelected(s, true);
        });
        break;
      case "escape":
        sidePanels.forEach((p) => (p.isVisible = false));
        developPanel.isVisible = false;
        selectedCombats.forEach((s) => setCombatSelected(s, false));
        selectedCombats.clear();
        selectedRadars.forEach((s) => setRadarSelected(s, false));
        selectedRadars.clear();
        if (selectedColonist) setColonistSelected(selectedColonist, false);
        selectedColonist = null;
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  window.addEventListener("keydown", onHotkeyDown);

  const ui = AdvancedDynamicTexture.CreateFullscreenUI("StrategicUI", true, scene);

  // ---------------------------------------------------------------------
  // Starfield background (procedurally scattered star sprites, fixed — does not pan/zoom)
  // ---------------------------------------------------------------------
  const backdrop = new Rectangle("backdrop");
  backdrop.width = "100%";
  backdrop.height = "100%";
  backdrop.thickness = 0;
  backdrop.background = "#05050f";
  backdrop.isHitTestVisible = false;
  ui.addControl(backdrop);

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

  function mapToPixels(mapX: number, mapZ: number) {
    return { left: mapX * BASE_SCALE, top: mapZ * BASE_SCALE };
  }

  // Orbit rings scale normally with zoom (so they visibly "close in" as you zoom out), but every
  // icon/ring/label registered here is counter-scaled to stay a constant, readable on-screen size —
  // otherwise bodies far from the star would shrink to sub-pixel and vanish long before the system
  // actually finishes fitting on screen.
  const zoomIndependentControls: Control[] = [];
  function applyZoomCounterScale(mapScale: number) {
    // Partial (not full) compensation: icons stay much more visible when zoomed way out than
    // raw linear shrinking would allow, but still shrink somewhat at extreme zoom-out so nearby
    // bodies don't fully overlap once positions compress enough to fit the whole system on screen.
    const counterScale = Math.max(1, Math.pow(1 / mapScale, 0.55));
    for (const control of zoomIndependentControls) {
      control.scaleX = counterScale;
      control.scaleY = counterScale;
    }
  }

  // ---------------------------------------------------------------------
  // Town Center (home planet icon)
  // ---------------------------------------------------------------------
  const townCenterPos = new Vector3(0, 0, 0);
  const townCenterIcon = new Image("townCenter", PLANET_ICON);
  townCenterIcon.widthInPixels = 44;
  townCenterIcon.heightInPixels = 44;
  townCenterIcon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  townCenterIcon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  {
    const p = mapToPixels(townCenterPos.x, townCenterPos.z);
    townCenterIcon.leftInPixels = p.left;
    townCenterIcon.topInPixels = p.top;
  }
  townCenterIcon.onPointerClickObservable.add(() => {
    if (isShiftDown && (selectedCombats.size > 0 || selectedRadars.size > 0)) {
      if (selectedCombats.size > 0) orderCombatTo(townCenterPos, true);
      if (selectedRadars.size > 0) orderRadarTo(townCenterPos, true);
      return;
    }
    toggleDevelopmentPanel(homeTarget);
  });
  mapRoot.addControl(townCenterIcon);
  zoomIndependentControls.push(townCenterIcon);

  const townCenterLabel = new TextBlock("townCenterLabel", "Base");
  townCenterLabel.color = "#cfe8ff";
  townCenterLabel.fontSize = 14;
  townCenterLabel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  townCenterLabel.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  townCenterLabel.isHitTestVisible = false;
  townCenterLabel.leftInPixels = townCenterIcon.leftInPixels;
  townCenterLabel.topInPixels = townCenterIcon.topInPixels + 36;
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
  const journal: JournalEntry[] = savedData?.journal ?? [];
  let missionReadyAt = savedData?.missionReadyAt ?? 0;
  const allDevelopTargets: DevelopTarget[] = [homeTarget];
  let currentDevelopTarget: DevelopTarget = homeTarget;

  const solarSystem = savedData ? reconstructSolarSystem(savedData.solarSystem) : generateGalaxy();

  // The zoom-out floor is derived from this system's actual size and the current viewport,
  // not a fixed guess — however many bodies exist, zooming out fully always reveals all of them.
  const maxBodyRadius = Math.max(...solarSystem.map((b) => b.pos.length()), 1);
  const viewportMin = Math.min(canvas.clientWidth || 1200, canvas.clientHeight || 800);
  const dynamicMinZoom = Math.min(MAX_ZOOM, Math.max(0.02, (viewportMin * 0.46) / (maxBodyRadius * BASE_SCALE)));

  // ---------------------------------------------------------------------
  // Fog of war: every body's data exists from the start, but its icon/ring/label
  // stay hidden until "discovered" — a handful of close planets are revealed
  // immediately, the rest reveal progressively as you zoom out far enough to
  // actually see where they are.
  // ---------------------------------------------------------------------
  const INITIAL_REVEAL_RADIUS = 14;
  const bodyControls: Control[][] = solarSystem.map(() => []);
  const discovered: boolean[] = solarSystem.map(() => false);
  let discoveredCount = 0;

  function registerBodyControl(index: number, control: Control) {
    control.isVisible = false;
    bodyControls[index].push(control);
  }

  function revealBody(index: number) {
    if (discovered[index]) return;
    discovered[index] = true;
    discoveredCount++;
    bodyControls[index].forEach((c) => (c.isVisible = true));
  }

  // Checks what's actually on screen right now (accounting for BOTH pan and zoom), not just
  // distance from the star — otherwise panning sideways would never reveal anything new.
  function revealVisibleBodies() {
    const halfW = (canvas.clientWidth || 1200) / 2 + 60;
    const halfH = (canvas.clientHeight || 800) / 2 + 60;
    solarSystem.forEach((body, i) => {
      if (discovered[i]) return;
      const screenX = mapRoot.leftInPixels + body.pos.x * BASE_SCALE * mapRoot.scaleX;
      const screenY = mapRoot.topInPixels + body.pos.z * BASE_SCALE * mapRoot.scaleY;
      if (Math.abs(screenX) <= halfW && Math.abs(screenY) <= halfH) revealBody(i);
    });
  }

  /** Unconditional — "show me the whole system" shouldn't depend on screen-space projection
   * math at all, unlike the pan/zoom-driven reveal above. */
  function revealAllBodies() {
    solarSystem.forEach((_, i) => revealBody(i));
  }

  /** Decorative planets, tracked outside the GUI so a raw right-click can hit-test them directly. */
  interface DecorativePlanet {
    index: number;
    pos: Vector3;
    sizePx: number;
    colonizedRing: Ellipse;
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
  /** Populated once decorativePlanets is complete (see "AI empire" section below); the click
   * handler below only reads from it once clicked, long after this closure captures it. */
  const aiBaseByIndex = new Map<number, AiBase>();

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
    registerBodyControl(index, label);
    return label;
  }

  // Faint orbit rings, purely decorative.
  solarSystem.forEach((body, i) => {
    const orbitDiameterPx = body.pos.length() * BASE_SCALE * 2;
    const orbitRing = new Ellipse(`orbitRing-${i}`);
    orbitRing.widthInPixels = orbitDiameterPx;
    orbitRing.heightInPixels = orbitDiameterPx;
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

      const colonizedRing = new Ellipse(`colonizedRing-${i}`);
      colonizedRing.widthInPixels = 56;
      colonizedRing.heightInPixels = 56;
      colonizedRing.thickness = 3;
      colonizedRing.color = "#4a90e2";
      colonizedRing.background = "transparent";
      colonizedRing.isVisible = false;
      colonizedRing.isHitTestVisible = false;
      colonizedRing.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
      colonizedRing.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
      colonizedRing.leftInPixels = p.left;
      colonizedRing.topInPixels = p.top;
      mapRoot.addControl(colonizedRing);
      zoomIndependentControls.push(colonizedRing);

      const icon = new Image(`planet-${i}`, PLANET_VARIANT_ICONS[Math.floor(Math.random() * PLANET_VARIANT_ICONS.length)]);
      const size = body.kind === "planet" ? 26 + Math.random() * 16 : 10 + Math.random() * 8;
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
        sizePx: size,
        colonizedRing,
        colonized: false,
        name: body.name,
        nameLabel,
        developTarget: {
          key: `planet-${i}`,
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

      icon.onPointerClickObservable.add(() => {
        const base = aiBaseByIndex.get(i);
        if (base && base.alive) {
          // An enemy-held planet: only an attack order makes sense here, not colonization.
          if (selectedCombats.size > 0) orderCombatTo(body.pos, isShiftDown);
          return;
        }
        const hasFleetSelection = selectedColonist !== null || selectedCombats.size > 0 || selectedRadars.size > 0;
        if (planetState.colonized && !(isShiftDown && hasFleetSelection)) {
          toggleDevelopmentPanel(planetState.developTarget);
        } else if (selectedColonist) {
          orderColonistTo(selectedColonist, body.pos);
        } else if (selectedCombats.size > 0) {
          orderCombatTo(body.pos, isShiftDown);
        } else if (selectedRadars.size > 0) {
          orderRadarTo(body.pos, isShiftDown);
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
      notify(`${body.name} revendiqué : il produit des ${RESOURCE_LABELS[body.yieldType]}.`);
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
          notify(`Le gisement de ${body.name} est épuisé.`);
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
  let gameOver: "victory" | "defeat" | null = null;
  const aiBases: AiBase[] = [];
  const aiRaiders: AiRaider[] = [];

  function spawnAiBase(planet: DecorativePlanet) {
    const p = mapToPixels(planet.pos.x, planet.pos.z);
    const ring = new Ellipse(`aiBaseRing-${planet.index}`);
    ring.widthInPixels = 64;
    ring.heightInPixels = 64;
    ring.thickness = 3;
    ring.color = "#e24a4a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    ring.leftInPixels = p.left;
    ring.topInPixels = p.top;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);
    registerBodyControl(planet.index, ring);

    const badge = createIconBadge(`aiBaseBadge-${planet.index}`, AI_BASE_ICON, "#e24a4a", 20);
    badge.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    badge.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    badge.leftInPixels = p.left;
    badge.topInPixels = p.top - 26;
    badge.isHitTestVisible = false;
    mapRoot.addControl(badge);
    zoomIndependentControls.push(badge);
    registerBodyControl(planet.index, badge);

    const base: AiBase = {
      planetIndex: planet.index,
      pos: planet.pos,
      power: AI_BASE_INITIAL_POWER,
      alive: true,
      ring,
      badge,
      raidCooldownMs: AI_BASE_RAID_COOLDOWN_MS + aiBases.length * AI_RAID_STAGGER_MS,
      assaults: 0,
    };
    aiBases.push(base);
    aiBaseByIndex.set(planet.index, base);
    return base;
  }

  decorativePlanets
    .filter((p) => p.pos.length() > INITIAL_REVEAL_RADIUS * 2)
    .sort((a, b) => b.pos.length() - a.pos.length())
    .slice(0, AI_BASE_COUNT)
    .forEach(spawnAiBase);

  // Difficulty curve: a second hostile faction's base appears once the player reaches one era
  // past Space Age, and raider power keeps climbing with every era after that — the threat
  // scales with the player's own progress instead of staying flat all game. SPACE_AGE_ERA_INDEX
  // is declared later in this function, but this is only ever read from callbacks that run well
  // after the whole synchronous setup below has finished (same forward-reference pattern used
  // throughout this file) — never evaluated directly at this point in the setup.
  let reinforcementSpawned = savedData?.reinforcementSpawned ?? false;
  // Recreate the reinforcement base synchronously on load (before applySavedState runs) if this
  // save already had one — otherwise aiBaseByIndex would have no entry for it to restore into.
  if (reinforcementSpawned) {
    const candidate = decorativePlanets.filter((p) => !aiBaseByIndex.get(p.index)?.alive).sort((a, b) => b.pos.length() - a.pos.length())[0];
    if (candidate) spawnAiBase(candidate);
  }
  function maybeSpawnReinforcementBase() {
    if (reinforcementSpawned || currentEraIndex < SPACE_AGE_ERA_INDEX + 1) return;
    reinforcementSpawned = true;
    const candidate = decorativePlanets
      .filter((p) => !p.colonized && !aiBaseByIndex.get(p.index)?.alive)
      .sort((a, b) => b.pos.length() - a.pos.length())[0];
    if (!candidate) return;
    spawnAiBase(candidate);
    notify(`Une seconde faction hostile s'installe sur ${candidate.name} !`);
  }

  function destroyCombatShip(ship: CombatShip) {
    const idx = combatShips.indexOf(ship);
    if (idx === -1) return;
    combatShips.splice(idx, 1);
    selectedCombats.delete(ship);
    const imgIdx = zoomIndependentControls.indexOf(ship.image);
    if (imgIdx !== -1) zoomIndependentControls.splice(imgIdx, 1);
    const ringIdx = zoomIndependentControls.indexOf(ship.ring);
    if (ringIdx !== -1) zoomIndependentControls.splice(ringIdx, 1);
    ship.image.dispose();
    ship.ring.dispose();
  }

  /** Returns how many ships were destroyed. */
  function applyDamageToFleet(ships: CombatShip[], totalDamage: number): number {
    const fleet = ships.slice();
    const after = distributeDamage(fleet.map((ship) => ship.hp), totalDamage);
    let destroyedCount = 0;
    fleet.forEach((ship, i) => {
      ship.hp = after[i];
      if (ship.hp <= 0) {
        destroyCombatShip(ship);
        destroyedCount++;
      }
    });
    return destroyedCount;
  }

  function destroyAiRaider(raider: AiRaider) {
    const idx = aiRaiders.indexOf(raider);
    if (idx === -1) return;
    aiRaiders.splice(idx, 1);
    const imgIdx = zoomIndependentControls.indexOf(raider.image);
    if (imgIdx !== -1) zoomIndependentControls.splice(imgIdx, 1);
    const ringIdx = zoomIndependentControls.indexOf(raider.ring);
    if (ringIdx !== -1) zoomIndependentControls.splice(ringIdx, 1);
    raider.image.dispose();
    raider.ring.dispose();
  }

  function destroyAiBase(base: AiBase) {
    if (!base.alive) return;
    base.alive = false;
    base.ring.isVisible = false;
    base.badge.isVisible = false;
    notify(`Base ennemie de ${decorativePlanets.find((p) => p.index === base.planetIndex)?.name ?? "?"} détruite !`);
    stats.aiBasesDestroyed++;
    if (aiBases.length > 0 && aiBases.every((b) => !b.alive)) triggerVictory();
  }

  function spawnAiRaider(base: AiBase) {
    const mapPosition = base.pos.clone();
    const id = `${base.planetIndex}-${aiRaiders.length}-${Date.now()}`;

    const ring = new Ellipse(`aiRaiderRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#e24a4a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`aiRaider-${id}`, AI_RAIDER_ICON, "#e24a4a", 28);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const hasRadarCoverage = radarShips.length > 0;
    // Colonies are now also fair game — not just Home — though Home stays the more likely target.
    const colonizedTargets = allDevelopTargets.filter((t) => t !== homeTarget && t.graceMs <= 0);
    const targetPlanet =
      colonizedTargets.length > 0 && Math.random() < 0.5
        ? colonizedTargets[Math.floor(Math.random() * colonizedTargets.length)]
        : homeTarget;
    // Raider power climbs with every era past Space Age — the threat escalates as the player
    // advances instead of staying flat for the whole game.
    const eraEscalation = Math.max(0, currentEraIndex - SPACE_AGE_ERA_INDEX) * 3;
    const raider: AiRaider = {
      image,
      ring,
      mapPosition,
      target: targetPlanet.mapPosition.clone(),
      power: AI_RAIDER_POWER + eraEscalation,
      warned: hasRadarCoverage,
      targetPlanet,
    };
    const p = mapToPixels(mapPosition.x, mapPosition.z);
    image.leftInPixels = p.left;
    image.topInPixels = p.top;
    ring.leftInPixels = p.left;
    ring.topInPixels = p.top;
    aiRaiders.push(raider);
    if (hasRadarCoverage) {
      notify(`Radar : un raid part vers ${targetPlanet.getName()} !`);
      playSfx("raidWarning");
    }
  }

  function updateAiRaiderVisualPosition(raider: AiRaider) {
    const p = mapToPixels(raider.mapPosition.x, raider.mapPosition.z);
    raider.image.leftInPixels = p.left;
    raider.image.topInPixels = p.top;
    raider.ring.leftInPixels = p.left;
    raider.ring.topInPixels = p.top;
  }

  /** A colony at zero integrity is sacked, not lost: only Home can end the game. */
  function sackColony(target: DevelopTarget) {
    sackStorage(target.storage);
    const populationLoss = Math.min(target.population, 1 + Math.floor(Math.random() * 2));
    target.population -= populationLoss;
    target.integrity = COLONY_INTEGRITY_MAX;
    target.graceMs = COLONY_GRACE_MS;
    notify(`${target.getName()} a été pillée : 30 % du stock et ${populationLoss} citoyen(s) perdus.`);
    refreshHud();
  }

  /** A raider is consumed on arrival. Defenses are read from whichever planet is raided. */
  function resolveRaid(raider: AiRaider) {
    const target = raider.targetPlanet;
    if (target.graceMs > 0) return; // sacked while this raider was in flight
    const label = target.getName();
    const defenders = combatShips.filter((s) => Vector3.Distance(s.mapPosition, target.mapPosition) <= AI_DEFENSE_RANGE);
    const { effectivePower, repelled, damage } = raidOutcome({
      raiderPower: raider.power,
      minefield: buildingLevel(target.buildings, "minefield"),
      flak: buildingLevel(target.buildings, "flak"),
      shield: buildingLevel(target.buildings, "shield"),
      defenders: defenders.length,
    });

    if (repelled) {
      notify(`Raid repoussé à ${label}.`);
      playSfx("raidRepelled");
      stats.raidsRepelled++;
      return;
    }

    const destroyedCount = applyDamageToFleet(defenders, effectivePower);
    const losses = destroyedCount > 0 ? ` ${destroyedCount} chasseur(s) perdu(s).` : "";
    if (damage <= 0) {
      notify(`Le dôme bouclier a absorbé le raid à ${label}.${losses}`);
      return;
    }
    playSfx("raidDamage");
    stats.raidsTakenDamage++;

    if (target === homeTarget) {
      homeIntegrity = Math.max(0, homeIntegrity - damage);
      notify(`La base est attaquée : intégrité -${damage}.${losses}`);
      refreshHomeIntegrityStat();
      if (homeIntegrity <= 0) triggerDefeat();
      return;
    }

    target.integrity = Math.max(0, target.integrity - damage);
    if (target.integrity <= 0) sackColony(target);
    else notify(`${label} attaquée : intégrité -${damage}.${losses}`);
    if (currentDevelopTarget === target) refreshDevelopPanel();
  }

  window.setInterval(() => {
    // The AI stays dormant until the player can actually build Combat Ships to fight back —
    // otherwise a raid could land before there's any way to defend against it.
    if (gameOver || !isSpaceProgramUnlocked()) return;
    maybeSpawnReinforcementBase();
    for (const target of allDevelopTargets) target.graceMs = Math.max(0, target.graceMs - AI_TICK_MS);
    for (const base of aiBases) {
      if (!base.alive) continue;
      if (base.power < AI_BASE_MAX_POWER) {
        base.power = Math.min(AI_BASE_MAX_POWER, base.power + AI_BASE_POWER_REGEN_PER_TICK);
      }
      base.raidCooldownMs -= AI_TICK_MS;
      if (base.raidCooldownMs <= 0) {
        base.raidCooldownMs = AI_BASE_RAID_COOLDOWN_MS;
        spawnAiRaider(base);
      }

      const attackers = combatShips.filter((s) => Vector3.Distance(s.mapPosition, base.pos) <= AI_CONTACT_RANGE);
      if (attackers.length === 0) continue;
      const attackPower = attackers.length * COMBAT_SHIP_POWER;
      if (attackPower >= base.power) {
        destroyAiBase(base);
      } else {
        const counterDamage = base.power;
        base.power -= attackPower;
        const destroyedCount = applyDamageToFleet(attackers, counterDamage);
        notify(
          destroyedCount > 0
            ? `Assaut repoussé : ${destroyedCount} chasseur(s) perdu(s).`
            : "Assaut repoussé : la flotte est endommagée mais tient."
        );
      }
    }

    // Missile batteries on every owned planet bombard the enemy base closest to Home.
    const missileLevels = allDevelopTargets.reduce((sum, t) => sum + buildingLevel(t.buildings, "missileBattery"), 0);
    if (missileLevels > 0) {
      const target = aiBases
        .filter((b) => b.alive)
        .sort((a, b) => Vector3.Distance(a.pos, townCenterPos) - Vector3.Distance(b.pos, townCenterPos))[0];
      if (target) {
        target.power = Math.max(0, target.power - missileLevels * MISSILE_DAMAGE_PER_LEVEL);
        if (target.power <= 0) destroyAiBase(target);
      }
    }
  }, AI_TICK_MS);

  // ---------------------------------------------------------------------
  // Random events — small, mostly-positive swings that land at Home on an
  // unpredictable cadence, independent of era/AI gating (flavor from turn one).
  // ---------------------------------------------------------------------
  const RANDOM_EVENT_MIN_MS = 60000;
  const RANDOM_EVENT_MAX_MS = 120000;
  const RANDOM_EVENTS: Array<() => void> = [
    () => {
      const amount = 80 + Math.floor(Math.random() * 120);
      depositTo(homeTarget.storage, "minerals", amount, homeTarget.capacity);
      notify(`Filon découvert : la base gagne ${amount} minerais.`);
    },
    () => {
      const amount = 60 + Math.floor(Math.random() * 90);
      depositTo(homeTarget.storage, "energy", amount, homeTarget.capacity);
      notify(`Sursaut solaire : la base gagne ${amount} énergie.`);
    },
    () => {
      const tools = 10 + Math.floor(Math.random() * 20);
      depositTo(homeTarget.storage, "tools", tools, homeTarget.capacity);
      notify(`Une caravane marchande laisse ${tools} outils à la base.`);
    },
    () => {
      const resources: Array<keyof PlanetStorage> = ["minerals", "energy", "tools"];
      const resource = resources[Math.floor(Math.random() * resources.length)];
      const loss = Math.min(homeTarget.storage[resource], 20 + Math.floor(Math.random() * 30));
      homeTarget.storage[resource] -= loss;
      notify(`Pluie de micrométéorites : ${loss} ${RESOURCE_LABELS[resource]} perdus.`);
    },
    () => {
      if (homeTarget.population >= homeTarget.populationCap) {
        const amount = 50;
        depositTo(homeTarget.storage, "minerals", amount, homeTarget.capacity);
        notify(`Des réfugiés, faute de place, laissent des vivres (+${amount} minerais).`);
        return;
      }
      const gained = Math.min(homeTarget.populationCap - homeTarget.population, 1 + Math.floor(Math.random() * 2));
      homeTarget.population += gained;
      notify(`Des réfugiés arrivent à la base : +${gained} citoyen(s).`);
    },
  ];
  function scheduleNextRandomEvent() {
    const delay = RANDOM_EVENT_MIN_MS + Math.random() * (RANDOM_EVENT_MAX_MS - RANDOM_EVENT_MIN_MS);
    window.setTimeout(() => {
      if (!gameOver) {
        RANDOM_EVENTS[Math.floor(Math.random() * RANDOM_EVENTS.length)]();
        refreshHud();
        if (developPanel.isVisible) refreshDevelopPanel();
      }
      scheduleNextRandomEvent();
    }, delay);
  }
  scheduleNextRandomEvent();

  // ---------------------------------------------------------------------
  // GUI: minimap — a fixed-scale overview of the whole system, independent of
  // the main view's zoom/pan, so you never lose track of what's been found.
  // Dots reuse the same bodyControls/revealBody plumbing as the real icons,
  // so they appear in lockstep with fog-of-war discovery, for free.
  // ---------------------------------------------------------------------
  const MINIMAP_SIZE = 170;
  const MINIMAP_MARGIN = 10;
  const minimapScale = (MINIMAP_SIZE / 2 - MINIMAP_MARGIN) / maxBodyRadius;

  const minimapPanel = new Rectangle("minimapPanel");
  minimapPanel.widthInPixels = MINIMAP_SIZE;
  minimapPanel.heightInPixels = MINIMAP_SIZE;
  minimapPanel.cornerRadius = 8;
  minimapPanel.thickness = 1;
  minimapPanel.color = "#3a4a66";
  minimapPanel.background = "rgba(5, 8, 18, 0.72)";
  minimapPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  minimapPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  minimapPanel.leftInPixels = 16;
  minimapPanel.topInPixels = -16;
  ui.addControl(minimapPanel);

  solarSystem.forEach((body, i) => {
    const dot = new Ellipse(`minimapDot-${i}`);
    dot.widthInPixels = body.mineable ? 5 : 4;
    dot.heightInPixels = body.mineable ? 5 : 4;
    dot.thickness = 0;
    dot.background = body.mineable ? "#ffd98a" : "#6a7a94";
    dot.isHitTestVisible = false;
    dot.leftInPixels = body.pos.x * minimapScale;
    dot.topInPixels = body.pos.z * minimapScale;
    minimapPanel.addControl(dot);
    registerBodyControl(i, dot);
  });

  const minimapHomeDot = new Ellipse("minimapHomeDot");
  minimapHomeDot.widthInPixels = 7;
  minimapHomeDot.heightInPixels = 7;
  minimapHomeDot.thickness = 0;
  minimapHomeDot.background = "#4ae2d0";
  minimapHomeDot.isHitTestVisible = false;
  minimapPanel.addControl(minimapHomeDot);

  // Click anywhere on the minimap to recenter the main view there, at the current zoom level.
  minimapPanel.isPointerBlocker = true;
  minimapPanel.onPointerDownObservable.add((evt) => {
    const centerX = 16 + MINIMAP_SIZE / 2;
    const centerY = (canvas.clientHeight || 800) - 16 - MINIMAP_SIZE / 2;
    const mapX = (evt.x - centerX) / minimapScale;
    const mapZ = (evt.y - centerY) / minimapScale;
    mapRoot.leftInPixels = -mapX * BASE_SCALE * mapRoot.scaleX;
    mapRoot.topInPixels = -mapZ * BASE_SCALE * mapRoot.scaleY;
    revealVisibleBodies();
  });

  // ---------------------------------------------------------------------
  // Colonist ships: sent to decorative planets, which can then be colonized
  // by right-clicking them while a ship is occupying that position.
  // ---------------------------------------------------------------------
  const colonistShips: ColonistShip[] = [];
  let selectedColonist: ColonistShip | null = null;
  let colonistCounter = 0;

  function isColonistShipAt(pos: Vector3): boolean {
    return colonistShips.some((ship) => Vector3.Distance(ship.mapPosition, pos) <= COLONIZE_RANGE);
  }

  function orderColonistTo(ship: ColonistShip, destination: Vector3) {
    ship.target = destination.clone();
  }

  function setColonistSelected(ship: ColonistShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }

  function selectColonist(ship: ColonistShip) {
    if (selectedColonist && selectedColonist !== ship) {
      setColonistSelected(selectedColonist, false);
    }
    selectedColonist = ship;
    setColonistSelected(ship, true);
  }

  function updateColonistVisualPosition(ship: ColonistShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }

  function spawnColonistShip(origin: Vector3 = townCenterPos): ColonistShip {
    const id = colonistCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`colonistRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#4a90e2";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`colonist-${id}`, COLONIST_ICON, "#4a90e2", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: ColonistShip = { image, ring, mapPosition, target: null };
    image.onPointerClickObservable.add(() => selectColonist(ship));

    updateColonistVisualPosition(ship);
    colonistShips.push(ship);
    return ship;
  }

  // ---------------------------------------------------------------------
  // Cargo / Combat / Radar ships — all built from a planet's own Shipyard (see
  // the Develop Panel), spawning near wherever they were commissioned rather
  // than always at Home, since any colonized planet can build its own fleet.
  // ---------------------------------------------------------------------
  const cargoShips: CargoShip[] = [];
  const combatShips: CombatShip[] = [];
  const radarShips: RadarShip[] = [];
  let selectedCargo: CargoShip | null = null;
  /** Plain click replaces the selection; shift-click adds/removes — see isShiftDown. */
  const selectedCombats = new Set<CombatShip>();
  const selectedRadars = new Set<RadarShip>();
  let cargoCounter = 0;
  let combatCounter = 0;
  let radarCounter = 0;

  function spawnPointNear(origin: Vector3): Vector3 {
    const angle = Math.random() * Math.PI * 2;
    const r = 2 + Math.random() * 1.3;
    return new Vector3(origin.x + Math.cos(angle) * r, 0, origin.z + Math.sin(angle) * r);
  }

  function setCargoSelected(ship: CargoShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }
  function selectCargo(ship: CargoShip) {
    if (selectedCargo && selectedCargo !== ship) setCargoSelected(selectedCargo, false);
    selectedCargo = ship;
    setCargoSelected(ship, true);
  }
  function updateCargoVisualPosition(ship: CargoShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }
  function spawnCargoShip(origin: Vector3): CargoShip {
    const id = cargoCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`cargoRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#e2b24a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`cargo-${id}`, CARGO_ICON, "#e2b24a", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: CargoShip = { image, ring, mapPosition, target: null, job: null };
    image.onPointerClickObservable.add(() => selectCargo(ship));
    updateCargoVisualPosition(ship);
    cargoShips.push(ship);
    return ship;
  }

  /** Picks the closest idle (jobless, stationary) cargo ship to the pickup point. */
  function findIdleCargoShip(near: Vector3): CargoShip | undefined {
    const idle = cargoShips.filter((s) => s.job === null && s.target === null);
    idle.sort((a, b) => Vector3.Distance(a.mapPosition, near) - Vector3.Distance(b.mapPosition, near));
    return idle[0];
  }

  function beginCargoPickup(ship: CargoShip) {
    const job = ship.job;
    if (!job) return;
    const actual = Math.min(job.amount, job.from.storage[job.resource], job.to.capacity - job.to.storage[job.resource]);
    if (actual <= 0) {
      ship.job = null;
      return;
    }
    job.from.storage[job.resource] -= actual;
    job.carrying = actual;
    job.phase = "toDropoff";
    ship.target = job.to.mapPosition.clone();
    refreshHud();
    if (developPanel.isVisible) refreshDevelopPanel();
  }

  function completeCargoDropoff(ship: CargoShip) {
    const job = ship.job;
    if (!job) return;
    depositTo(job.to.storage, job.resource, job.carrying, job.to.capacity);
    ship.job = null;
    refreshHud();
    if (developPanel.isVisible) refreshDevelopPanel();
  }

  /** Sends the nearest idle cargo ship to haul `resource` from `from` to `to`. */
  function dispatchCargoShip(from: DevelopTarget, to: DevelopTarget, resource: keyof PlanetStorage, amount: number) {
    const ship = findIdleCargoShip(from.mapPosition);
    if (!ship) {
      notify("Aucun cargo libre : construisez-en un au chantier spatial.");
      return;
    }
    ship.job = { from, to, resource, amount, carrying: 0, phase: "toPickup" };
    if (Vector3.Distance(ship.mapPosition, from.mapPosition) <= ARRIVE_EPSILON) {
      beginCargoPickup(ship);
    } else {
      ship.target = from.mapPosition.clone();
    }
  }

  function setCombatSelected(ship: CombatShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }
  function selectCombat(ship: CombatShip) {
    if (isShiftDown) {
      if (selectedCombats.has(ship)) {
        selectedCombats.delete(ship);
        setCombatSelected(ship, false);
      } else {
        selectedCombats.add(ship);
        setCombatSelected(ship, true);
      }
      return;
    }
    selectedCombats.forEach((s) => setCombatSelected(s, false));
    selectedCombats.clear();
    selectedCombats.add(ship);
    setCombatSelected(ship, true);
  }
  function updateCombatVisualPosition(ship: CombatShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }
  /** Orders the whole current combat selection to move together. Shift-click queues the
   * destination as a rally waypoint instead of replacing the ship's current order. */
  function orderCombatTo(destination: Vector3, append = false) {
    selectedCombats.forEach((ship) => {
      if (append && ship.target) {
        ship.queue.push(destination.clone());
      } else {
        ship.target = destination.clone();
        ship.queue = [];
      }
    });
  }
  function spawnCombatShip(origin: Vector3): CombatShip {
    const id = combatCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`combatRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#e24a4a";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`combat-${id}`, COMBAT_ICON, "#e24a4a", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: CombatShip = { image, ring, mapPosition, target: null, hp: COMBAT_SHIP_MAX_HP, queue: [] };
    image.onPointerClickObservable.add(() => selectCombat(ship));
    updateCombatVisualPosition(ship);
    combatShips.push(ship);
    return ship;
  }

  function setRadarSelected(ship: RadarShip, isSelected: boolean) {
    ship.ring.isVisible = isSelected;
    const scale = isSelected ? 1.25 : 1;
    ship.image.scaleX = scale;
    ship.image.scaleY = scale;
  }
  function selectRadar(ship: RadarShip) {
    if (isShiftDown) {
      if (selectedRadars.has(ship)) {
        selectedRadars.delete(ship);
        setRadarSelected(ship, false);
      } else {
        selectedRadars.add(ship);
        setRadarSelected(ship, true);
      }
      return;
    }
    selectedRadars.forEach((s) => setRadarSelected(s, false));
    selectedRadars.clear();
    selectedRadars.add(ship);
    setRadarSelected(ship, true);
  }
  function updateRadarVisualPosition(ship: RadarShip) {
    const p = mapToPixels(ship.mapPosition.x, ship.mapPosition.z);
    ship.image.leftInPixels = p.left;
    ship.image.topInPixels = p.top;
    ship.ring.leftInPixels = p.left;
    ship.ring.topInPixels = p.top;
  }
  /** Orders the whole current radar selection to move together. Shift-click queues the
   * destination as a rally waypoint instead of replacing the ship's current order. */
  function orderRadarTo(destination: Vector3, append = false) {
    selectedRadars.forEach((ship) => {
      if (append && ship.target) {
        ship.queue.push(destination.clone());
      } else {
        ship.target = destination.clone();
        ship.queue = [];
      }
    });
  }
  function spawnRadarShip(origin: Vector3): RadarShip {
    const id = radarCounter++;
    const mapPosition = spawnPointNear(origin);

    const ring = new Ellipse(`radarRing-${id}`);
    ring.widthInPixels = 46;
    ring.heightInPixels = 46;
    ring.thickness = 2;
    ring.color = "#4ae2d0";
    ring.background = "transparent";
    ring.isVisible = false;
    ring.isHitTestVisible = false;
    ring.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    ring.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(ring);
    zoomIndependentControls.push(ring);

    const image = createIconBadge(`radar-${id}`, RADAR_ICON, "#4ae2d0", 30);
    image.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
    image.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
    mapRoot.addControl(image);
    zoomIndependentControls.push(image);
    applyZoomCounterScale(mapRoot.scaleX);

    const ship: RadarShip = { image, ring, mapPosition, target: null, queue: [] };
    image.onPointerClickObservable.add(() => selectRadar(ship));
    updateRadarVisualPosition(ship);
    radarShips.push(ship);
    return ship;
  }

  // ---------------------------------------------------------------------
  // Per-frame ship movement
  // ---------------------------------------------------------------------
  function updateWorld(dt: number) {
    if (!isFinite(dt) || dt <= 0) return;

    for (const ship of colonistShips) {
      if (!ship.target) continue;
      const pos = ship.mapPosition;
      const toTarget = ship.target.subtract(pos);
      toTarget.y = 0;
      const distance = toTarget.length();

      if (distance <= ARRIVE_EPSILON) {
        pos.x = ship.target.x;
        pos.z = ship.target.z;
        ship.target = null;
        updateColonistVisualPosition(ship);
        continue;
      }

      const step = Math.min(COLONIST_SPEED * dt, distance);
      const direction = toTarget.scale(1 / distance);
      pos.addInPlace(direction.scale(step));
      updateColonistVisualPosition(ship);
    }

    for (const ship of cargoShips) {
      if (!ship.target) continue;
      const pos = ship.mapPosition;
      const toTarget = ship.target.subtract(pos);
      toTarget.y = 0;
      const distance = toTarget.length();

      if (distance <= ARRIVE_EPSILON) {
        pos.x = ship.target.x;
        pos.z = ship.target.z;
        ship.target = null;
        updateCargoVisualPosition(ship);
        if (ship.job) {
          if (ship.job.phase === "toPickup") beginCargoPickup(ship);
          else completeCargoDropoff(ship);
        }
        continue;
      }

      const step = Math.min(CARGO_SPEED * dt, distance);
      const direction = toTarget.scale(1 / distance);
      pos.addInPlace(direction.scale(step));
      updateCargoVisualPosition(ship);
    }

    for (const ship of combatShips) {
      if (!ship.target) continue;
      const pos = ship.mapPosition;
      const toTarget = ship.target.subtract(pos);
      toTarget.y = 0;
      const distance = toTarget.length();

      if (distance <= ARRIVE_EPSILON) {
        pos.x = ship.target.x;
        pos.z = ship.target.z;
        ship.target = ship.queue.shift() ?? null;
        updateCombatVisualPosition(ship);
        continue;
      }

      const step = Math.min(COMBAT_SPEED * dt, distance);
      const direction = toTarget.scale(1 / distance);
      pos.addInPlace(direction.scale(step));
      updateCombatVisualPosition(ship);
    }

    for (const ship of radarShips) {
      if (ship.target) {
        const pos = ship.mapPosition;
        const toTarget = ship.target.subtract(pos);
        toTarget.y = 0;
        const distance = toTarget.length();
        if (distance <= ARRIVE_EPSILON) {
          pos.x = ship.target.x;
          pos.z = ship.target.z;
          ship.target = ship.queue.shift() ?? null;
        } else {
          const step = Math.min(RADAR_SPEED * dt, distance);
          const direction = toTarget.scale(1 / distance);
          pos.addInPlace(direction.scale(step));
        }
        updateRadarVisualPosition(ship);
      }
      // Passive area scan, independent of what the camera is currently looking at.
      solarSystem.forEach((body, i) => {
        if (discovered[i]) return;
        if (Vector3.Distance(ship.mapPosition, body.pos) <= RADAR_SCAN_RANGE) revealBody(i);
      });
    }

    if (!gameOver) {
      // .slice() so resolveRaid()/destroyAiRaider() can mutate aiRaiders mid-loop safely.
      for (const raider of aiRaiders.slice()) {
        if (!raider.target) continue;
        const pos = raider.mapPosition;
        const toTarget = raider.target.subtract(pos);
        toTarget.y = 0;
        const distance = toTarget.length();
        if (distance <= AI_CONTACT_RANGE) {
          pos.x = raider.target.x;
          pos.z = raider.target.z;
          raider.target = null;
          resolveRaid(raider);
          destroyAiRaider(raider);
          continue;
        }
        if (!raider.warned && Vector3.Distance(pos, raider.targetPlanet.mapPosition) <= AI_LATE_WARNING_RANGE) {
          raider.warned = true;
          notify(`Un raid approche de ${raider.targetPlanet.getName()} : impact dans ${Math.ceil(distance / AI_RAIDER_SPEED)} s !`);
          playSfx("raidWarning");
        }
        const step = Math.min(AI_RAIDER_SPEED * dt, distance);
        const direction = toTarget.scale(1 / distance);
        pos.addInPlace(direction.scale(step));
        updateAiRaiderVisualPosition(raider);
      }
    }

    colonizeButton.isVisible =
      selectedColonist !== null &&
      decorativePlanets.some(
        (p) =>
          !p.colonized &&
          !aiBaseByIndex.get(p.index)?.alive &&
          Vector3.Distance(selectedColonist!.mapPosition, p.pos) <= COLONIZE_RANGE
      );

    tickProductionQueue(dt * 1000);
  }
  scene.onBeforeRenderObservable.add(() => updateWorld(engine.getDeltaTime() / 1000));

  // ---------------------------------------------------------------------
  // Right-click colonize: hit-tested manually against raw pointer coordinates
  // rather than via GUI control click observables, since button-aware picking
  // on Babylon GUI controls is not reliable across browsers/pointer types.
  // ---------------------------------------------------------------------
  function markPlanetColonized(planet: DecorativePlanet) {
    if (planet.colonized) return;
    planet.colonized = true;
    planet.colonizedRing.isVisible = true;
    // The colonists aboard the transport ship become this planet's first citizens.
    planet.developTarget.population = COLONY_BASE_POPULATION;
    planet.developTarget.populationCap = COLONY_BASE_POPULATION_CAP;
    allDevelopTargets.push(planet.developTarget);
    ownedPlanetsCount++;
    refreshPlanetsStat();
    notify(`${planet.name} colonisée !`);
    playSfx("colonize");
    stats.planetsColonized++;
  }

  function tryColonizeAt(evt: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    const clickX = evt.clientX - rect.left - rect.width / 2;
    const clickY = evt.clientY - rect.top - rect.height / 2;

    for (const planet of decorativePlanets) {
      if (planet.colonized || aiBaseByIndex.get(planet.index)?.alive) continue;
      const screenX = mapRoot.leftInPixels + planet.pos.x * BASE_SCALE * mapRoot.scaleX;
      const screenY = mapRoot.topInPixels + planet.pos.z * BASE_SCALE * mapRoot.scaleY;
      const hitRadius = (planet.sizePx / 2) * mapRoot.scaleX + 6;
      const dx = clickX - screenX;
      const dy = clickY - screenY;
      if (dx * dx + dy * dy > hitRadius * hitRadius) continue;

      if (isColonistShipAt(planet.pos)) {
        markPlanetColonized(planet);
      }
      return;
    }
  }

  /** The reliable, device-agnostic path: colonize whichever planet the selected ship is sitting on. */
  function tryColonizeFromSelectedShip() {
    if (!selectedColonist) return;
    const planet = decorativePlanets.find(
      (p) =>
        !p.colonized &&
        !aiBaseByIndex.get(p.index)?.alive &&
        Vector3.Distance(selectedColonist!.mapPosition, p.pos) <= COLONIZE_RANGE
    );
    if (!planet) return;
    markPlanetColonized(planet);
  }

  // ---------------------------------------------------------------------
  // Map pan (drag) + zoom (wheel) — moves/scales mapRoot; children ride along.
  // ---------------------------------------------------------------------
  let isPointerDown = false;
  let hasDragged = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastX = 0;
  let lastY = 0;

  scene.onPointerObservable.add((pointerInfo) => {
    switch (pointerInfo.type) {
      case PointerEventTypes.POINTERDOWN: {
        const evt = pointerInfo.event as PointerEvent;
        if (evt.button === 2) {
          tryColonizeAt(evt);
          return;
        }
        isPointerDown = true;
        hasDragged = false;
        dragStartX = evt.clientX;
        dragStartY = evt.clientY;
        lastX = evt.clientX;
        lastY = evt.clientY;
        break;
      }
      case PointerEventTypes.POINTERMOVE: {
        if (!isPointerDown) return;
        const evt = pointerInfo.event as PointerEvent;
        if (!hasDragged) {
          const totalDx = evt.clientX - dragStartX;
          const totalDy = evt.clientY - dragStartY;
          if (Math.abs(totalDx) > DRAG_THRESHOLD_PX || Math.abs(totalDy) > DRAG_THRESHOLD_PX) {
            hasDragged = true;
          }
        }
        if (hasDragged) {
          mapRoot.leftInPixels += evt.clientX - lastX;
          mapRoot.topInPixels += evt.clientY - lastY;
          revealVisibleBodies();
        }
        lastX = evt.clientX;
        lastY = evt.clientY;
        break;
      }
      case PointerEventTypes.POINTERUP: {
        isPointerDown = false;
        hasDragged = false;
        break;
      }
    }
  });

  // ---------------------------------------------------------------------
  // GUI: OGame-style top resource bar
  // ---------------------------------------------------------------------
  const hudPanel = new Rectangle("hudPanel");
  // Wide enough for 7 stat groups (130px + 18px spacing each) now that Home Integrity joined them.
  hudPanel.width = "1040px";
  hudPanel.height = "56px";
  hudPanel.cornerRadius = 8;
  hudPanel.thickness = 1;
  hudPanel.color = "#3a4a66";
  hudPanel.background = "rgba(5, 8, 18, 0.72)";
  hudPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  hudPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  hudPanel.leftInPixels = 16;
  hudPanel.topInPixels = 12;
  ui.addControl(hudPanel);

  const hudStack = new StackPanel("hudStack");
  hudStack.isVertical = false;
  hudStack.spacing = 18;
  hudStack.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  hudStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  hudPanel.addControl(hudStack);

  // ---------------------------------------------------------------------
  // GUI: notifications ("toast") — a lightweight event log so a completed
  // build, a colonization, or a newly claimed node don't pass by silently.
  // ---------------------------------------------------------------------
  const NOTIFICATION_DURATION_MS = 3500;
  const notificationStack = new StackPanel("notificationStack");
  notificationStack.isVertical = true;
  notificationStack.spacing = 6;
  notificationStack.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  notificationStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  notificationStack.topInPixels = 78;
  notificationStack.isHitTestVisible = false;
  ui.addControl(notificationStack);
  const notificationTimeouts: number[] = [];
  // Assigned once the side panels exist; events raised before that still reach the journal array.
  let journalView: ReturnType<typeof createJournalPanel> | undefined;
  /** Suppressed while replaying a save on load — those events already happened, nothing "new" to announce. */
  let suppressNotifications = false;

  // Colorblind-safe palette — swaps the afford/can't-afford tile colors (the one color-coded
  // signal that actually gates a gameplay decision) from red/green to blue/orange.
  let colorblindMode = localStorage.getItem("orbitalConquest.accessibility.colorblind") === "1";
  function affordColor(kind: "bg" | "border", state: "inProgress" | "ok" | "no"): string {
    if (state === "inProgress") return kind === "bg" ? "#3a3a3a" : "#666666";
    if (colorblindMode) {
      return state === "ok" ? (kind === "bg" ? "#163a52" : "#2a86c7") : kind === "bg" ? "#4a2f12" : "#c77a2a";
    }
    return state === "ok" ? (kind === "bg" ? "#1a3a24" : "#3a7a4a") : kind === "bg" ? "#3a241a" : "#7a4a2a";
  }

  function notify(message: string) {
    if (suppressNotifications) return;
    journal.push({ at: Date.now(), text: message });
    if (journal.length > JOURNAL_MAX_ENTRIES) journal.shift();
    journalView?.refresh();
    const row = new Rectangle(`notify-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    row.widthInPixels = 400;
    row.heightInPixels = 36;
    row.cornerRadius = 6;
    row.thickness = 1;
    row.color = "#3a4a66";
    row.background = "rgba(10, 14, 28, 0.88)";
    row.isHitTestVisible = false;
    const text = new TextBlock(`${row.name}-text`, message);
    text.color = "#e8edf7";
    text.fontSize = 13;
    text.textWrapping = true;
    row.addControl(text);
    notificationStack.addControl(row);
    const timeoutId = window.setTimeout(() => {
      notificationStack.removeControl(row);
      row.dispose();
    }, NOTIFICATION_DURATION_MS);
    notificationTimeouts.push(timeoutId);
  }

  function createStat(iconUrl: string, color: string): TextBlock {
    const group = new StackPanel(`statGroup-${iconUrl}`);
    group.isVertical = false;
    group.spacing = 6;
    group.width = "130px";
    group.height = "32px";

    group.addControl(createIconBadge(`stat-${iconUrl}`, iconUrl, color, 26));

    const text = new TextBlock(`statText-${iconUrl}`);
    text.color = "white";
    text.fontSize = 14;
    text.width = "100px";
    text.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    group.addControl(text);

    hudStack.addControl(group);
    return text;
  }

  const mineralsText = createStat(MINERALS_ICON, "#8a6a2a");
  const energyText = createStat(ENERGY_ICON, "#8a7a2a");
  const toolsText = createStat(TOOLS_ICON, "#5a6678");
  const alloysText = createStat(ALLOYS_ICON, "#6a4a8a");
  const populationText = createStat(POPULATION_ICON, "#2a6f3a");
  const planetsStatText = createStat(PLANETS_STAT_ICON, "#2a4a7a");
  const homeIntegrityText = createStat(HOME_INTEGRITY_ICON, "#7a2a2a");

  function refreshPlanetsStat() {
    planetsStatText.text = `${ownedPlanetsCount}/${solarSystem.length}`;
  }
  refreshPlanetsStat();

  function refreshHomeIntegrityStat() {
    homeIntegrityText.text = `${Math.round(homeIntegrity)}/${HOME_INTEGRITY_MAX}`;
  }
  refreshHomeIntegrityStat();

  // ---------------------------------------------------------------------
  // GUI: victory/defeat overlay
  // ---------------------------------------------------------------------
  function restartGame() {
    window.localStorage.removeItem(SAVE_KEY);
    window.location.reload();
  }
  function showGameOverOverlay(won: boolean) {
    showEndOfGame(ui, {
      title: won ? "VICTOIRE" : "DÉFAITE",
      text: won ? "Toutes les bases ennemies sont détruites." : "L'intégrité de la base est tombée à zéro.",
      color: won ? "#4ae2a0" : "#e24a4a",
      buttonLabel: "Nouvelle partie",
      onClick: restartGame,
    });
  }

  function triggerVictory() {
    if (gameOver) return;
    gameOver = "victory";
    playSfx("victory");
    showGameOverOverlay(true);
  }

  function triggerDefeat() {
    if (gameOver) return;
    gameOver = "defeat";
    playSfx("defeat");
    showGameOverOverlay(false);
  }

  function refreshHud() {
    // This bar always shows the HOME planet's storage specifically — colonized planets keep
    // their own separate stock, visible only in their own development panel.
    const s = homeTarget.storage;
    mineralsText.text = `${Math.floor(s.minerals)}/${homeTarget.capacity}`;
    energyText.text = `${Math.floor(s.energy)}/${homeTarget.capacity}`;
    toolsText.text = `${Math.floor(s.tools)}/${homeTarget.capacity}`;
    alloysText.text = alloysDiscovered ? `${Math.floor(s.alloys)}/${homeTarget.capacity}` : "—";
    populationText.text = `${Math.floor(homeTarget.population)}/${homeTarget.populationCap}`;
  }
  refreshHud();

  // ---------------------------------------------------------------------
  // Production queue: ships and building upgrades all take
  // real time to complete; only the front item actively counts down.
  // ---------------------------------------------------------------------
  const productionQueue: ProductionItem[] = [];
  let nextProductionId = 0;

  const productionPanel = new Rectangle("productionPanel");
  productionPanel.width = "260px";
  productionPanel.height = "140px";
  productionPanel.cornerRadius = 8;
  productionPanel.thickness = 1;
  productionPanel.color = "#3a4a66";
  productionPanel.background = "rgba(5, 8, 18, 0.72)";
  // Bottom-left, beside the minimap, so it never covers the button column.
  productionPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  productionPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  productionPanel.leftInPixels = 196;
  productionPanel.topInPixels = -16;
  productionPanel.isVisible = false;
  ui.addControl(productionPanel);

  const productionOuterStack = new StackPanel("productionOuterStack");
  productionOuterStack.isVertical = true;
  productionOuterStack.spacing = 6;
  productionOuterStack.paddingTop = "10px";
  productionPanel.addControl(productionOuterStack);

  const productionTitle = new TextBlock("productionTitle", "File de construction");
  productionTitle.color = "#9fd0ff";
  productionTitle.fontSize = 14;
  productionTitle.height = "20px";
  productionOuterStack.addControl(productionTitle);

  const queueStack = new StackPanel("queueStack");
  queueStack.isVertical = true;
  queueStack.spacing = 4;
  productionOuterStack.addControl(queueStack);

  const queueRows: TextBlock[] = [];

  function updateProductionQueueTimes() {
    let cumulative = 0;
    productionQueue.forEach((item, idx) => {
      cumulative += idx === 0 ? Math.max(0, item.remainingMs) : item.totalMs;
      const row = queueRows[idx];
      if (row) row.text = `${item.label} — ${formatMs(cumulative)}`;
    });
  }

  function refreshProductionQueueUI() {
    queueStack.clearControls();
    queueRows.length = 0;
    productionQueue.forEach((item) => {
      const row = new TextBlock(`queueRow-${item.id}`);
      row.color = "#e8eef7";
      row.fontSize = 13;
      row.height = "20px";
      row.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      queueStack.addControl(row);
      queueRows.push(row);
    });
    productionPanel.isVisible = productionQueue.length > 0;
    updateProductionQueueTimes();
  }

  function queueProduction(order: ProductionOrder, label: string, totalMs: number, remainingMs = totalMs) {
    productionQueue.push({ id: nextProductionId++, order, label, totalMs, remainingMs });
    refreshProductionQueueUI();
  }

  const orderKey = (order: ProductionOrder) =>
    order.type === "era" ? "era-advance" : order.type === "building" ? `${order.targetKey}:${order.buildingId}` : `${order.targetKey}:ship-${order.kind}`;
  const isQueued = (key: string) => productionQueue.some((item) => orderKey(item.order) === key);

  function completeOrder(order: ProductionOrder) {
    if (order.type === "era") {
      const era = ERAS[currentEraIndex];
      if (!era) return;
      currentEraIndex++;
      if (era.discoversAlloys) alloysDiscovered = true;
      if (currentDevelopTarget === homeTarget) rebuildDevelopRows();
      notify(`Nouvelle ère : ${era.name}.`);
      playSfx("era");
      stats.erasCompleted++;
      if (currentEraIndex >= ERAS.length) showVictoryOverlay();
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
      notify(`${target.getName()} : ${buildingDisplayName(b)} passe au niveau ${b.level}.`);
      playSfx("build");
      stats.buildingsUpgraded++;
      return;
    }
    const origin = target.mapPosition;
    if (order.kind === "transport") spawnColonistShip(origin);
    else if (order.kind === "cargo") spawnCargoShip(origin);
    else if (order.kind === "combat") spawnCombatShip(origin);
    else spawnRadarShip(origin);
    if (currentDevelopTarget === target) refreshDevelopPanel();
    notify(`${SHIP_DEFS.find((def) => def.kind === order.kind)?.label} construit à ${target.getName()}.`);
    playSfx("build");
    stats.shipsBuilt++;
  }

  function tickProductionQueue(dtMs: number) {
    if (productionQueue.length === 0) return;
    productionQueue[0].remainingMs -= dtMs;
    if (productionQueue[0].remainingMs <= 0) {
      const done = productionQueue.shift();
      if (done) completeOrder(done.order);
      refreshProductionQueueUI();
    } else {
      updateProductionQueueTimes();
    }
  }

  // ---------------------------------------------------------------------
  // Guided objectives, incursions and ground assaults
  // ---------------------------------------------------------------------
  const incursion: IncursionState = savedData?.incursion ?? createIncursionState();
  let objectiveIndex = savedData?.objectiveIndex ?? 0;
  let pendingMission: { context: MissionContext; baseIndex?: number } | null = null;

  const cornerStack = new StackPanel("cornerStack");
  cornerStack.widthInPixels = 250;
  cornerStack.spacing = 6;
  cornerStack.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  cornerStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  cornerStack.leftInPixels = -16;
  cornerStack.topInPixels = -16;
  ui.addControl(cornerStack);

  const incursionButton = createButton("incursionButton", "", { width: 250, height: 36, background: "#8a2a2a" }, () => {
    if (incursion.remainingMs <= 0) return;
    startMission({ planetName: "Base", specialization: "balanced", eraIndex: currentEraIndex, kind: "incursion" });
  });
  cornerStack.addControl(incursionButton);

  const assaultButton = createButton("assaultButton", "", { width: 250, height: 36, background: "#6a2a5a" }, () => {
    const base = assaultTarget();
    if (!base || missionCooldownRemaining(missionReadyAt, Date.now()) > 0) return;
    const planet = decorativePlanets.find((p) => p.index === base.planetIndex);
    missionReadyAt = Date.now() + MISSION_COOLDOWN_MS;
    startMission(
      {
        planetName: planet?.name ?? "Base ennemie",
        specialization: planet?.developTarget.specialization ?? "balanced",
        eraIndex: currentEraIndex,
        kind: "assault",
      },
      base.planetIndex
    );
  });
  cornerStack.addControl(assaultButton);

  const objectiveCard = new Rectangle("objectiveCard");
  objectiveCard.widthInPixels = 250;
  objectiveCard.heightInPixels = 62;
  objectiveCard.cornerRadius = 8;
  objectiveCard.thickness = 1;
  objectiveCard.color = "#3a4a66";
  objectiveCard.background = "rgba(5, 8, 18, 0.72)";
  cornerStack.addControl(objectiveCard);
  const objectiveText = new TextBlock("objectiveText", "");
  objectiveText.color = "#ffd98a";
  objectiveText.fontSize = 12;
  objectiveText.textWrapping = true;
  objectiveCard.addControl(objectiveText);

  function startMission(context: MissionContext, baseIndex?: number) {
    pendingMission = { context, baseIndex };
    saveGame();
    onLaunchMission(context);
  }

  function assaultTarget(): AiBase | undefined {
    if (gameOver || !isSpaceProgramUnlocked()) return undefined;
    return aiBases
      .filter((b) => b.alive)
      .sort((a, b) => Vector3.Distance(a.pos, townCenterPos) - Vector3.Distance(b.pos, townCenterPos))[0];
  }

  function refreshCorner() {
    incursionButton.isVisible = incursion.remainingMs > 0;
    if (incursionButton.textBlock) {
      incursionButton.textBlock.text = `Incursion ! Repousser (${formatMs(incursion.remainingMs)})`;
    }
    const base = assaultTarget();
    assaultButton.isVisible = Boolean(base);
    const cooldown = missionCooldownRemaining(missionReadyAt, Date.now());
    assaultButton.background = cooldown > 0 ? "#3a3a3a" : "#6a2a5a";
    if (assaultButton.textBlock) {
      assaultButton.textBlock.text =
        cooldown > 0
          ? `Assaut au sol dans ${formatMs(cooldown)}`
          : `Assaut au sol (${base?.assaults ?? 0}/${ASSAULTS_TO_DESTROY_BASE})`;
    }
    const objective = OBJECTIVES[objectiveIndex];
    objectiveCard.isVisible = Boolean(objective);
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
    for (const resource of ["minerals", "energy", "alloys", "tools"] as const) {
      depositTo(homeTarget.storage, resource, reward[resource] ?? 0, homeTarget.capacity);
    }
    refreshHud();
  }

  function loseIncursion() {
    sackStorage(homeTarget.storage);
    notify("L'incursion a pillé la base : 30 % du stock perdu.");
    playSfx("raidDamage");
    refreshHud();
  }

  function tickWorldEvents(dtMs: number) {
    // The timer holds while the player is down there fighting it.
    if (pendingMission?.context.kind !== "incursion") {
      const event = tickIncursion(incursion, dtMs, !gameOver && !isSpaceProgramUnlocked());
      if (event === "started") {
        notify("Incursion ennemie près de la base ! Repoussez-la avant le pillage.");
        playSfx("raidWarning");
      } else if (event === "expired") {
        loseIncursion();
      }
    }
    checkObjectives();
    refreshCorner();
  }

  function finishMission(result: MissionResult) {
    const mission = pendingMission;
    pendingMission = null;
    if (!mission) return;
    const kind = mission.context.kind ?? "expedition";
    depositReward(result.reward);
    if (result.success) stats.missionsWon++;
    if (kind !== "incursion") missionReadyAt = Date.now() + MISSION_COOLDOWN_MS;

    if (kind === "incursion") {
      endIncursion(incursion);
      if (result.success) notify("Incursion repoussée.");
      else loseIncursion();
    } else if (kind === "assault" && result.success) {
      const base = aiBases.find((b) => b.planetIndex === mission.baseIndex && b.alive);
      if (base) {
        base.assaults++;
        if (base.assaults >= ASSAULTS_TO_DESTROY_BASE) destroyAiBase(base);
        else notify(`Base de ${mission.context.planetName} ébranlée : un autre assaut la détruira.`);
      }
    } else {
      notify(result.success ? `Mission réussie à ${mission.context.planetName}.` : `Mission échouée à ${mission.context.planetName}.`);
    }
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
  let currentEraIndex = savedData?.currentEraIndex ?? 0;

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
    queueProduction({ type: "era" }, `Recherche : ${nextEra.name}`, nextEra.durationMs);
    if (currentDevelopTarget === homeTarget) rebuildDevelopRows();
  }

  function buildingName(id: string): string {
    const found = homeTarget.buildings.find((b) => b.id === id);
    return found ? found.name : id;
  }

  function upgradeBuilding(target: DevelopTarget, b: PlanetBuilding) {
    const buildingKey = `${target.key}:${b.id}`;
    if (isQueued(buildingKey)) return; // one upgrade in flight at a time
    if (!spendFrom(target.storage, { minerals: buildingCost(b), tools: buildingToolsCost(b) })) return;
    refreshHud();
    const durationMs = BUILDING_BASE_DURATION_MS + b.level * BUILDING_DURATION_PER_LEVEL_MS;
    queueProduction(
      { type: "building", targetKey: target.key, buildingId: b.id },
      `${target.getName()} : ${buildingDisplayName(b)} niv. ${b.level + 1}`,
      durationMs
    );
    if (currentDevelopTarget === target) refreshDevelopPanel();
  }

  window.setInterval(() => {
    for (const target of allDevelopTargets) {
      if (target.population < target.populationCap) {
        const growthMult = target.specialization === "agricultural" ? 1.5 : 1;
        target.growthProgress += POPULATION_GROWTH_PER_TICK * (1 + buildingLevel(target.buildings, "farm") * 0.4) * growthMult;
        const gained = Math.floor(target.growthProgress);
        if (gained > 0) {
          target.population = Math.min(target.populationCap, target.population + gained);
          target.growthProgress -= gained;
        }
      }
      const output = computeProduction(target.buildings, target.specialization, alloysDiscovered);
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
      if (ship.hp < COMBAT_SHIP_MAX_HP) ship.hp = Math.min(COMBAT_SHIP_MAX_HP, ship.hp + COMBAT_SHIP_HP_REGEN_PER_TICK);
    }
    refreshHud();
    if (developPanel.isVisible) refreshDevelopPanel();
  }, PASSIVE_TICK_MS);

  const developPanel = new Rectangle("developPanel");
  developPanel.width = "420px";
  // Grown from 760px to make room for the Launch Mission button added below the Shipyard.
  developPanel.height = "820px";
  developPanel.cornerRadius = 10;
  developPanel.thickness = 1;
  developPanel.color = "#3a4a66";
  developPanel.background = "#0a0e18";
  developPanel.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
  developPanel.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
  developPanel.isVisible = false;
  ui.addControl(developPanel);

  const developStack = new StackPanel("developStack");
  developStack.isVertical = true;
  developStack.spacing = 10;
  developPanel.addControl(developStack);

  const developHeaderRow = new StackPanel("developHeaderRow");
  developHeaderRow.isVertical = false;
  developHeaderRow.width = "380px";
  developHeaderRow.height = "48px";
  developHeaderRow.spacing = 10;
  developStack.addControl(developHeaderRow);

  const developPortrait = new Image("developPortrait", PLANET_ICON);
  developPortrait.widthInPixels = 44;
  developPortrait.heightInPixels = 44;
  developHeaderRow.addControl(developPortrait);

  const developTitle = new TextBlock("developTitle", homeTarget.getName());
  developTitle.color = "white";
  developTitle.fontSize = 18;
  developTitle.width = "320px";
  developTitle.textWrapping = true;
  developTitle.resizeToFit = true;
  developTitle.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developHeaderRow.addControl(developTitle);

  const storageText = new TextBlock("storageText", "");
  storageText.color = "#9fd0ff";
  storageText.fontSize = 11;
  storageText.height = "16px";
  storageText.textWrapping = true;
  storageText.resizeToFit = true;
  storageText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(storageText);

  const rateText = new TextBlock("rateText", "");
  rateText.color = "#8fe08f";
  rateText.fontSize = 10;
  rateText.height = "14px";
  rateText.textWrapping = true;
  rateText.resizeToFit = true;
  rateText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(rateText);

  // Transfer row — only shown for colonized planets. Resources no longer teleport instantly:
  // this dispatches the nearest idle Cargo Ship to physically fly the run.
  const transferRow = new StackPanel("transferRow");
  transferRow.isVertical = false;
  transferRow.width = "380px";
  transferRow.height = "32px";
  transferRow.spacing = 6;
  developStack.addControl(transferRow);

  const TRANSFER_RESOURCES: Array<keyof PlanetStorage> = ["minerals", "energy", "tools", "alloys"];
  let transferResourceIndex = 0;

  const transferCycleButton = Button.CreateSimpleButton("transferCycleButton", "Minerais");
  transferCycleButton.width = "100px";
  transferCycleButton.height = "28px";
  transferCycleButton.fontSize = 11;
  transferCycleButton.color = "white";
  transferCycleButton.background = "#3a4a66";
  transferCycleButton.cornerRadius = 4;
  transferCycleButton.onPointerUpObservable.add(() => {
    transferResourceIndex = (transferResourceIndex + 1) % TRANSFER_RESOURCES.length;
    refreshTransferRow();
  });
  transferRow.addControl(transferCycleButton);

  const transferInButton = Button.CreateSimpleButton("transferInButton", "⇦ Faire venir");
  transferInButton.width = "130px";
  transferInButton.height = "28px";
  transferInButton.fontSize = 11;
  transferInButton.color = "white";
  transferInButton.background = "#2a6f3a";
  transferInButton.cornerRadius = 4;
  transferInButton.onPointerUpObservable.add(() => {
    const resource = TRANSFER_RESOURCES[transferResourceIndex];
    if (currentDevelopTarget === homeTarget) return;
    dispatchCargoShip(homeTarget, currentDevelopTarget, resource, CARGO_TRIP_AMOUNT);
  });
  transferRow.addControl(transferInButton);

  const transferOutButton = Button.CreateSimpleButton("transferOutButton", "Envoyer ⇨");
  transferOutButton.width = "130px";
  transferOutButton.height = "28px";
  transferOutButton.fontSize = 11;
  transferOutButton.color = "white";
  transferOutButton.background = "#7a4a2a";
  transferOutButton.cornerRadius = 4;
  transferOutButton.onPointerUpObservable.add(() => {
    const resource = TRANSFER_RESOURCES[transferResourceIndex];
    if (currentDevelopTarget === homeTarget) return;
    dispatchCargoShip(currentDevelopTarget, homeTarget, resource, CARGO_TRIP_AMOUNT);
  });
  transferRow.addControl(transferOutButton);

  function refreshTransferRow() {
    const resource = TRANSFER_RESOURCES[transferResourceIndex];
    if (transferCycleButton.textBlock) {
      transferCycleButton.textBlock.text = RESOURCE_LABELS[resource].charAt(0).toUpperCase() + RESOURCE_LABELS[resource].slice(1);
    }
  }

  // Rename row — only shown for colonized planets, not the home Town Center.
  const renameRow = new StackPanel("renameRow");
  renameRow.isVertical = false;
  renameRow.width = "380px";
  renameRow.height = "36px";
  renameRow.spacing = 8;
  developStack.addControl(renameRow);

  const renameInput = new InputText("renameInput");
  renameInput.width = "190px";
  renameInput.height = "32px";
  renameInput.color = "white";
  renameInput.background = "#1a2436";
  renameInput.fontSize = 13;
  renameRow.addControl(renameInput);

  const renameButton = Button.CreateSimpleButton("renameButton", "Renommer");
  renameButton.width = "90px";
  renameButton.height = "32px";
  renameButton.fontSize = 12;
  renameButton.color = "white";
  renameButton.background = "#2a4a7a";
  renameButton.cornerRadius = 5;
  renameButton.onPointerUpObservable.add(() => {
    const newName = renameInput.text.trim();
    if (newName && currentDevelopTarget.rename) {
      currentDevelopTarget.rename(newName);
      developTitle.text = currentDevelopTarget.getName();
    }
  });
  renameRow.addControl(renameButton);

  // Specialization — shown only for colonized planets, not Home, which stays "balanced".
  const specializationText = new TextBlock("specializationText", "");
  specializationText.color = "#9fd0ff";
  specializationText.fontSize = 12;
  specializationText.height = "18px";
  specializationText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(specializationText);

  // Colony Integrity — only colonies take raid damage this way (Home has its own HUD stat).
  const colonyIntegrityText = new TextBlock("colonyIntegrityText", "");
  colonyIntegrityText.color = "#e2a04a";
  colonyIntegrityText.fontSize = 12;
  colonyIntegrityText.height = "18px";
  colonyIntegrityText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(colonyIntegrityText);

  const defenseText = new TextBlock("defenseText", "");
  defenseText.color = "#9fe0c0";
  defenseText.fontSize = 11;
  defenseText.height = "16px";
  defenseText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  developStack.addControl(defenseText);

  // Era section lives outside the scroll area entirely — it's short, home-only, and multi-line
  // cost text would otherwise get clipped by the ScrollViewer's fixed viewport.
  const eraSectionStack = new StackPanel("eraSectionStack");
  eraSectionStack.isVertical = true;
  eraSectionStack.width = "380px";
  eraSectionStack.spacing = 4;
  developStack.addControl(eraSectionStack);

  // Shipyard also lives outside the scroll area — it's the most-used action on any colonized
  // planet, and burying it below several rows of building tiles made it easy to miss entirely.
  const shipyardSectionStack = new StackPanel("shipyardSectionStack");
  shipyardSectionStack.isVertical = true;
  shipyardSectionStack.width = "380px";
  shipyardSectionStack.spacing = 4;
  developStack.addControl(shipyardSectionStack);

  const developRowsScroll = new ScrollViewer("developRowsScroll");
  developRowsScroll.width = "380px";
  developRowsScroll.height = "220px";
  developRowsScroll.thickness = 1;
  developRowsScroll.color = "#2a3a52";
  developRowsScroll.barSize = 10;
  developRowsScroll.barColor = "#4a5a76";
  developRowsScroll.barBackground = "#141c2c";
  developRowsScroll.thumbLength = 0.4;
  developStack.addControl(developRowsScroll);

  const developRowsStack = new StackPanel("developRowsStack");
  developRowsStack.isVertical = true;
  developRowsStack.spacing = 10;
  developRowsStack.width = "370px";
  developRowsScroll.addControl(developRowsStack);

  // Hands off to the on-foot phase; the reward is applied to the save when the mission ends.
  const launchMissionButton = createButton(
    "launchMissionButton",
    "Lancer une mission",
    { width: 360, height: 36, background: "#4a2a7a" },
    () => {
      if (missionCooldownRemaining(missionReadyAt, Date.now()) > 0) return;
      // Set before saving, so reloading mid-mission doesn't skip the cooldown.
      missionReadyAt = Date.now() + MISSION_COOLDOWN_MS;
      startMission({
        planetName: currentDevelopTarget.getName(),
        specialization: currentDevelopTarget.specialization,
        eraIndex: currentEraIndex,
      });
    }
  );
  developStack.addControl(launchMissionButton);

  function refreshMissionButton() {
    const remaining = missionCooldownRemaining(missionReadyAt, Date.now());
    launchMissionButton.background = remaining > 0 ? "#3a3a3a" : "#4a2a7a";
    if (launchMissionButton.textBlock) {
      launchMissionButton.textBlock.text = remaining > 0 ? `Prochaine mission dans ${formatMs(remaining)}` : "Lancer une mission";
    }
  }
  let lastEventTick = Date.now();
  window.setInterval(() => {
    const now = Date.now();
    tickWorldEvents(now - lastEventTick);
    lastEventTick = now;
    if (developPanel.isVisible) refreshMissionButton();
  }, 1000);

  const closeButton = Button.CreateSimpleButton("developCloseButton", "Fermer");
  closeButton.width = "100px";
  closeButton.height = "32px";
  closeButton.fontSize = 13;
  closeButton.color = "white";
  closeButton.background = "#7a2a2a";
  closeButton.cornerRadius = 5;
  closeButton.onPointerUpObservable.add(() => {
    developPanel.isVisible = false;
  });
  developStack.addControl(closeButton);

  let buildingRows: Array<{
    b: PlanetBuilding;
    tile: Rectangle;
    nameText: TextBlock;
    levelText: TextBlock;
    costText: TextBlock;
  }> = [];
  let shipyardRows: Array<{ def: ShipDef; tile: Rectangle; costText: TextBlock }> = [];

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
    queueProduction({ type: "ship", targetKey: target.key, kind: def.kind }, `${target.getName()} : ${def.label}`, def.buildMs);
  }

  function refreshDevelopPanel() {
    const s = currentDevelopTarget.storage;
    storageText.text =
      `Stock (max ${currentDevelopTarget.capacity}) : ` +
      `min. ${Math.floor(s.minerals)} · énergie ${Math.floor(s.energy)} · outils ${Math.floor(s.tools)}` +
      (alloysDiscovered ? ` · alliages ${Math.floor(s.alloys)}` : "") +
      ` · citoyens ${Math.floor(currentDevelopTarget.population)}/${currentDevelopTarget.populationCap}`;
    if (currentDevelopTarget !== homeTarget) {
      const grace = currentDevelopTarget.graceMs > 0 ? ` (répit ${formatMs(currentDevelopTarget.graceMs)})` : "";
      colonyIntegrityText.text = `Intégrité : ${Math.round(currentDevelopTarget.integrity)}/${COLONY_INTEGRITY_MAX}${grace}`;
    }
    const defended = currentDevelopTarget.buildings;
    defenseText.text =
      `Défenses : tir ${buildingLevel(defended, "flak") * FLAK_POWER_PER_LEVEL}` +
      ` · bouclier ${buildingLevel(defended, "shield") * SHIELD_ABSORB_PER_LEVEL}` +
      ` · mines -${buildingLevel(defended, "minefield") * MINEFIELD_REDUCTION_PER_LEVEL}` +
      ` · missiles ${buildingLevel(defended, "missileBattery") * MISSILE_DAMAGE_PER_LEVEL}`;
    refreshMissionButton();

    const rates = computeProduction(currentDevelopTarget.buildings, currentDevelopTarget.specialization, alloysDiscovered);
    const tickSeconds = PASSIVE_TICK_MS / 1000;
    rateText.text =
      `Toutes les ${tickSeconds} s : +${rates.minerals} min. · +${rates.energy} énergie · +${rates.tools} outils` +
      (alloysDiscovered ? ` · +${rates.alloys} alliages` : "");

    buildingRows.forEach(({ b, tile, nameText, levelText, costText }) => {
      nameText.text = buildingDisplayName(b);
      levelText.text = `Niv. ${b.level}`;
      const buildingKey = `${currentDevelopTarget.key}:${b.id}`;
      const inProgress = isQueued(buildingKey);
      const cost = buildingCost(b);
      const toolsCost = buildingToolsCost(b);
      const canAfford = canAffordFrom(s, { minerals: cost, tools: toolsCost });
      costText.text = toolsCost > 0 ? `${cost}·${toolsCost} o.` : `${cost}`;
      const buildingState = inProgress ? "inProgress" : canAfford ? "ok" : "no";
      tile.background = affordColor("bg", buildingState);
      tile.color = affordColor("border", buildingState);
    });

    shipyardRows.forEach(({ def, tile, costText }) => {
      if (!isShipUnlocked(def.kind)) {
        costText.text = `Débloqué à : ${shipUnlockEraName(def.kind)}`;
        tile.background = "#1c1f28";
        tile.color = "#444c5c";
        return;
      }
      const shipKey = `${currentDevelopTarget.key}:ship-${def.kind}`;
      const inProgress = isQueued(shipKey);
      const hasCrew = currentDevelopTarget.population >= CREW_PER_SHIP;
      const canAfford = hasCrew && canAffordFrom(s, def.cost);
      costText.text = `${formatCost(def.cost).join(" · ")} · ${CREW_PER_SHIP} équipage`;
      const shipTileState = inProgress ? "inProgress" : canAfford ? "ok" : "no";
      tile.background = affordColor("bg", shipTileState);
      tile.color = affordColor("border", shipTileState);
    });

    if (currentDevelopTarget !== homeTarget) refreshTransferRow();
  }

  function rebuildDevelopRows() {
    developTitle.text = currentDevelopTarget.getName();
    developPortrait.source =
      currentDevelopTarget === homeTarget
        ? PLANET_ICON
        : PLANET_VARIANT_ICONS[Math.abs(currentDevelopTarget.key.length * 7) % PLANET_VARIANT_ICONS.length];
    renameRow.isVisible = Boolean(currentDevelopTarget.rename);
    specializationText.isVisible = currentDevelopTarget !== homeTarget;
    if (specializationText.isVisible) {
      const info = SPECIALIZATION_INFO[currentDevelopTarget.specialization];
      specializationText.text = `${info.label} : ${info.bonus}`;
    }
    colonyIntegrityText.isVisible = currentDevelopTarget !== homeTarget;
    renameInput.text = "";
    transferRow.isVisible = currentDevelopTarget !== homeTarget;
    if (transferRow.isVisible) refreshTransferRow();

    developRowsStack.clearControls();
    buildingRows = [];
    shipyardRows = [];

    eraSectionStack.clearControls();
    eraSectionStack.isVisible = currentDevelopTarget === homeTarget;
    if (currentDevelopTarget === homeTarget) {
      const eraRow = new StackPanel("eraRow");
      eraRow.isVertical = true;
      eraRow.width = "380px";
      eraRow.spacing = 4;

      const eraNameText = new TextBlock("eraNameText", `Ère : ${ERA_NAMES[currentEraIndex]}`);
      eraNameText.color = "#9fd0ff";
      eraNameText.fontSize = 14;
      eraNameText.height = "20px";
      eraNameText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      eraRow.addControl(eraNameText);

      const nextEra = ERAS[currentEraIndex];
      if (nextEra) {
        const costParts = eraRequirements(nextEra);

        const eraAdvanceRow = new StackPanel("eraAdvanceRow");
        eraAdvanceRow.isVertical = false;
        eraAdvanceRow.width = "380px";
        eraAdvanceRow.height = "36px";
        eraAdvanceRow.spacing = 8;

        const eraButton = Button.CreateSimpleButton("eraAdvanceButton", "Rechercher");
        eraButton.width = "130px";
        eraButton.height = "32px";
        eraButton.fontSize = 12;
        eraButton.color = "white";
        eraButton.cornerRadius = 5;
        const eraInProgress = isQueued("era-advance");
        const eraPlanetsBlocked = Boolean(nextEra.requiredOwnedPlanets && ownedPlanetsCount < nextEra.requiredOwnedPlanets);
        const eraBuildingsBlocked = (nextEra.requiredBuildings ?? []).some((req) => {
          const b = homeTarget.buildings.find((bb) => bb.id === req.id);
          return !b || b.level < req.level;
        });
        eraButton.background = eraInProgress
          ? "#555555"
          : eraPlanetsBlocked || eraBuildingsBlocked
          ? "#5a3a2a"
          : "#2a4a7a";
        eraButton.onPointerUpObservable.add(() => tryAdvanceEra());
        eraAdvanceRow.addControl(eraButton);
        eraRow.addControl(eraAdvanceRow);

        const eraCostText = new TextBlock("eraCostText", eraInProgress ? `Recherche en cours : ${nextEra.name}` : `${nextEra.name} : ${costParts.join(", ")}`);
        eraCostText.color = "#cfd8e6";
        eraCostText.fontSize = 11;
        eraCostText.width = "380px";
        eraCostText.textWrapping = true;
        eraCostText.resizeToFit = true;
        eraCostText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        eraRow.addControl(eraCostText);
      } else {
        const doneText = new TextBlock("eraDoneText", "Empire intergalactique atteint : votre histoire est complète.");
        doneText.color = "#8fe08f";
        doneText.fontSize = 12;
        doneText.height = "18px";
        doneText.textWrapping = true;
        doneText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        eraRow.addControl(doneText);
      }

      eraSectionStack.addControl(eraRow);
    }

    const TILE_COLUMNS = 3;
    const TILE_SIZE = 116;
    const TILE_SPACING = 10;
    let tileRow: StackPanel | null = null;

    currentDevelopTarget.buildings.forEach((b, idx) => {
      if (idx % TILE_COLUMNS === 0) {
        tileRow = new StackPanel(`tileRow-${currentDevelopTarget.key}-${idx}`);
        tileRow.isVertical = false;
        tileRow.spacing = TILE_SPACING;
        tileRow.height = `${TILE_SIZE}px`;
        developRowsStack.addControl(tileRow);
      }

      const tileKey = `${currentDevelopTarget.key}-${b.id}`;
      const tile = new Rectangle(`tile-${tileKey}`);
      tile.width = `${TILE_SIZE}px`;
      tile.height = `${TILE_SIZE}px`;
      tile.cornerRadius = 8;
      tile.thickness = 1;
      tile.color = "#2a3a52";

      const tileStack = new StackPanel(`tileStack-${tileKey}`);
      tileStack.isVertical = true;
      tileStack.spacing = 3;
      tile.addControl(tileStack);

      const buildingIcon = new Image(`tileIcon-${tileKey}`, b.icon);
      buildingIcon.widthInPixels = 44;
      buildingIcon.heightInPixels = 44;
      buildingIcon.stretch = Image.STRETCH_UNIFORM;
      tileStack.addControl(buildingIcon);

      const nameText = new TextBlock(`tileName-${tileKey}`, buildingDisplayName(b));
      nameText.color = "white";
      nameText.fontSize = 11;
      nameText.height = "28px";
      nameText.width = `${TILE_SIZE - 10}px`;
      nameText.textWrapping = true;
      nameText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
      tileStack.addControl(nameText);

      const levelText = new TextBlock(`tileLevel-${tileKey}`, `Niv. ${b.level}`);
      levelText.color = "#9fd0ff";
      levelText.fontSize = 11;
      levelText.height = "14px";
      tileStack.addControl(levelText);

      const costText = new TextBlock(`tileCost-${tileKey}`, `${buildingCost(b)}`);
      costText.color = "#cfd8e6";
      costText.fontSize = 10;
      costText.height = "14px";
      tileStack.addControl(costText);

      tile.isPointerBlocker = true;
      tile.onPointerClickObservable.add(() => upgradeBuilding(currentDevelopTarget, b));

      tileRow!.addControl(tile);
      buildingRows.push({ b, tile, nameText, levelText, costText });
    });

    shipyardSectionStack.clearControls();
    // Always visible, even before any ship kind unlocks — locked tiles show what's coming and
    // at which era, instead of hiding the whole section until Space Age.
    shipyardSectionStack.isVisible = true;
    {
      const shipyardHeader = new TextBlock("shipyardHeader", "Chantier spatial");
      shipyardHeader.color = "#9fd0ff";
      shipyardHeader.fontSize = 13;
      shipyardHeader.height = "20px";
      shipyardHeader.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      shipyardSectionStack.addControl(shipyardHeader);

      // All ship kinds fit in a single, narrower row (not TILE_COLUMNS=3 at building size) so
      // this always-visible section stays short enough to never get clipped by the panel height.
      const SHIP_TILE_WIDTH = 84;
      const SHIP_TILE_HEIGHT = 128;
      const SHIP_TILE_SPACING = 8;
      const shipTileRow = new StackPanel(`shipTileRow-${currentDevelopTarget.key}`);
      shipTileRow.isVertical = false;
      shipTileRow.spacing = SHIP_TILE_SPACING;
      shipTileRow.height = `${SHIP_TILE_HEIGHT}px`;
      shipyardSectionStack.addControl(shipTileRow);

      SHIP_DEFS.forEach((def) => {
        const tileKey = `${currentDevelopTarget.key}-ship-${def.kind}`;
        const tile = new Rectangle(`tile-${tileKey}`);
        tile.width = `${SHIP_TILE_WIDTH}px`;
        tile.height = `${SHIP_TILE_HEIGHT}px`;
        tile.cornerRadius = 8;
        tile.thickness = 1;
        tile.color = "#2a3a52";

        const tileStack = new StackPanel(`tileStack-${tileKey}`);
        tileStack.isVertical = true;
        tileStack.spacing = 3;
        tile.addControl(tileStack);

        const shipIcon = createIconBadge(`tileIcon-${tileKey}`, def.icon, def.color, 32);
        tileStack.addControl(shipIcon);

        const nameText = new TextBlock(`tileName-${tileKey}`, def.label);
        nameText.color = "white";
        nameText.fontSize = 10;
        nameText.height = "26px";
        nameText.width = `${SHIP_TILE_WIDTH - 6}px`;
        nameText.textWrapping = true;
        nameText.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        tileStack.addControl(nameText);

        const costText = new TextBlock(`tileCost-${tileKey}`, "");
        costText.color = "#cfd8e6";
        costText.fontSize = 9;
        costText.height = "48px";
        costText.width = `${SHIP_TILE_WIDTH - 6}px`;
        costText.textWrapping = true;
        tileStack.addControl(costText);

        tile.isPointerBlocker = true;
        tile.onPointerClickObservable.add(() => buildShip(currentDevelopTarget, def));

        shipTileRow!.addControl(tile);
        shipyardRows.push({ def, tile, costText });
      });
    }

    refreshDevelopPanel();
  }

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
  colonizeButton.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  colonizeButton.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  colonizeButton.left = "-16px";
  colonizeButton.top = "-16px";
  colonizeButton.onPointerUpObservable.add(() => {
    tryColonizeFromSelectedShip();
  });
  colonizeButton.isVisible = false;
  ui.addControl(colonizeButton);

  const changeZoom = (scale: number) => {
    mapRoot.scaleX = scale;
    mapRoot.scaleY = scale;
    applyZoomCounterScale(scale);
    revealVisibleBodies();
  };

  // One column, laid out by the StackPanel: adding a button can never overlap another.
  const sidebar = new StackPanel("sidebar");
  sidebar.widthInPixels = 170;
  sidebar.spacing = 6;
  sidebar.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
  sidebar.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  sidebar.leftInPixels = -16;
  sidebar.topInPixels = 76;
  ui.addControl(sidebar);
  const addSidebarButton = (name: string, label: string, onClick: () => void, background?: string) => {
    const button = createButton(name, label, { width: 170, height: 32, background }, onClick);
    sidebar.addControl(button);
    return button;
  };

  const zoomRow = new StackPanel("zoomRow");
  zoomRow.isVertical = false;
  zoomRow.heightInPixels = 32;
  zoomRow.spacing = 6;
  sidebar.addControl(zoomRow);
  zoomRow.addControl(
    createButton("zoomOutButton", "Zoom −", { width: 82, height: 32 }, () => changeZoom(Math.max(dynamicMinZoom, mapRoot.scaleX / 1.2)))
  );
  zoomRow.addControl(
    createButton("zoomInButton", "Zoom +", { width: 82, height: 32 }, () => changeZoom(Math.min(MAX_ZOOM, mapRoot.scaleX * 1.2)))
  );
  addSidebarButton("fitViewButton", "Vue d'ensemble", () => {
    mapRoot.leftInPixels = 0;
    mapRoot.topInPixels = 0;
    changeZoom(dynamicMinZoom);
    revealAllBodies();
  });

  // ---------------------------------------------------------------------
  // Planet List: a guaranteed way to see and reach every one of the system's
  // bodies regardless of how crowded or overlapping the spatial map gets at
  // low zoom — pick one from the list and the map jumps straight to it.
  // ---------------------------------------------------------------------
  function focusOnPlanet(pos: Vector3) {
    mapRoot.leftInPixels = -pos.x * BASE_SCALE * mapRoot.scaleX;
    mapRoot.topInPixels = -pos.z * BASE_SCALE * mapRoot.scaleY;
  }

  const planetList = createSidePanel(ui, "planetListPanel", "Astres découverts", 440);

  const planetListScroll = new ScrollViewer("planetListScroll");
  planetListScroll.width = "280px";
  planetListScroll.height = "360px";
  planetListScroll.thickness = 0;
  planetList.body.addControl(planetListScroll);

  const planetListStack = new StackPanel("planetListStack");
  planetListStack.isVertical = true;
  planetListStack.spacing = 2;
  planetListStack.width = "260px";
  planetListScroll.addControl(planetListStack);

  function rebuildPlanetListRows() {
    planetListStack.clearControls();
    planetList.titleText.text = `Astres découverts (${discoveredCount}/${solarSystem.length})`;
    solarSystem.forEach((body, i) => {
      if (!discovered[i]) return;
      const row = Button.CreateSimpleButton(`planetListRow-${body.name}`, "");
      row.width = "255px";
      row.height = "26px";
      row.thickness = 0;
      row.background = "transparent";
      row.cornerRadius = 3;
      if (row.textBlock) {
        row.textBlock.text = `${body.mineable ? (body.yieldType === "tools" ? "⚙" : "⛏") : body.kind === "planet" ? "●" : "·"} ${body.name}`;
        row.textBlock.color = body.mineable ? "#ffd98a" : "#cfd8e6";
        row.textBlock.fontSize = 13;
        row.textBlock.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        row.textBlock.paddingLeft = "6px";
      }
      row.onPointerUpObservable.add(() => focusOnPlanet(body.pos));
      row.onPointerEnterObservable.add(() => {
        row.background = "#223148";
      });
      row.onPointerOutObservable.add(() => {
        row.background = "transparent";
      });
      planetListStack.addControl(row);
    });
  }

  const techTree = createSidePanel(ui, "techTreePanel", "Feuille de route", 440);
  const techTreeRowsStack = techTree.body;

  function rebuildTechTreeRows() {
    techTreeRowsStack.clearControls();

    function addRow(text: string, color: string) {
      const row = new TextBlock(`techRow-${text}`, text);
      row.color = color;
      row.fontSize = 13;
      row.height = "20px";
      row.textWrapping = true;
      row.resizeToFit = true;
      row.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
      techTreeRowsStack.addControl(row);
    }

    // Ships unlock progressively across eras (see SHIP_UNLOCK_ERA_INDEX) — tagging that onto the
    // relevant era row here, inline, instead of as extra rows the fixed-height panel can't fit.
    function shipUnlockSuffix(idx: number): string {
      const unlocked = SHIP_DEFS.filter((d) => SHIP_UNLOCK_ERA_INDEX[d.kind] === idx + 1);
      return unlocked.length > 0 ? ` [débloque ${unlocked.map((d) => d.label).join(", ")}]` : "";
    }

    addRow(`✓ ${ERA_NAMES[0]}`, "#8fe08f");
    ERAS.forEach((era, idx) => {
      if (idx < currentEraIndex) {
        addRow(`✓ ${era.name}${shipUnlockSuffix(idx)}`, "#8fe08f");
      } else if (idx === currentEraIndex) {
        addRow(`▶ ${era.name} : ${eraRequirements(era).join(", ")}${shipUnlockSuffix(idx)}`, "#ffd98a");
      } else {
        addRow(`🔒 ${era.name}${shipUnlockSuffix(idx)}`, "#6a7488");
      }
    });
  }

  journalView = createJournalPanel(ui, journal);
  const statsView = createStatsPanel(ui, stats);
  const settings = createSettingsPanel(ui, engine, scene, {
    get: () => colorblindMode,
    toggle: () => {
      colorblindMode = !colorblindMode;
      localStorage.setItem("orbitalConquest.accessibility.colorblind", colorblindMode ? "1" : "0");
      refreshDevelopPanel();
    },
  });

  // The left-docked panels share one spot, so opening one closes the others.
  const sidePanels = [planetList.panel, techTree.panel, journalView.panel, statsView.panel, settings.panel];
  function toggleSidePanel(panel: Rectangle, refresh?: () => void) {
    const show = !panel.isVisible;
    sidePanels.forEach((p) => (p.isVisible = false));
    panel.isVisible = show;
    if (show) refresh?.();
  }

  addSidebarButton("planetListButton", "Astres", () => toggleSidePanel(planetList.panel, rebuildPlanetListRows));
  addSidebarButton("techTreeButton", "Technologies", () => toggleSidePanel(techTree.panel, rebuildTechTreeRows));
  addSidebarButton("journalButton", "Journal", () => toggleSidePanel(journalView!.panel, journalView!.refresh));
  addSidebarButton("statsButton", "Bilan", () => toggleSidePanel(statsView.panel, statsView.refresh));
  addSidebarButton("settingsButton", "Réglages", () => toggleSidePanel(settings.panel));

  function showVictoryOverlay() {
    showEndOfGame(ui, {
      title: "EMPIRE INTERGALACTIQUE",
      text: "De l'âge de pierre à la conquête de tout un système : votre civilisation a accompli son destin.",
      color: "#ffd98a",
      buttonLabel: "Continuer à jouer",
      onClick: () => {},
    });
  }

  // ---------------------------------------------------------------------
  // Save / Load: restores the exact system layout (not a fresh random one)
  // plus every planet's own progress. In-flight production queue items are
  // the one thing deliberately not persisted.
  // ---------------------------------------------------------------------
  function collectSaveData(): SaveData {
    return {
      version: 1,
      currentEraIndex,
      alloysDiscovered,
      discovered: discovered.slice(),
      solarSystem: solarSystem.map((b) => ({
        x: b.pos.x,
        z: b.pos.z,
        mineable: b.mineable,
        name: b.name,
        kind: b.kind,
        yieldType: b.yieldType,
        specialization: b.specialization,
      })),
      home: {
        buildings: homeTarget.buildings,
        storage: homeTarget.storage,
        capacity: homeTarget.capacity,
        population: homeTarget.population,
        populationCap: homeTarget.populationCap,
      },
      planets: decorativePlanets.map((p) => ({
        index: p.index,
        colonized: p.colonized,
        name: p.name,
        buildings: p.developTarget.buildings,
        storage: p.developTarget.storage,
        capacity: p.developTarget.capacity,
        population: p.developTarget.population,
        populationCap: p.developTarget.populationCap,
        integrity: p.developTarget.integrity,
        graceMs: p.developTarget.graceMs,
      })),
      mineables: Array.from(resourceNodeClaims.entries()).map(([index, entry]) => ({
        index,
        owned: entry.isOwned(),
        remaining: entry.getRemaining(),
      })),
      colonistShips: colonistShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z })),
      cargoShips: cargoShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z })),
      combatShips: combatShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z, hp: s.hp })),
      radarShips: radarShips.map((s) => ({ x: s.mapPosition.x, z: s.mapPosition.z })),
      aiBases: aiBases.map((b) => ({ planetIndex: b.planetIndex, alive: b.alive, power: b.power, assaults: b.assaults })),
      homeIntegrity,
      stats,
      reinforcementSpawned,
      journal,
      missionReadyAt,
      productionQueue: productionQueue.map(({ order, label, totalMs, remainingMs }) => ({ order, label, totalMs, remainingMs })),
      incursion,
      objectiveIndex,
    };
  }

  function saveGame() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(collectSaveData()));
    } catch (err) {
      console.warn("[SaveGame] Failed to save.", err);
    }
  }

  function applySavedState() {
    if (!savedData) return;

    homeTarget.population = savedData.home.population ?? homeTarget.population;
    homeTarget.populationCap = savedData.home.populationCap ?? homeTarget.populationCap;

    savedData.planets.forEach((p) => {
      const planet = decorativePlanets.find((dp) => dp.index === p.index);
      if (!planet) return;
      planet.name = p.name;
      planet.nameLabel.text = p.name;
      planet.developTarget.buildings = reconcileBuildings(p.buildings);
      planet.developTarget.storage = p.storage;
      // Fallback keeps the freshly-created default capacity intact for saves made before this field existed.
      planet.developTarget.capacity = p.capacity ?? planet.developTarget.capacity;
      if (p.colonized) {
        markPlanetColonized(planet);
        planet.developTarget.population = p.population ?? planet.developTarget.population;
        planet.developTarget.populationCap = p.populationCap ?? planet.developTarget.populationCap;
        planet.developTarget.integrity = p.integrity ?? planet.developTarget.integrity;
        planet.developTarget.graceMs = p.graceMs ?? 0;
      }
    });

    savedData.mineables.forEach((m) => {
      const entry = resourceNodeClaims.get(m.index);
      if (!entry) return;
      if (m.owned) entry.claim();
      if (m.remaining !== undefined) entry.setRemaining(m.remaining);
    });

    savedData.discovered.forEach((isDiscovered, i) => {
      if (isDiscovered) revealBody(i);
    });

    savedData.colonistShips.forEach((s) => {
      const ship = spawnColonistShip();
      ship.mapPosition.set(s.x, 0, s.z);
      updateColonistVisualPosition(ship);
    });
    (savedData.cargoShips ?? []).forEach((s) => {
      const ship = spawnCargoShip(townCenterPos);
      ship.mapPosition.set(s.x, 0, s.z);
      updateCargoVisualPosition(ship);
    });
    (savedData.combatShips ?? []).forEach((s) => {
      const ship = spawnCombatShip(townCenterPos);
      ship.mapPosition.set(s.x, 0, s.z);
      ship.hp = s.hp ?? COMBAT_SHIP_MAX_HP;
      updateCombatVisualPosition(ship);
    });
    (savedData.radarShips ?? []).forEach((s) => {
      const ship = spawnRadarShip(townCenterPos);
      ship.mapPosition.set(s.x, 0, s.z);
      updateRadarVisualPosition(ship);
    });

    (savedData.aiBases ?? []).forEach((saved) => {
      const base = aiBaseByIndex.get(saved.planetIndex);
      if (!base) return;
      base.power = saved.power;
      base.assaults = saved.assaults ?? 0;
      if (!saved.alive) destroyAiBase(base);
    });
    homeIntegrity = savedData.homeIntegrity ?? homeIntegrity;

    refreshHud();
    refreshPlanetsStat();
  }
  suppressNotifications = true;
  applySavedState();
  suppressNotifications = false;
  // Restoring replays colonize/destroy actions, which bump the counters a second time.
  if (savedData?.stats) Object.assign(stats, savedData.stats);
  refreshHomeIntegrityStat();
  if (!gameOver && homeIntegrity <= 0) triggerDefeat();
  savedData?.productionQueue?.forEach((item) => queueProduction(item.order, item.label, item.totalMs, item.remainingMs));
  refreshCorner();

  const AUTOSAVE_INTERVAL_MS = 30000;
  window.setInterval(saveGame, AUTOSAVE_INTERVAL_MS);

  let saveFeedbackTimeout: number | null = null;
  const saveButton: Button = addSidebarButton(
    "saveGameButton",
    "Sauvegarder",
    () => {
      saveGame();
      if (!saveButton.textBlock) return;
      saveButton.textBlock.text = "Sauvegardé !";
      if (saveFeedbackTimeout !== null) window.clearTimeout(saveFeedbackTimeout);
      saveFeedbackTimeout = window.setTimeout(() => {
        if (saveButton.textBlock) saveButton.textBlock.text = "Sauvegarder";
      }, 1200);
    },
    "#2a6f3a"
  );
  addSidebarButton("newGameButton", "Nouvelle partie", restartGame, "#7a2a2a");

  // Manual save slots, separate from the autosave slot above.
  const SAVE_SLOT_COUNT = 3;
  const slotKey = (slot: number) => `${SAVE_KEY}.slot${slot}`;
  const slotsPanel = new StackPanel("slotsPanel");
  slotsPanel.spacing = 4;
  slotsPanel.widthInPixels = 170;
  sidebar.addControl(slotsPanel);

  for (let slot = 1; slot <= SAVE_SLOT_COUNT; slot++) {
    const row = new StackPanel(`slotRow-${slot}`);
    row.isVertical = false;
    row.spacing = 4;
    row.height = "30px";
    slotsPanel.addControl(row);

    const saveSlotBtn = Button.CreateSimpleButton(`saveSlot-${slot}`, `Sauver ${slot}`);
    saveSlotBtn.width = "83px";
    saveSlotBtn.height = "28px";
    saveSlotBtn.fontSize = 11;
    saveSlotBtn.color = "white";
    saveSlotBtn.background = "#2a4a6f";
    saveSlotBtn.cornerRadius = 5;
    saveSlotBtn.thickness = 1;
    saveSlotBtn.onPointerUpObservable.add(() => {
      try {
        window.localStorage.setItem(slotKey(slot), JSON.stringify(collectSaveData()));
        notify(`Partie enregistrée dans l'emplacement ${slot}.`);
      } catch (err) {
        console.warn("[SaveGame] Failed to save slot.", err);
      }
    });
    row.addControl(saveSlotBtn);

    const loadSlotBtn = Button.CreateSimpleButton(`loadSlot-${slot}`, `Charger ${slot}`);
    loadSlotBtn.width = "83px";
    loadSlotBtn.height = "28px";
    loadSlotBtn.fontSize = 11;
    loadSlotBtn.color = "white";
    loadSlotBtn.background = "#5a5a2a";
    loadSlotBtn.cornerRadius = 5;
    loadSlotBtn.thickness = 1;
    loadSlotBtn.onPointerUpObservable.add(() => {
      const raw = window.localStorage.getItem(slotKey(slot));
      if (!raw) {
        notify(`L'emplacement ${slot} est vide.`);
        return;
      }
      try {
        window.localStorage.setItem(SAVE_KEY, raw);
        window.location.reload();
      } catch (err) {
        console.warn("[SaveGame] Failed to load slot.", err);
      }
    });
    row.addControl(loadSlotBtn);
  }

  showTutorial(ui);

  return {
    scene,
    update: updateWorld,
    setSuspended(value: boolean) {
      suspended = value;
      isShiftDown = false;
      if (value) scene.detachControl();
      else scene.attachControl();
    },
    finishMission,
  };
}
