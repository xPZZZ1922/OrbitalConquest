// The space sortie: a third-person dogfight in an asteroid field. Same contract as MissionScene.
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import "@babylonjs/core/Layers/effectLayerSceneComponent";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import "@babylonjs/loaders/glTF/2.0";
import type { IGameScene } from "../core/SceneManager";
import { createEngineHum, playSfx } from "../core/AudioManager";
import { fitToScreen } from "../core/fitToScreen";
import { createCard, THEME } from "../core/hudTheme";
import { createTouchControls } from "./touchControls";
import { createPauseMenu } from "./pauseMenu";
import { createBonuses } from "./bonus";
import { recapLines } from "./recap";
import { isLowQuality, mouseSensitivity } from "../core/settings";
import { createExplosions } from "./effects";
import { escortWing } from "./escortWing";
import { damageStage } from "./flightDeck";
import { readLivery } from "./livery";
import { createShipyard } from "./spaceEffects";
import { commanderStats, MissionContext, MissionResult, planMission, waveBonuses, waveSizes, HEAL_AMOUNT, missionStars, parSeconds, spaceWaves, SpaceFoe, withStarBonus } from "./missions";
import { bounceOff, clearFor, createField, FIELD_RADIUS, heading, segmentHits, turnTowards } from "./spaceRules";
import { createGoal, Target } from "./spaceGoals";
import { loadModel } from "./loading";
import { playerHull as pilotHull } from "./playerHulls";

const ROOT = "assets/realistic/";
const ROCKS = ["boulder_01", "namaqualand_boulder_02"];
const ASTEROID_COUNT = 90;
const SHIP_RADIUS = 1.2;
const CRUISE_SPEED = 16;
const BOOST_SPEED = 30;
const BRAKE_SPEED = 6;
const TURN_RATE = 1.7;
const MOUSE_SENSITIVITY = 0.0022;
const MAX_PITCH = 1.2;
const FIRE_INTERVAL_MS = 160;
const LASER_SPEED = 120;
const LASER_DAMAGE = 12;
const ENEMY_TURN_RATE = 1.1;
const ENEMY_FIRE_RANGE = 55;
const ENEMY_SHOT_SPEED = 38;
const ENEMY_SHOT_DAMAGE = 6;
const ROCK_DAMAGE = 12;
const DODGE_MS = 450;
const DODGE_COOLDOWN_MS = 1800;
const GRACE_MS = 3000;
const SHIELD_MS = 450;
/** What sets each kind of raider apart. */
interface FoeDef {
  health: number;
  speed: number;
  /** Time between shots; 0 for a foe with no gun. */
  fireMs: number;
  damage: number;
  shotSpeed: number;
  scale: number;
  tint: Color3;
  marker: string;
  /** Size, tilt and rounding of the target marker, which tells the classes apart at a glance. */
  markerSize: [number, number];
  markerTilt: number;
  markerRadius: number;
  /** How far it leans into a turn. */
  bank: number;
  /** Radius a shot must pass within to hit it, before scaling. */
  hit: number;
  range?: number;
  /** Keeps between these two distances from its prey, circling once there. */
  hold?: [number, number];
  /** Warns this long before each shot. */
  charge?: number;
  /** Shots per burst. */
  burst?: number;
  /** Flies into the player and blows up. */
  kamikaze?: boolean;
  /** Slows the player's aim within this distance. */
  aura?: number;
  /** Drops a mine instead of firing. */
  mines?: boolean;
  /** Gun turrets that must fall before the hull takes full damage. */
  hardpoints?: number;
  /** Sends out these foes now and then, never more than `max` alive. */
  launches?: { kind: SpaceFoe; everyMs: number; max: number };
  /** Latches onto the player and drains the hull until shot off or shaken by a dodge. */
  clings?: boolean;
  /** Shots striking its front are turned aside. */
  reflects?: boolean;
}

/** What sets each kind of raider apart. */
const FOES: Record<SpaceFoe, FoeDef> = {
  fighter: { health: 1, speed: 12, fireMs: 1500, damage: 6, shotSpeed: 38, scale: 1, tint: new Color3(0.6, 0.08, 0.06), marker: "#ff6a5a", markerSize: [32, 32], markerTilt: Math.PI / 4, markerRadius: 3, bank: 0.65, hit: 1.8 },
  bomber: { health: 2.2, speed: 7, fireMs: 2800, damage: 16, shotSpeed: 24, scale: 1.7, tint: new Color3(0.7, 0.35, 0.02), marker: "#ffaa30", markerSize: [46, 32], markerTilt: 0, markerRadius: 3, bank: 0.28, hit: 1.8 },
  interceptor: { health: 0.6, speed: 20, fireMs: 900, damage: 3, shotSpeed: 50, scale: 0.75, tint: new Color3(0.3, 0.05, 0.6), marker: "#c070ff", markerSize: [24, 24], markerTilt: Math.PI / 4, markerRadius: 12, bank: 0.65, hit: 1.8 },
  sniper: { health: 0.7, speed: 9, fireMs: 3600, damage: 14, shotSpeed: 95, scale: 1, tint: new Color3(0.5, 0.04, 0.05), marker: "#ff3030", markerSize: [16, 42], markerTilt: 0, markerRadius: 2, bank: 0.4, hit: 1.9, range: 100, hold: [52, 72], charge: 1000 },
  drone: { health: 0.25, speed: 24, fireMs: 0, damage: 12, shotSpeed: 0, scale: 0.6, tint: new Color3(0.55, 0.14, 0.1), marker: "#ff8a6a", markerSize: [14, 14], markerTilt: Math.PI / 4, markerRadius: 7, bank: 0.8, hit: 2.6, kamikaze: true },
  corvette: { health: 4, speed: 5.5, fireMs: 3800, damage: 7, shotSpeed: 36, scale: 1.9, tint: new Color3(0.6, 0.28, 0.04), marker: "#ffb84a", markerSize: [54, 36], markerTilt: 0, markerRadius: 2, bank: 0.12, hit: 1.8, burst: 3 },
  jammer: { health: 1.8, speed: 9, fireMs: 0, damage: 0, shotSpeed: 0, scale: 1.2, tint: new Color3(0.3, 0.1, 0.55), marker: "#b070ff", markerSize: [30, 30], markerTilt: 0, markerRadius: 15, bank: 0.3, hit: 1.8, hold: [22, 34], aura: 26 },
  minelayer: { health: 1.5, speed: 8, fireMs: 4800, damage: 0, shotSpeed: 0, scale: 1.2, tint: new Color3(0.5, 0.38, 0.05), marker: "#ffd23a", markerSize: [28, 28], markerTilt: 0, markerRadius: 3, bank: 0.3, hit: 1.8, hold: [34, 52], mines: true },
  dreadnought: { health: 14, speed: 3.5, fireMs: 2800, damage: 14, shotSpeed: 30, scale: 3, tint: new Color3(0.45, 0.08, 0.08), marker: "#ff4a4a", markerSize: [72, 40], markerTilt: 0, markerRadius: 2, bank: 0.05, hit: 1.8, hardpoints: 2 },
  carrier: { health: 8, speed: 4, fireMs: 0, damage: 0, shotSpeed: 0, scale: 2.6, tint: new Color3(0.32, 0.28, 0.5), marker: "#9a8aff", markerSize: [64, 40], markerTilt: 0, markerRadius: 2, bank: 0.06, hit: 1.8, hold: [45, 65], launches: { kind: "drone", everyMs: 5500, max: 3 } },
  leech: { health: 0.5, speed: 17, fireMs: 0, damage: 0, shotSpeed: 0, scale: 0.8, tint: new Color3(0.1, 0.5, 0.25), marker: "#7aff7a", markerSize: [18, 18], markerTilt: Math.PI / 4, markerRadius: 9, bank: 0.8, hit: 2.4, clings: true },
  mirror: { health: 2.2, speed: 8, fireMs: 2600, damage: 8, shotSpeed: 34, scale: 1.4, tint: new Color3(0.15, 0.4, 0.5), marker: "#5af0ff", markerSize: [36, 36], markerTilt: 0, markerRadius: 4, bank: 0.25, hit: 2.2, hold: [30, 48], reflects: true },
};
const LEECH_DRAIN = 3;
const LEECH_SLOW = 0.6;
const LEECH_FREE_MS = 4000;
const REFLECT_CONE = 0.35;
const MINE_DAMAGE = 14;
const MINE_MAX = 10;
const MINE_ARM_MS = 1200;
const MINE_LIFE_MS = 32000;
const JAM_STEER = 0.55;
const HARDPOINT_SHIELD = 0.25;
const TURRET_FIRE_MS = 2200;
const TURRET_RANGE = 60;

const AIM_ASSIST = Math.cos((6 * Math.PI) / 180);

interface Ship {
  node: TransformNode;
  yaw: number;
  pitch: number;
}

interface Enemy extends Ship {
  health: number;
  kind: SpaceFoe;
  nextShotMs: number;
  marker: Rectangle;
  smoke?: { stop(): void };
  fire?: { stop(): void };
  burstLeft: number;
  warned: boolean;
  /** Which way it circles its prey. */
  orbit: 1 | -1;
  aura?: Mesh;
  hardpoints?: Hardpoint[];
  launchMs: number;
  cling: boolean;
  /** A leech shaken off cannot latch on again before this runs out. */
  freeMs: number;
  owner?: Enemy;
}

/** A gun turret on a dreadnought's hull. */
interface Hardpoint {
  local: Vector3;
  health: number;
  nextShotMs: number;
  beacon: Mesh;
}

interface Mine {
  mesh: Mesh;
  ageMs: number;
}

interface Shot {
  mesh: Mesh;
  velocity: Vector3;
  ttlMs: number;
  friendly: boolean;
  /** What an enemy shot takes from the hull. */
  damage: number;
}

export function createSpaceMissionScene(
  engine: Engine,
  context: MissionContext,
  onMissionEnd: (result: MissionResult) => void
): IGameScene & { showAlert(message: string): void } {
  const plan = planMission(context);
  const commander = commanderStats(context.commanderLevel ?? 1);
  const hullStats = pilotHull(context.hull);
  const maxHealth = Math.round(commander.maxHealth * hullStats.health);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const canvas = engine.getRenderingCanvas() as HTMLCanvasElement;

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.008, 0.01, 0.022, 1);
  scene.environmentTexture = new HDRCubeTexture(`${ROOT}sky_night_2k.hdr`, scene, 256, false, true, false, true);
  scene.environmentIntensity = 0.5;

  const fill = new HemisphericLight("spaceFill", new Vector3(0, 1, 0), scene);
  fill.intensity = 0.25;
  fill.diffuse = new Color3(0.5, 0.6, 0.9);
  const sun = new DirectionalLight("spaceSun", new Vector3(-0.6, -0.4, 0.7).normalize(), scene);
  sun.intensity = 3;
  sun.diffuse = new Color3(1, 0.92, 0.82);

  const glowing = (name: string, color: Color3) => {
    const material = new StandardMaterial(name, scene);
    material.emissiveColor = color;
    material.disableLighting = true;
    return material;
  };

  // ---- Stars, which stay put however far the ship flies ----
  const starTexture = new DynamicTexture("stars", { width: 2048, height: 1024 }, scene, true);
  {
    const ctx = starTexture.getContext();
    ctx.fillStyle = "#02030a";
    ctx.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 3200; i++) {
      const bright = Math.random();
      ctx.fillStyle = `rgba(${200 + Math.random() * 55},${210 + Math.random() * 45},255,${0.25 + bright * 0.75})`;
      const size = bright > 0.97 ? 2.6 : bright > 0.8 ? 1.5 : 0.9;
      ctx.fillRect(Math.random() * 2048, Math.random() * 1024, size, size);
    }
    starTexture.update();
  }
  const stars = MeshBuilder.CreateSphere("starDome", { diameter: 900, segments: 16, sideOrientation: 1 }, scene);
  const starMaterial = glowing("starDome", Color3.Black());
  starMaterial.emissiveTexture = starTexture;
  starMaterial.diffuseColor = starMaterial.specularColor = Color3.Black();
  stars.material = starMaterial;
  stars.infiniteDistance = true;


  // ---- Asteroids ----
  const goalKind = context.kind === "space" ? (context.goal ?? "fighters") : "fighters";
  const field = clearFor(goalKind, createField(ASTEROID_COUNT));
  ROCKS.forEach((id, kind) => {
    loadModel(`${ROOT}${id}/${id}.gltf`, scene)
      .then((container) => {
        if (scene.isDisposed) return;
        field.forEach((rock, i) => {
          if (i % ROCKS.length !== kind) return;
          const holder = new TransformNode(`asteroid-${i}`, scene);
          const copy = container.instantiateModelsToScene(undefined, false);
          for (const node of copy.rootNodes) node.parent = holder;
          holder.computeWorldMatrix(true);
          const bounds = holder.getHierarchyBoundingVectors(true);
          const size = bounds.max.subtract(bounds.min);
          const centre = bounds.max.add(bounds.min).scale(0.5);
          // Slightly larger than the collision sphere, as a rock is never round.
          const scale = (rock.radius * 2.3) / Math.max(size.x, size.y, size.z, 0.001);
          const pivot = new TransformNode(`asteroidPivot-${i}`, scene);
          holder.parent = pivot;
          holder.scaling.setAll(scale);
          holder.position = centre.scale(-scale);
          pivot.position.set(rock.x, rock.y, rock.z);
          pivot.rotation.set(i * 1.3, i * 2.1, i * 0.7);
        });
      })
      .catch((error: unknown) => console.warn("[space] asteroid failed to load", error));
  });

  // ---- Ships: simple shapes until their models arrive ----
  const metal = (name: string, color: Color3) => {
    const material = new PBRMaterial(name, scene);
    material.albedoColor = color;
    material.metallic = 0.85;
    material.roughness = 0.38;
    return material;
  };
  function createShip(name: string, hull: PBRMaterial, flame: StandardMaterial): TransformNode {
    const node = new TransformNode(name, scene);
    const add = (mesh: Mesh, material: PBRMaterial | StandardMaterial, x: number, y: number, z: number) => {
      mesh.material = material;
      mesh.parent = node;
      mesh.position.set(x, y, z);
      return mesh;
    };
    const body = add(MeshBuilder.CreateCylinder(`${name}-body`, { height: 2.4, diameterTop: 0.15, diameterBottom: 0.8, tessellation: 10 }, scene), hull, 0, 0, 0.2);
    body.rotation.x = Math.PI / 2;
    add(MeshBuilder.CreateSphere(`${name}-canopy`, { diameterX: 0.38, diameterY: 0.3, diameterZ: 0.8 }, scene), glass, 0, 0.27, 0.15);
    for (const side of [-1, 1]) {
      const wing = add(MeshBuilder.CreateBox(`${name}-wing`, { width: 1.4, height: 0.07, depth: 0.7 }, scene), hull, side * 0.85, -0.05, -0.45);
      wing.rotation.y = side * 0.42;
      add(MeshBuilder.CreateBox(`${name}-fin`, { width: 0.06, height: 0.5, depth: 0.45 }, scene), hull, side * 1.45, 0.14, -0.8);
      add(MeshBuilder.CreateCylinder(`${name}-gun`, { height: 1, diameter: 0.11 }, scene), hull, side * 1.45, -0.1, -0.35).rotation.x = Math.PI / 2;
      add(MeshBuilder.CreateCylinder(`${name}-engine`, { height: 0.8, diameter: 0.34 }, scene), hull, side * 0.34, -0.03, -0.95).rotation.x = Math.PI / 2;
      add(MeshBuilder.CreateSphere(`${name}-flame`, { diameter: 0.28, segments: 8 }, scene), flame, side * 0.34, -0.03, -1.4);
    }
    return node;
  }
  const glass = metal("canopy", new Color3(0.9, 0.7, 0.25));
  glass.roughness = 0.08;
  const livery = readLivery();
  const tint = Color3.FromHexString(livery.color);
  const playerHull = metal("playerHull", tint);
  const enemyHull = metal("enemyHull", new Color3(0.4, 0.1, 0.09));
  const blueFlame = glowing("blueFlame",Color3.FromHexString(livery.jet));
  const redFlame = glowing("redFlame", new Color3(1, 0.35, 0.1));
  const friendlyLaser = glowing("friendlyLaser", new Color3(0.3, 1, 0.9));
  const jamField = glowing("jamField", new Color3(0.6, 0.25, 1));
  jamField.alpha = 0.4;
  const mineGlow = glowing("mineGlow", new Color3(1, 0.22, 0.08));
  const mines: Mine[] = [];
  const enemyLaser = glowing("enemyLaser", new Color3(1, 0.25, 0.2));

  const dress = createShipyard(scene, touch || isLowQuality());
  const explosions = createExplosions(scene);
  const player: Ship = { node: createShip("playerShip", playerHull, blueFlame), yaw: 0, pitch: 0 };
  const drive = dress(player.node, blueFlame, tint, "player");
  const support = context.carrierSupport || (import.meta.env.DEV && new URLSearchParams(location.search).get("carrier")==="1");
  const wing = support ? escortWing<Enemy>(player.node,tint,touch,(from,target)=>{
    const nose = heading(target.yaw,target.pitch);
    const lead = FOES[target.kind].speed * Vector3.Distance(target.node.position,from) / LASER_SPEED;
    const aim = target.node.position.subtract(from).addInPlace(new Vector3(nose.x,nose.y,nose.z).scale(lead));
    addShot(from,aim.normalize(),true);
  }) : undefined;
  player.node.scaling.setAll(hullStats.scale);

  const camera = new FreeCamera("spaceCamera", new Vector3(0, 2.4, -9), scene);
  camera.minZ = 0.2;
  camera.maxZ = 2000;
  camera.fov = 1;
  scene.activeCamera = camera;
  const pipeline = typeof scene.postProcessRenderPipelineManager?.addPipeline === "function" ? new DefaultRenderingPipeline("spacePipeline", true, scene, [camera]) : undefined;
  if (pipeline) {
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.7;
    pipeline.bloomWeight = 0.4;
    pipeline.fxaaEnabled = true;
  }
  const glow = new GlowLayer("spaceGlow", scene);
  glow.intensity = 0.8;
  glow.addExcludedMesh(stars);

  // ---- HUD ----
  const ui = AdvancedDynamicTexture.CreateFullscreenUI("SpaceHUD", true, scene);
  fitToScreen(ui, scene);
  const card = (name: string, width: number, top: number, alignment: number) => {
    const rect = createCard(name, width, 36, 10);
    rect.verticalAlignment = alignment;
    rect.topInPixels = top;

    const text = new TextBlock(`${name}-text`, "");
    text.heightInPixels = 26;
    text.widthInPixels = width - 20;
    text.fontFamily = "Segoe UI, sans-serif";
    text.fontSize = 14;
    text.color = THEME.text;
    rect.addControl(text);
    ui.addControl(rect);
    return { rect, text };
  };
  const status = card("spaceStatus", goalKind === "fighters" ? 600 : 760, 12, Control.VERTICAL_ALIGNMENT_TOP);
  const dodgeCard = card("spaceDodge", 280, -14, Control.VERTICAL_ALIGNMENT_BOTTOM);
  const alertCard = card("spaceAlert", 560, 56, Control.VERTICAL_ALIGNMENT_TOP);
  alertCard.rect.color = THEME.danger;
  alertCard.rect.isVisible = false;
  if (touch) {
    scene.onBeforeRenderObservable.add(()=>{
      const width=Math.min(760,innerWidth-132);
      status.text.scaleX=status.text.scaleY=alertCard.text.scaleX=alertCard.text.scaleY=1;
      status.rect.widthInPixels=width;
      status.text.widthInPixels=width-12;
      status.text.textWrapping=true;
      status.rect.heightInPixels=innerWidth<620?66:40;
      dodgeCard.rect.topInPixels=status.rect.heightInPixels+16;
      alertCard.rect.topInPixels=dodgeCard.rect.topInPixels+40;
      alertCard.rect.widthInPixels=Math.min(560,innerWidth-16);
      alertCard.text.widthInPixels=alertCard.rect.widthInPixels-14;
      alertCard.text.textWrapping=true;
    });
    dodgeCard.rect.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
    dodgeCard.rect.topInPixels = 56;
    alertCard.rect.topInPixels = 100;
  }
  // The dodge's recharge, as a thin bar along the bottom of its card.
  const dodgeBar = new Rectangle("spaceDodgeBar");
  dodgeBar.heightInPixels = 4;
  dodgeBar.thickness = 0;
  dodgeBar.background = THEME.gain;
  dodgeBar.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  dodgeBar.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  dodgeBar.leftInPixels = 6;
  dodgeBar.topInPixels = -3;
  dodgeBar.isHitTestVisible = false;
  dodgeCard.rect.addControl(dodgeBar);
  // A red wash over the whole screen when the hull is hit, fading out.
  const hitFlash = new Rectangle("spaceHitFlash");
  hitFlash.thickness = 0;
  hitFlash.background = "#ff2a2a";
  hitFlash.alpha = 0;
  hitFlash.isHitTestVisible = false;
  hitFlash.zIndex = -1;
  ui.addControl(hitFlash);
  let alertTimeout: number | undefined;
  function showAlert(message: string) {
    alertCard.text.text = `Sur la carte : ${message}`;
    alertCard.rect.isVisible = true;
    window.clearTimeout(alertTimeout);
    alertTimeout = window.setTimeout(() => (alertCard.rect.isVisible = false), 6000);
  }

  const crosshair = new TextBlock("spaceCrosshair", "+");
  crosshair.color = "#ffffff";
  crosshair.fontSize = 30;
  ui.addControl(crosshair);
  /** Points at the nearest enemy while none is on screen. */
  const compass = new TextBlock("spaceCompass", "▲");
  compass.color = "#ff6a5a";
  compass.fontSize = 24;
  compass.width = "40px";
  compass.height = "40px";
  ui.addControl(compass);

  const controlsHelp = touch
    ? "Manche : virer et accélérer · glisser : viser"
    : "Souris : piloter · clic : tirer · Z/S : accélérer, freiner · Espace : tonneau · Échap : pause";
  const centerMsg = new TextBlock("spaceCenter", "");
  centerMsg.color = THEME.text;
  centerMsg.fontSize = 18;
  centerMsg.textWrapping = true;
  centerMsg.widthInPixels = Math.min(720, ui.getSize().width - 24);
  centerMsg.height = "120px";
  centerMsg.top = "-170px";
  centerMsg.outlineWidth = 4;
  centerMsg.outlineColor = "#000000";
  centerMsg.text = `${plan.briefing}\n${controlsHelp}`;
  ui.addControl(centerMsg);

  // ---- Enemies ----
  function spawnRaider(kind: SpaceFoe, i: number, x: number, y: number, z: number, yaw: number): Enemy {
    const foe = FOES[kind];
    const node = createShip(`raider${i}`, enemyHull, redFlame);
    node.position.set(x, y, z);
    node.scaling.setAll(foe.scale);
    // Placed first, so the engine trails don't start from the middle of the field.
    node.rotation.y = yaw;
    dress(node, redFlame, foe.tint, kind);
    const marker = new Rectangle(`raiderMarker${i}`);
    marker.widthInPixels = foe.markerSize[0];
    marker.heightInPixels = foe.markerSize[1];
    marker.thickness = 2;
    marker.color = foe.marker;
    marker.rotation = foe.markerTilt;
    marker.cornerRadius = foe.markerRadius;
    ui.addControl(marker);
    marker.linkWithMesh(node);
    const enemy: Enemy = { node, kind, yaw, pitch: 0, health: plan.enemyHealth * foe.health, nextShotMs: (foe.fireMs ? 1500 : 3500) + (i % 5) * 300, marker, burstLeft: 0, warned: false, orbit: i % 2 ? 1 : -1, launchMs: 2500, cling: false, freeMs: 0 };
    if (foe.aura) {
      const ring = MeshBuilder.CreateTorus(`aura${i}`, { diameter: foe.aura * 2, thickness: 0.35, tessellation: 56 }, scene);
      ring.material = jamField;
      ring.isPickable = false;
      enemy.aura = ring;
    }
    if (foe.hardpoints) {
      enemy.hardpoints = [-1, 1].map((side) => {
        const local = new Vector3(side * 0.95, 0.62, 0.5);
        const beacon = MeshBuilder.CreateSphere(`hardpoint${i}`, { diameter: 0.5, segments: 8 }, scene);
        beacon.material = enemyLaser;
        beacon.parent = node;
        beacon.position.copyFrom(local);
        beacon.isPickable = false;
        return { local, health: plan.enemyHealth * 2.2, nextShotMs: 2200 + side * 500, beacon };
      });
    }
    return enemy;
  }
  // Development only: ?foes=sniper,drone,... sends that lineup in every wave.
  const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get("foes") : null;
  const lineup = forced
    ? Array.from({ length: plan.waves }, () => forced.split(",").filter((name): name is SpaceFoe => name in FOES))
    : spaceWaves(waveSizes(plan.enemyCount, plan.waves));
  const sizes = lineup.map((wave) => wave.length);
  const totalFoes = sizes.reduce((sum, n) => sum + n, 0);
  const enemies: Enemy[] = Array.from({ length: sizes[0] }, (_, i) => {
    const angle = -0.9 + (i / Math.max(1, sizes[0] - 1)) * 1.8;
    return spawnRaider(lineup[0][i], i, Math.sin(angle) * 75, ((i % 3) - 1) * 8, Math.cos(angle) * 75, angle + Math.PI);
  });
  let wave = 0;
  const bonuses = createBonuses(scene, ui);
  const boostCard = card("spaceBoost", 300, -56, Control.VERTICAL_ALIGNMENT_BOTTOM);
  boostCard.rect.isVisible = false;

  // ---- State and input ----
  const shots: Shot[] = [];
  let health = maxHealth;
  let paused = false;
  let elapsedMs = 0;
  let kills = 0;
  let damageTaken = 0;
  let ended = false;
  let firing = false;
  let fireCooldownMs = 0;
  let dodgeMs = 0;
  let dodgeCooldownMs = 0;
  let graceMs = GRACE_MS;
  let rockCooldownMs = 0;
  let roll = 0;
  const keys: Record<string, boolean> = {};

  /** A jammer is close: the aim turns slowly and the guns no longer lean towards a target. */
  let jammed = false;
  /** A leech is latched on: slower aim and flight, and the hull drains. */
  let clung = false;
  let reflectHinted = false;
  const steer = (dx: number, dy: number, sensitivity: number) => {
    if (paused || ended) return;
    sensitivity *= (jammed ? JAM_STEER : 1) * (clung ? LEECH_SLOW : 1);
    player.yaw += dx * sensitivity;
    player.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, player.pitch + dy * sensitivity));
    roll = Math.max(-0.8, Math.min(0.8, roll - dx * sensitivity * 2.5));
  };
  const dodge = () => {
    if (paused || ended || dodgeCooldownMs > 0) return;
    dodgeMs = DODGE_MS;
    dodgeCooldownMs = DODGE_COOLDOWN_MS * commander.dashCooldownFactor;
  };
  const resume = () => {
    if (ended) return;
    paused = false;
    wing?.visible(true);
    menu.close();
    centerMsg.isVisible = false;
  };
  const pause = () => {
    if (paused || ended) return;
    paused = true;
    wing?.visible(false);
    firing = false;
    centerMsg.isVisible = false;
    menu.open();
  };
  const menu = createPauseMenu({
    resume() {
      resume();
      if (!touch) Promise.resolve(canvas.requestPointerLock() as unknown).catch(() => {});
    },
    abandon() {
      menu.close();
      finish(false);
    },
  });
  const onKeyDown = (e: KeyboardEvent) => {
    keys[e.code] = true;
    if (e.code === "Space") {
      e.preventDefault();
      dodge();
    }
    if (e.code === "Escape") pause();
    if (e.code === "KeyF" && !e.repeat && !paused && !ended) wing?.toggle();
  };
  const onKeyUp = (e: KeyboardEvent) => (keys[e.code] = false);
  const onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement === canvas) steer(e.movementX, e.movementY, MOUSE_SENSITIVITY * mouseSensitivity());
  };
  const onPointerDown = (e: PointerEvent) => {
    resume();
    if (e.pointerType === "touch") return;
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock();
    if (e.button === 0) firing = true;
  };
  const onPointerUp = () => (firing = false);
  const onLockChange = () => {
    if (document.pointerLockElement !== canvas) pause();
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("blur", pause);
  canvas.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("pointerlockchange", onLockChange);
  const pad = touch
    ? createTouchControls(canvas, {
        flight:true,
        look: (dx, dy) => {
          if(paused)return;
          steer(dx, dy, MOUSE_SENSITIVITY * 2.5);
        },
        fire: () => {
          if(paused)return;
          shoot();
        },
        dash: dodge,
        pause,
      })
    : null;

  // ---- Engine drone, shield and battle damage ----
  const hum = createEngineHum();
  const shield = MeshBuilder.CreateSphere("shield", { diameterX: 4.6, diameterY: 2.6, diameterZ: 5, segments: 20 }, scene);
  const shieldGlow = glowing("shieldGlow", new Color3(0.2, 0.65, 1));
  shieldGlow.alpha = 0.16;
  shield.material = shieldGlow;
  shield.parent = player.node;
  shield.isPickable = false;
  shield.isVisible = false;
  glow.addExcludedMesh(shield);
  let shieldMs = 0;
  let playerSmoke: { stop(): void } | null = null;
  let playerFire: { stop(): void } | null = null;
  let lastStage = 0;
  let nextSpark = 0;

  const goal = createGoal(goalKind, {
    scene,
    ui,
    explosions,
    hull: enemyHull,
    ship(name, enemy, tint) {
      const flame = enemy ? redFlame : blueFlame;
      const node = createShip(name, enemy ? enemyHull : playerHull, flame);
      // Placed by the goal before the first frame, so the engine trails start there.
      dress(node, flame, tint, enemy ? "mothership" : "cargo");
      return node;
    },
    enemyShot: (from, direction) => addShot(from, direction, false),
  });
  const aliveTargets = (): Target[] => goal.targets.filter((target) => target.health > 0);

  // ---- Turrets bolted to some of the rocks: optional targets that shoot back ----
  const turrets = field
    .filter((rock) => rock.radius >= 2.5 && rock.z > 15 && Math.hypot(rock.x, rock.y, rock.z) < 75)
    .slice(0, goalKind === "escort" ? 0 : context.kind === "incursion" ? 1 : 2)
    .map((rock, i) => {
      const centre = new Vector3(rock.x, rock.y, rock.z);
      // On the side facing the middle of the field, where the player comes from.
      const position = centre.add(centre.scale(-1).normalize().scale(rock.radius * 1.25));
      const node = MeshBuilder.CreateCylinder(`turret${i}`, { height: 1.4, diameterTop: 1.2, diameterBottom: 2.2, tessellation: 8 }, scene);
      node.position.copyFrom(position);
      node.material = enemyHull;
      const eye = MeshBuilder.CreateSphere(`turretEye${i}`, { diameter: 1, segments: 8 }, scene);
      eye.material = enemyLaser;
      eye.parent = node;
      eye.position.y = 1;
      const marker = new Rectangle(`turretMarker${i}`);
      marker.widthInPixels = marker.heightInPixels = 26;
      marker.thickness = 2;
      marker.color = "#ff6a5a";
      ui.addControl(marker);
      marker.linkWithMesh(node);
      return { node, marker, rock, position, health: plan.enemyHealth, nextShotMs: 2500 + i * 700 };
    });
  const liveTurrets = () => turrets.filter((turret) => turret.health > 0);

  function updateTurrets(dtMs: number) {
    for (const turret of liveTurrets()) {
      turret.nextShotMs -= dtMs;
      const towards = player.node.position.subtract(turret.position);
      const distance = towards.length();
      if (graceMs > 0 || turret.nextShotMs > 0 || distance > TURRET_RANGE) continue;
      if (field.some((rock) => rock !== turret.rock && segmentHits(turret.position, player.node.position, rock, rock.radius))) continue;
      turret.nextShotMs = TURRET_FIRE_MS;
      const aim = towards.scale(1 / (distance || 1));
      addShot(turret.position.add(aim.scale(1.6)), aim, false);
    }
  }

  // ---- Combat ----
  function addShot(from: Vector3, direction: Vector3, friendly: boolean, damage = ENEMY_SHOT_DAMAGE, speed = ENEMY_SHOT_SPEED) {
    const mesh = MeshBuilder.CreateBox("laser", { width: 0.14, height: 0.14, depth: friendly ? 2.4 : 1.4 }, scene);
    mesh.position.copyFrom(from);
    mesh.lookAt(from.add(direction));
    mesh.material = friendly ? friendlyLaser : enemyLaser;
    if (damage > ENEMY_SHOT_DAMAGE) mesh.scaling.setAll(2.5);
    shots.push({ mesh, velocity: direction.scale(friendly ? LASER_SPEED : speed), ttlMs: friendly ? 1100 : speed < ENEMY_SHOT_SPEED ? 3200 : 2200, friendly, damage });
  }

  function shoot() {
    if (paused || ended || fireCooldownMs > 0) return;
    fireCooldownMs = FIRE_INTERVAL_MS * hullStats.fireInterval;
    const nose = heading(player.yaw, player.pitch);
    const forward = new Vector3(nose.x, nose.y, nose.z);
    const orientation = Matrix.RotationYawPitchRoll(player.yaw, player.pitch, player.node.rotation.z);
    // The guns lean towards an enemy that is nearly in the sights.
    let aim = forward;
    let best = jammed ? 2 : AIM_ASSIST;
    const marks = [...enemies.filter((e) => e.health > 0).map((e) => e.node.position), ...liveTurrets().map((t) => t.position), ...aliveTargets().map((t) => t.position)];
    for (const mark of marks) {
      const towards = mark.subtract(player.node.position).normalize();
      const alignment = Vector3.Dot(towards, forward);
      if (alignment > best) {
        best = alignment;
        aim = towards;
      }
    }
    for (const side of [-1.45, 1.45]) {
      const muzzle = Vector3.TransformNormal(new Vector3(side, -0.16, 1.24), orientation);
      addShot(player.node.position.add(muzzle), aim, true);
    }
    playSfx("shot");
  }

  function damage(amount: number) {
    if (dodgeMs > 0) return;
    health -= amount * (context.damageFactor ?? 1);
    damageTaken += amount * (context.damageFactor ?? 1);
    shieldMs = SHIELD_MS;
    hitFlash.alpha = Math.min(0.45, 0.15 + amount / (maxHealth * 0.6));
    playSfx("hurt");
  }

  function updateWear() {
    const stage = damageStage(health/maxHealth);
    const at = player.node.position;
    if (stage >= 1 && (elapsedMs >= nextSpark || stage > lastStage)) {
      explosions.hit(at,.25,5);
      nextSpark = elapsedMs + 3000/stage;
    }
    if (stage >= 2 && stage > lastStage) explosions.shedPlate(at,playerHull);
    if (stage >= 2) playerSmoke ??= explosions.smoke(at);
    else if (playerSmoke) { playerSmoke.stop(); playerSmoke = null; }
    if (stage === 3) playerFire ??= explosions.fire(at);
    else if (playerFire) { playerFire.stop(); playerFire = null; }
    lastStage = stage;
  }

  function destroy(enemy: Enemy, scored = true) {
    if (scored) kills += 1;
    explosions.destroy(enemy.node.position, enemyHull);
    enemy.smoke?.stop();
    enemy.fire?.stop();
    enemy.marker.dispose();
    enemy.aura?.dispose();
    enemy.node.dispose();
    playSfx("explosion");
  }

  function dropMine(at: Vector3) {
    if (mines.length >= MINE_MAX) mines.shift()?.mesh.dispose();
    const mesh = MeshBuilder.CreatePolyhedron("mine", { type: 1, size: 0.9 }, scene);
    mesh.material = mineGlow;
    mesh.position.copyFrom(at);
    mesh.isPickable = false;
    mines.push({ mesh, ageMs: 0 });
  }

  function popMine(mine: Mine) {
    explosions.hit(mine.mesh.position);
    playSfx("explosion");
    mine.mesh.dispose();
    mines.splice(mines.indexOf(mine), 1);
  }

  const hardpointAt = (enemy: Enemy, point: Hardpoint) => {
    enemy.node.computeWorldMatrix(true);
    return Vector3.TransformCoordinates(point.local, enemy.node.getWorldMatrix());
  };

  function finish(success: boolean) {
    if (ended) return;
    ended = true;
    firing = false;
    pad?.dispose();
    wing?.dispose();
    centerMsg.isVisible = false;
    crosshair.isVisible = compass.isVisible = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    playSfx(success ? "victory" : "defeat");
    const seconds = elapsedMs / 1000;
    // The big targets take longer than fighters alone.
    const par = parSeconds(plan) + (goalKind === "mothership" || goalKind === "mining" ? 40 : 0);
    const stars = missionStars(success, Math.max(0, health) / maxHealth, seconds, par);
    const result: MissionResult = { success, reward: success ? withStarBonus(plan.reward, stars) : { minerals: 0, energy: 0, tools: 0 } };

    const backdrop = new Rectangle("spaceEnd");
    backdrop.thickness = 0;
    backdrop.background = "rgba(0,0,0,0.72)";
    backdrop.isPointerBlocker = true;
    ui.addControl(backdrop);
    const stack = new StackPanel("spaceEndStack");
    stack.spacing = 14;
    backdrop.addControl(stack);
    const line = (text: string, color: string, size: number) => {
      const block = new TextBlock(`spaceEnd-${size}`, text);
      block.color = color;
      block.fontSize = size;
      block.height = `${size + 14}px`;
      stack.addControl(block);
    };
    line(success ? "MISSION RÉUSSIE" : "MISSION ÉCHOUÉE", success ? "#4ae2a0" : "#e24a4a", 34);
    for (const [text, color, size] of recapLines({ stars, seconds, kills, damage: damageTaken })) line(text, color, size);
    const { minerals, energy, tools } = result.reward;
    line(success ? `Butin : +${minerals} minerais · +${energy} énergie · +${tools} outils` : "Aucun butin cette fois.", "#c9d6e8", 18);
    const back = Button.CreateSimpleButton("spaceBack", "Retour à la carte");
    back.width = "220px";
    back.height = "46px";
    back.color = "white";
    back.background = "#2a4a6f";
    back.cornerRadius = 6;
    // Deferred: the caller disposes this scene, which must not happen while it is still in use.
    back.onPointerUpObservable.addOnce(() => setTimeout(() => onMissionEnd(result), 0));
    stack.addControl(back);
  }

  /** Keeps a ship inside the field by turning it back to the centre. */
  function keepInside(ship: Ship, dt: number) {
    const p = ship.node.position;
    if (p.length() < FIELD_RADIUS) return;
    ship.yaw = turnTowards(ship.yaw, Math.atan2(-p.x, -p.z), 2.5 * dt);
    ship.pitch = turnTowards(ship.pitch, Math.atan2(p.y, Math.hypot(p.x, p.z)), 2.5 * dt);
  }

  function advance(ship: Ship, speed: number, dt: number): boolean {
    const nose = heading(ship.yaw, ship.pitch);
    const p = ship.node.position;
    const next = bounceOff({ x: p.x + nose.x * speed * dt, y: p.y + nose.y * speed * dt, z: p.z + nose.z * speed * dt }, SHIP_RADIUS, [...field, ...goal.solids]);
    p.set(next.x, next.y, next.z);
    return next.hit;
  }

  /** More raiders, closing in from all round. */
  function nextWave() {
    wave += 1;
    const count = sizes[wave];
    for (let n = 0; n < count; n++) {
      const angle = player.yaw + (n - (count - 1) / 2) * 1.1 + wave * 2;
      const at = player.node.position.add(new Vector3(Math.sin(angle) * 70, ((n % 3) - 1) * 10, Math.cos(angle) * 70));
      if (at.length() > FIELD_RADIUS) at.scaleInPlace(FIELD_RADIUS / at.length());
      enemies.push(spawnRaider(lineup[wave][n], enemies.length, at.x, at.y, at.z, angle + Math.PI));
    }
    playSfx("raidWarning");
    // A repair and a boost, a short flight ahead.
    const nose = heading(player.yaw, player.pitch);
    waveBonuses(wave).forEach((kind, n) => {
      const aside = n ? 7 : -7;
      const at = player.node.position.add(new Vector3(nose.x * 28 + Math.cos(player.yaw) * aside, nose.y * 28, nose.z * 28 - Math.sin(player.yaw) * aside));
      bonuses.spawn(kind === "speed" ? "power" : kind, at, 1.1);
    });
  }

  // ---- Main loop ----
  scene.onBeforeRenderObservable.add(() => {
    const dtMs = Math.min(50, engine.getDeltaTime());
    const dt = dtMs / 1000;
    const running = !paused && !ended;
    if (touch && centerMsg.isVisible) {
      centerMsg.fontSize = 14;
      centerMsg.widthInPixels = Math.min(680, innerWidth - 20);
      centerMsg.topInPixels = Math.max(136 - innerHeight / 2, -155);
    }
    pad?.tick(running && !document.hidden,dodgeCooldownMs,true);
    let thrust = 0;
    shieldMs = Math.max(0, shieldMs - dtMs);
    shield.isVisible = shieldMs > 0;
    shield.visibility = shieldMs / SHIELD_MS;
    if (running) {
      fireCooldownMs -= dtMs;
      dodgeMs -= dtMs;
      dodgeCooldownMs -= dtMs;
      rockCooldownMs -= dtMs;
      graceMs -= dtMs;
      if (graceMs <= 0) centerMsg.isVisible = false;
      health = Math.min(maxHealth, health + commander.regenPerSecond * dt);

      const turn = (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0) - (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) + (pad?.stick.x ?? 0);
      const climb = (keys["ArrowDown"] ? 1 : 0) - (keys["ArrowUp"] ? 1 : 0);
      if (turn || climb) steer(turn, climb, TURN_RATE * dt);
      const throttle = pad?.stick.y ?? 0;
      const gear = keys["KeyW"] || throttle > 0.4 ? BOOST_SPEED : keys["KeyS"] || throttle < -0.4 ? BRAKE_SPEED : CRUISE_SPEED;
      thrust = gear === BOOST_SPEED ? 1 : gear === BRAKE_SPEED ? 0.3 : 0.55;
      const speed = gear * hullStats.speed * (clung ? LEECH_SLOW + 0.2 : 1);
      keepInside(player, dt);
      if (advance(player, speed, dt) && rockCooldownMs <= 0) {
        rockCooldownMs = 700;
        damage(ROCK_DAMAGE);
      }
      if (firing) shoot();
      wing?.update(dt,player.yaw,player.pitch,graceMs > 0 ? [] : enemies);
      updateWear();

      if (graceMs <= 0 && wave < plan.waves - 1 && enemies.filter((e) => e.health > 0).length <= 1) nextWave();
      for (const kind of bonuses.update(dtMs, player.node.position, 4.5)) {
        if (kind === "heal") health = Math.min(maxHealth, health + HEAL_AMOUNT);
      }
      elapsedMs += dtMs;
      updateTurrets(dtMs);
      goal.update(dtMs, player.node.position);
      jammed = false;
      clung = false;
      for (const [index, enemy] of enemies.entries()) {
        if (enemy.health <= 0) continue;
        const foe = FOES[enemy.kind];
        // Every other raider goes after what the player is protecting.
        const rush = foe.kamikaze || foe.clings;
        const prey = index % 2 === 0 && !rush && goal.ward && goal.ward.health > 0 ? goal.ward.position : player.node.position;
        const towards = prey.subtract(enemy.node.position);
        const distance = towards.length();
        let course = Math.atan2(towards.x, towards.z);
        if (foe.hold) {
          // Backs off when too close, closes when too far and circles in between.
          if (distance < foe.hold[0]) course += Math.PI;
          else if (distance <= foe.hold[1]) course += (Math.PI / 2) * enemy.orbit;
        } else if (!rush && distance < 16) {
          // Closes in, then peels off instead of ramming.
          course += Math.PI;
        }
        const lastYaw = enemy.yaw;
        enemy.yaw = turnTowards(enemy.yaw, course, ENEMY_TURN_RATE * (rush ? 2 : 1) * dt);
        enemy.pitch = turnTowards(enemy.pitch, -Math.atan2(towards.y, Math.hypot(towards.x, towards.z)), ENEMY_TURN_RATE * dt);
        keepInside(enemy, dt);
        if (advance(enemy, graceMs > 0 ? foe.speed / 3 : foe.speed, dt)) enemy.yaw += 2 * dt;
        const turnRate = Math.sin(enemy.yaw - lastYaw) / Math.max(0.001, dt);
        const bank = -Math.max(-1, Math.min(1, turnRate)) * foe.bank;
        enemy.node.rotation.set(enemy.pitch, enemy.yaw, enemy.node.rotation.z + (bank - enemy.node.rotation.z) * (1 - Math.exp(-5 * dt)));

        if (foe.aura && enemy.aura) {
          enemy.aura.position.copyFrom(enemy.node.position);
          enemy.aura.rotation.y += dt * 0.8;
          if (Vector3.Distance(enemy.node.position, player.node.position) < foe.aura) jammed = true;
        }
        if (foe.kamikaze && graceMs <= 0 && Vector3.Distance(enemy.node.position, player.node.position) < 2.8) {
          damage(foe.damage);
          enemy.health = 0;
          destroy(enemy, false);
          continue;
        }

        if (foe.clings) {
          enemy.freeMs = Math.max(0, enemy.freeMs - dtMs);
          if (enemy.cling) {
            clung = true;
            // Rides on the hull and feeds on it until shot off or shaken by a dodge.
            enemy.node.position.copyFrom(player.node.position.add(new Vector3(0, 0.9, 0)));
            if (graceMs <= 0) {
              const drained = LEECH_DRAIN * dt * (context.damageFactor ?? 1);
              health -= drained;
              damageTaken += drained;
            }
            if (dodgeMs > 0) {
              enemy.cling = false;
              enemy.freeMs = LEECH_FREE_MS;
              enemy.yaw += Math.PI;
            }
            continue;
          }
          if (enemy.freeMs <= 0 && graceMs <= 0 && Vector3.Distance(enemy.node.position, player.node.position) < 3.2) {
            enemy.cling = true;
            showAlert("Une sangsue s'accroche ! Esquivez (Espace) ou tirez dessus.");
            continue;
          }
        }
        if (foe.launches) {
          enemy.launchMs -= dtMs;
          if (graceMs <= 0 && enemy.launchMs <= 0 && enemies.filter((e) => e.owner === enemy && e.health > 0).length < foe.launches.max) {
            enemy.launchMs = foe.launches.everyMs;
            const bay = heading(enemy.yaw, enemy.pitch);
            const at = enemy.node.position.add(new Vector3(bay.x, bay.y, bay.z).scale(3 * foe.scale));
            const child = spawnRaider(foe.launches.kind, enemies.length, at.x, at.y, at.z, enemy.yaw);
            child.owner = enemy;
            enemies.push(child);
            playSfx("raidWarning");
          }
        }

        enemy.nextShotMs -= dtMs;
        const nose = heading(enemy.yaw, enemy.pitch);
        const aim = towards.scale(1 / (distance || 1));
        const facing = aim.x * nose.x + aim.y * nose.y + aim.z * nose.z;
        const hidden = field.some((rock) => segmentHits(enemy.node.position, prey, rock, rock.radius));
        if (foe.mines) {
          if (graceMs <= 0 && enemy.nextShotMs <= 0 && distance < 120) {
            enemy.nextShotMs = foe.fireMs;
            dropMine(enemy.node.position.add(new Vector3(nose.x, nose.y, nose.z).scale(-3 * foe.scale)));
          }
        } else if (foe.fireMs) {
          const range = foe.range ?? ENEMY_FIRE_RANGE;
          // A sniper flashes white and sounds a warning just before it shoots.
          const charging = !!foe.charge && graceMs <= 0 && !hidden && distance < range && enemy.nextShotMs <= foe.charge;
          if (foe.charge) {
            enemy.marker.color = charging ? "#ffffff" : foe.marker;
            enemy.marker.thickness = charging ? 4 : 2;
            if (charging && !enemy.warned) playSfx("raidWarning");
            enemy.warned = charging;
          }
          const bursting = enemy.burstLeft > 0;
          if (graceMs <= 0 && enemy.nextShotMs <= 0 && distance < range && (bursting || (facing > 0.8 && !hidden))) {
            if (foe.burst && !bursting) enemy.burstLeft = foe.burst;
            if (foe.burst) enemy.burstLeft -= 1;
            enemy.nextShotMs = enemy.burstLeft > 0 ? 160 : foe.fireMs;
            addShot(enemy.node.position.add(aim.scale(1.8 * foe.scale)), aim, false, foe.damage, foe.shotSpeed);
          }
        }
        for (const point of enemy.hardpoints ?? []) {
          if (point.health <= 0) continue;
          point.nextShotMs -= dtMs;
          const at = hardpointAt(enemy, point);
          const toPlayer = player.node.position.subtract(at);
          const reach = toPlayer.length();
          if (graceMs > 0 || point.nextShotMs > 0 || reach > 80) continue;
          if (field.some((rock) => segmentHits(at, player.node.position, rock, rock.radius))) continue;
          point.nextShotMs = 2300;
          addShot(at, toPlayer.scale(1 / (reach || 1)), false, 7, 36);
        }
      }

      for (let n = mines.length - 1; n >= 0; n--) {
        const mine = mines[n];
        mine.ageMs += dtMs;
        mine.mesh.scaling.setAll(1 + 0.18 * Math.sin(mine.ageMs / 140));
        mine.mesh.rotation.y += dt;
        if (mine.ageMs > MINE_LIFE_MS) {
          mine.mesh.dispose();
          mines.splice(n, 1);
        } else if (mine.ageMs > MINE_ARM_MS && Vector3.Distance(mine.mesh.position, player.node.position) < 3.4) {
          damage(MINE_DAMAGE);
          popMine(mine);
        }
      }

      for (let i = shots.length - 1; i >= 0; i--) {
        const shot = shots[i];
        const from = shot.mesh.position.clone();
        shot.mesh.position.addInPlace(shot.velocity.scale(dt));
        shot.ttlMs -= dtMs;
        // Turrets first: they sit against the rock that would otherwise take the shot.
        const turret = shot.friendly ? liveTurrets().find((t) => segmentHits(from, shot.mesh.position, t.position, 2)) : undefined;
        if (turret) {
          turret.health -= LASER_DAMAGE * hullStats.damage * commander.damageFactor * bonuses.damageFactor();
          playSfx("hit");
          explosions.hit(shot.mesh.position);
          if (turret.health <= 0) {
            kills += 1;
            explosions.destroy(turret.position, enemyHull);
            turret.marker.dispose();
            turret.node.dispose();
            playSfx("explosion");
          }
        }
        let spent = !!turret || shot.ttlMs <= 0 || field.some((rock) => segmentHits(from, shot.mesh.position, rock, rock.radius));
        const mine = !spent && shot.friendly ? mines.find((m) => segmentHits(from, shot.mesh.position, m.mesh.position, 1.5)) : undefined;
        if (mine) {
          spent = true;
          popMine(mine);
        }
        // A dreadnought's gun turrets take the shot before its hull does.
        let turretHit: { enemy: Enemy; point: Hardpoint } | undefined;
        if (!spent && shot.friendly) {
          for (const enemy of enemies) {
            const point = enemy.health > 0 ? enemy.hardpoints?.find((p) => p.health > 0 && segmentHits(from, shot.mesh.position, hardpointAt(enemy, p), 2.2)) : undefined;
            if (point) turretHit = { enemy, point };
          }
        }
        if (turretHit) {
          spent = true;
          const { enemy, point } = turretHit;
          point.health -= LASER_DAMAGE * hullStats.damage * commander.damageFactor * bonuses.damageFactor();
          playSfx("hit");
          explosions.hit(shot.mesh.position);
          if (point.health <= 0) {
            explosions.destroy(hardpointAt(enemy, point), enemyHull);
            point.beacon.dispose();
            playSfx("explosion");
          }
        }
        if (!spent && shot.friendly) {
          const target = enemies.find((e) => e.health > 0 && segmentHits(from, shot.mesh.position, e.node.position, FOES[e.kind].hit * FOES[e.kind].scale));
          const mark = target ? undefined : aliveTargets().find((t) => segmentHits(from, shot.mesh.position, t.position, t.radius));
          if (mark) {
            spent = true;
            mark.hit(LASER_DAMAGE * hullStats.damage * commander.damageFactor * bonuses.damageFactor());
          }
          const faceNose = target ? heading(target.yaw, target.pitch) : undefined;
          const incoming = shot.velocity.normalizeToNew();
          if (target && FOES[target.kind].reflects && faceNose && incoming.x * faceNose.x + incoming.y * faceNose.y + incoming.z * faceNose.z < -REFLECT_CONE) {
            // Struck on the mirror: no damage.
            spent = true;
            playSfx("hit");
            explosions.hit(shot.mesh.position);
            if (!reflectHinted) {
              reflectHinted = true;
              showAlert("Bouclier réfléchissant : frappez par le flanc ou par l'arrière.");
            }
          } else if (target) {
            spent = true;
            const armored = target.hardpoints?.some((p) => p.health > 0) ? HARDPOINT_SHIELD : 1;
            target.health -= LASER_DAMAGE * hullStats.damage * commander.damageFactor * bonuses.damageFactor() * armored;
            playSfx("hit");
            explosions.hit(shot.mesh.position);
            if (target.health <= 0) destroy(target);
            else {
              const stage = damageStage(target.health / (plan.enemyHealth*FOES[target.kind].health));
              if (stage >= 2 && !target.smoke) {
                explosions.shedPlate(target.node.position,enemyHull);
                target.smoke = explosions.smoke(target.node.position);
              }
              if (stage === 3) target.fire ??= explosions.fire(target.node.position);
            }
          }
        } else if (!spent && segmentHits(from, shot.mesh.position, player.node.position, SHIP_RADIUS)) {
          spent = true;
          damage(shot.damage);
        } else if (!spent && goal.ward && goal.ward.health > 0 && segmentHits(from, shot.mesh.position, goal.ward.position, goal.ward.radius)) {
          spent = true;
          goal.ward.hit(shot.damage);
        }
        if (spent) {
          shot.mesh.dispose();
          shots.splice(i, 1);
        }
      }
    }

    hum.set(thrust);
    if (running) drive?.(dodgeMs > 0 ? 1 : thrust, dt);

    // Banks into turns and spins during a dodge.
    roll *= Math.max(0, 1 - dt * 3);
    const spin = dodgeMs > 0 ? (1 - dodgeMs / DODGE_MS) * Math.PI * 2 : 0;
    player.node.rotation.set(player.pitch, player.yaw, roll + spin);

    const nose = heading(player.yaw, player.pitch);
    const forward = new Vector3(nose.x, nose.y, nose.z);
    const up = new Vector3(Math.sin(player.pitch) * Math.sin(player.yaw), Math.cos(player.pitch), Math.sin(player.pitch) * Math.cos(player.yaw));
    camera.position.copyFrom(player.node.position.add(forward.scale(-9)).add(up.scale(2.4)));
    camera.rotation.set(player.pitch, player.yaw, 0);

    // Sights and the pointer to whoever is out of view.
    const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const onScreen = (point: Vector3) => {
      const projected = Vector3.Project(point, Matrix.Identity(), scene.getTransformMatrix(), viewport);
      return projected.z > 0 && projected.z < 1 && projected.x > 0 && projected.x < viewport.width && projected.y > 0 && projected.y < viewport.height;
    };
    crosshair.moveToVector3(player.node.position.add(forward.scale(60)), scene);
    const alive = enemies.filter((e) => e.health > 0);
    for (const enemy of alive) enemy.marker.isVisible = onScreen(enemy.node.position);
    // Points at whatever there is left to shoot, or failing that to protect.
    const wanted = [...alive.map((e) => e.node.position), ...aliveTargets().map((t) => t.position), ...(goal.ward && goal.ward.health > 0 ? [goal.ward.position] : [])];
    const lost = !ended && wanted.length > 0 && !wanted.some(onScreen);
    compass.isVisible = lost;
    if (lost) {
      const nearest = wanted.reduce((a, b) => (Vector3.DistanceSquared(a, player.node.position) < Vector3.DistanceSquared(b, player.node.position) ? a : b));
      const local = Vector3.TransformCoordinates(nearest, camera.getViewMatrix());
      const angle = Math.atan2(local.x, local.y);
      compass.leftInPixels = Math.sin(angle) * (touch?Math.min(220,innerWidth*.39):220);
      compass.topInPixels = -Math.cos(angle) * (touch?Math.min(220,innerHeight*.30):220);
      compass.rotation = angle;
    }

    boostCard.text.text = bonuses.status();
    boostCard.rect.isVisible = boostCard.text.text !== "";
    const extra = [goal.status(), jammed ? "Brouillage actif" : "", clung ? "Sangsue accrochée" : ""].filter(Boolean).join(" · ");
    const waves = plan.waves > 1 ? ` · Vague ${wave + 1}/${plan.waves}` : "";
    status.text.text = `Coque : ${Math.max(0, Math.ceil(health))}/${maxHealth} · Chasseurs ennemis : ${alive.length}${waves}${extra ? ` · ${extra}` : ""}`;
    status.text.color = health < maxHealth * 0.3 ? THEME.danger : THEME.text;
    dodgeCard.text.text = dodgeCooldownMs > 0 ? "Tonneau en recharge…" : touch ? "Tonneau prêt" : "Tonneau prêt (Espace)";
    dodgeCard.text.color = dodgeCooldownMs <= 0 ? THEME.gain : THEME.muted;
    const recharged = dodgeCooldownMs <= 0 ? 1 : 1 - dodgeCooldownMs / (DODGE_COOLDOWN_MS * commander.dashCooldownFactor);
    dodgeBar.widthInPixels = Math.max(0, (dodgeCard.rect.widthInPixels - 12) * recharged);
    dodgeBar.background = dodgeCooldownMs <= 0 ? THEME.gain : THEME.muted;
    hitFlash.alpha = Math.max(0, hitFlash.alpha - dtMs / 600);

    const outcome = health <= 0 ? false : goal.outcome(alive.length + totalFoes - sizes.slice(0, wave + 1).reduce((sum, n) => sum + n, 0));
    if (outcome !== null) finish(outcome);
  });

  return {
    scene,
    showAlert,
    dispose() {
      menu.close();
      window.clearTimeout(alertTimeout);
      hum.stop();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("blur", pause);
      canvas.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerlockchange", onLockChange);
      pad?.dispose();
      wing?.dispose();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      ui.dispose();
      pipeline?.dispose();
      glow.dispose();
      scene.dispose();
    },
  };
}
