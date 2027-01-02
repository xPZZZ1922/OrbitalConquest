import { GetForwardRay, PickWithRay } from "@babylonjs/core/Culling/ray";
import { interior } from "./interior";
import { machine } from "./vehicles";
import { invasion } from "./invasion";
import { outposts } from "./outposts";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import { Engine } from "@babylonjs/core/Engines/engine";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Scalar } from "@babylonjs/core/Maths/math.scalar";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { Scene } from "@babylonjs/core/scene";
// Side effects that register the features used below.
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/core/Layers/effectLayerSceneComponent";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";
import "@babylonjs/loaders/glTF/2.0";
import { SkyMaterial } from "@babylonjs/materials/sky/skyMaterial";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { Button } from "@babylonjs/gui/2D/controls/button";
import { Control } from "@babylonjs/gui/2D/controls/control";
import { Rectangle } from "@babylonjs/gui/2D/controls/rectangle";
import { StackPanel } from "@babylonjs/gui/2D/controls/stackPanel";
import { TextBlock } from "@babylonjs/gui/2D/controls/textBlock";
import type { IGameScene } from "../core/SceneManager";
import { playSfx } from "../core/AudioManager";
import { createCard, createIcon, THEME } from "../core/hudTheme";
import { createCharacter, createLook, type Character } from "./characters";
import { fitToScreen } from "../core/fitToScreen";
import { createTouchControls } from "./touchControls";
import { applyRealism } from "./realistic";
import { createWeather } from "./weather";
import { createBiomeTerrain } from "./biomeTerrain";
import { createBiomeParticles } from "./biomeParticles";
import { createWardrobe, SUITS } from "./astronaut";
import { flightSuit } from "./flightSuit";
import { fieldDrone } from "./fieldDrone";
import { createExplosions } from "./effects";
import { createPauseMenu } from "./pauseMenu";
import { createBonuses } from "./bonus";
import { createBriefing, savedLoadout } from "./arsenal";
import { Recap, recapLines } from "./recap";
import { PLASMA_SPLASH_DAMAGE, PLASMA_SPLASH_RADIUS, GRENADE_RADIUS, GRENADE_RANGE, inSpread, PRIMARIES, SECONDARIES, shotgunDamage } from "./weapons";
import { createWind } from "../core/AudioManager";
import { attachBlade, IMPACT_MS, SWING_MS } from "./blade";
import { isLowQuality, mouseSensitivity } from "../core/settings";
import {
  aimAssist, commanderStats, isCovered, planMission, pushOut, guardPost, roster, shielded,
  missionStars, parSeconds, withStarBonus, waveBonuses, waveSizes, HEAL_AMOUNT, interactionProgress, PICKUP_MS,
  DATA_POSITION, detectionRadius, EXTRACTION_RADIUS, INFILTRATION_POSTS, extractedData, guardSpotsPlayer,
  type MissionContext, type MissionResult, type BonusKind, type FoeKind,
} from "./missions";

interface Enemy {
  mesh: Mesh;
  body: Character;
  kind: FoeKind | "boss";
  size: number;
  nextShotMs: number;
  health: number;
  maxHealth: number;
  lastAttackTimeMs: number;
  /** Reinforcements and alerted guards pursue the player from anywhere. */
  alerted: boolean;
  patrolIndex?: number;
  /** Time into a sniper's aim or a bomber's fuse; negative while idle. */
  chargeMs: number;
  healthBar: Rectangle;
  healthFill: Rectangle;
}

const PLAYER_MOVE_SPEED = 6; // units/sec
const ENEMY_MOVE_SPEED = 2.5; // units/sec
const ENEMY_CHASE_RADIUS = 15;
const ENEMY_ATTACK_RADIUS = 2.5;
const ENEMY_ATTACK_DAMAGE = 8;
/** Between two blade swings, leaving time to strike back. */
const SWING_INTERVAL_MS = 1400;
/** Guards leave their post only for someone this close. */
const GUARD_RADIUS = 11;
/** An evacuation sends its waves on the clock, cleared or not. */
const SURVIVE_WAVE_MS = 15000;
const BOSS_REACH = 3.8;
/** The champion raises its blade slowly enough to be read. */
const BOSS_SWING_RATE = 0.6;
const BOSS_DEATH_MS = 3000;
const BOMBER_SPEED = 4.2;
const BOMBER_TRIGGER = 2.2;
const BOMBER_FUSE_MS = 800;
const BLAST_RADIUS = 3.5;
const BLAST_DAMAGE = 22;
const SNIPER_RANGE = 30;
const SNIPER_DISTANCE = 18;
const SNIPER_AIM_MS = 1400;
/** The aim stops following this long before the shot: the moment to step aside. */
const SNIPER_LOCK_MS = 450;
const SNIPER_REST_MS = 2800;
const SNIPER_DAMAGE = 24;
/** What a shield lets through. */
const SHIELD_LEAK = 0.15;
const SHOT_RANGE = 100;


const WALKER_RADIUS = 0.45;
const MOUSE_SENSITIVITY = 0.0025;
const TOUCH_SENSITIVITY = 0.006;
const CAMERA_DISTANCE_BEHIND = 7;
const CAMERA_HEIGHT = 3.2;
const MAX_PITCH = 1.2;
const MIN_PITCH = -0.9;
const START_PITCH = 0.2; // slightly downward, so the crosshair sits at enemy height
const PICKUP_RADIUS = 1.6;
const ARENA_HALF_SIZE = 38;
const RANGED_DISTANCE = 9; // ranged enemies hold this far from the player
const RANGED_SHOT_INTERVAL_MS = 2200;
const BOSS_CHARGE_EVERY_MS = 4500;
const BOSS_CHARGE_MS = 700;
const BOSS_CHARGE_SPEED = 13;
const BOSS_BLINK_EVERY_MS = 5000;
const BOSS_BLINK_DISTANCE = 11;
const BOSS_ATTACK_DAMAGE = 30;
const PROJECTILE_SPEED = 11; // slow enough to step aside
const PROJECTILE_DAMAGE = 9;
const PROJECTILE_HIT_RADIUS = 0.75;
const DASH_SPEED = 22;
const DASH_MS = 180;
const DASH_SAFE_MS = 350; // no damage during this window after a dodge
const DASH_COOLDOWN_MS = 1200;
/** Enemies hold still at first, long enough to look around and find cover. */
const GRACE_MS = 3000;
/** How long the view jolts and reddens after a hit. */
const SHAKE_MS = 280;
const FALL_SECONDS = 0.45;
const CORPSE_SECONDS = 1.8;

const SPACE_KIT_ROOT = "assets/space-kit/";

export function createMissionScene(
  engine: Engine,
  context: MissionContext,
  onMissionEnd: (result: MissionResult) => void
): IGameScene & { showAlert(message: string): void } {
  const plan = planMission(context);
  const { conditions } = plan;
  const kit=context.gear??0, vehicle=context.vehicle??0;
  const protection=(kit&1?.8:1)*[1,1,.76,.58][vehicle];
  const walkSpeed = PLAYER_MOVE_SPEED * (conditions?.walkSpeed ?? 1)*(kit&4?1.15:1)*[1,1.65,.82,1.05][vehicle];
  const dashSpeed = DASH_SPEED * (conditions?.dashDistance ?? 1);
  const projectileSpeed = PROJECTILE_SPEED * (conditions?.projectileSpeed ?? 1);
  const level = context.commanderLevel ?? 1;
  const commander = commanderStats(level);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  /** The light models and scenery: phones, and whoever asks for them. */
  const light = touch || isLowQuality();
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.03, 0.03, 0.07, 1);

  const canvas = engine.getRenderingCanvas() as HTMLCanvasElement;

  // ---- Sky + sun-direction lighting ----
  const sunPosition = new Vector3(120, 160, -90);
  const sunDirection = sunPosition.scale(-1).normalize();

  const ambientLight = new HemisphericLight("ambientLight", new Vector3(0.3, 1, 0.2), scene);
  ambientLight.intensity = 0.35;
  ambientLight.diffuse = new Color3(0.55, 0.65, 0.85);
  ambientLight.groundColor = new Color3(0.22, 0.16, 0.12);

  const sunLight = new DirectionalLight("sunLight", sunDirection, scene);
  sunLight.position = sunPosition.scale(0.5);
  sunLight.intensity = 1.6;
  sunLight.diffuse = new Color3(1, 0.93, 0.8);

  const shadowGenerator = new ShadowGenerator(1024, sunLight);
  shadowGenerator.useBlurExponentialShadowMap = true;
  shadowGenerator.blurKernel = 8;
  shadowGenerator.darkness = 0.25;

  const skyBox = MeshBuilder.CreateBox("skyBox", { size: 1000 }, scene);
  skyBox.infiniteDistance = true;
  skyBox.isPickable = false;
  const skyMaterial = new SkyMaterial("skyMaterial", scene);
  skyMaterial.backFaceCulling = false;
  skyMaterial.turbidity = plan.scenery.turbidity;
  skyMaterial.luminance = 1;
  skyMaterial.rayleigh = plan.scenery.rayleigh;
  skyMaterial.useSunPosition = true;
  skyMaterial.sunPosition = sunPosition;
  skyBox.material = skyMaterial;
  skyBox.applyFog = false;
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.014;
  scene.fogColor = new Color3(...plan.scenery.haze);

  // ---- Ground (procedural sandy/rock textures, tiled) ----
  const ground = MeshBuilder.CreateGround("ground", { width: 80, height: 80 }, scene);
  const groundMat = new StandardMaterial("groundMat", scene);

  const groundDiffuseTex = new DynamicTexture("groundDiffuseTex", 256, scene, true);
  {
    const ctx = groundDiffuseTex.getContext();
    ctx.fillStyle = plan.ground;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const dark = Math.random() < 0.5;
      const alpha = 0.12 + Math.random() * 0.25;
      ctx.fillStyle = dark ? `rgba(45,32,22,${alpha})` : `rgba(168,138,96,${alpha})`;
      const r = 0.6 + Math.random() * 2.2;
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2);
      ctx.fill();
    }
    groundDiffuseTex.update(false);
  }
  groundDiffuseTex.wrapU = Texture.WRAP_ADDRESSMODE;
  groundDiffuseTex.wrapV = Texture.WRAP_ADDRESSMODE;
  groundDiffuseTex.uScale = 14;
  groundDiffuseTex.vScale = 14;

  const groundBumpTex = new DynamicTexture("groundBumpTex", 256, scene, true);
  {
    const ctx = groundBumpTex.getContext();
    ctx.fillStyle = "rgb(128,128,128)";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      const v = 96 + Math.floor(Math.random() * 64);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      const r = 0.5 + Math.random() * 2.6;
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2);
      ctx.fill();
    }
    groundBumpTex.update(false);
  }
  groundBumpTex.wrapU = Texture.WRAP_ADDRESSMODE;
  groundBumpTex.wrapV = Texture.WRAP_ADDRESSMODE;
  groundBumpTex.uScale = 14;
  groundBumpTex.vScale = 14;

  groundMat.diffuseColor = Color3.White();
  groundMat.diffuseTexture = groundDiffuseTex;
  groundMat.bumpTexture = groundBumpTex;
  groundMat.specularColor = new Color3(0.06, 0.055, 0.05);
  groundMat.specularPower = 28;
  ground.material = groundMat;
  ground.receiveShadows = true;

  // ---- Cover / ruins obstacles (visual only) — low-poly glb props ----
  function placeImportedModel(root: AbstractMesh, x: number, z: number, desiredSize: number): void {
    root.computeWorldMatrix(true);
    const initialBounds = root.getHierarchyBoundingVectors(true);
    const extent = initialBounds.max.subtract(initialBounds.min);
    const largestDim = Math.max(extent.x, extent.y, extent.z, 0.001);
    const scaleFactor = desiredSize / largestDim;
    root.scaling.setAll(scaleFactor);
    root.computeWorldMatrix(true);
    const scaledBounds = root.getHierarchyBoundingVectors(true);
    root.position.set(x, -scaledBounds.min.y, z);
    root.getChildMeshes(true).forEach((child) => {
      child.receiveShadows = true;
      child.isPickable = false;
    });
    shadowGenerator.addShadowCaster(root, true);
  }

  const props = plan.scenery.props;
  // The photographic look, except in low quality.
  // Expeditions colour the rock after their planet.
  const tint = context.kind === "assault" ? undefined : plan.ground;
  const biome = conditions && context.biome;
  if (!light) applyRealism(scene, {
    ground, skyBox, ambient: ambientLight, sun: sunLight, shadows: shadowGenerator, props, tint,
    customHorizon: Boolean(biome),
  });
  else props.forEach((config, i) => {
    SceneLoader.ImportMeshAsync("", SPACE_KIT_ROOT, config.file, scene)
      .then((result) => {
        const root = result.meshes[0];
        root.name = `obstacle${i}`;
        placeImportedModel(root, config.x, config.z, config.size);
      })
      .catch((err) => {
        console.warn(`[MissionScene] failed to load obstacle model ${config.file}`, err);
      });
  });

  // Apply local weather after the high-quality renderer sets its own fog.
  if (biome) createBiomeTerrain(scene, biome, light);
  const weather = biome && conditions ? createWeather(biome, conditions.fogDensity) : null;
  const initialSun = sunLight.intensity;
  if (conditions) {
    scene.fogColor = new Color3(...conditions.haze);
    scene.fogDensity = conditions.fogDensity;
  }

  // ---- Player ----
  const playerBody = createCharacter(
    scene,
    "player",
    createLook(scene, "player", new Color3(0.15, 0.45, 0.75), new Color3(0.1, 0.85, 1.0)),
    true
  );
  const player = playerBody.hitbox;
  player.position.set(0, 1, 0);
  shadowGenerator.addShadowCaster(player, true);
  // Astronauts in every ground mission, except in low quality.
  const dress = light ? null : createWardrobe(scene, shadowGenerator);
  const loadout = savedLoadout(level);
  let slot: "primary" | "secondary" = "primary";
  dress?.(playerBody, SUITS.player, true, () => loadout[slot]);
  flightSuit(player);
  const drone = fieldDrone(player);

  const roll=machine(scene,player,vehicle);
  let playerHealth = commander.maxHealth;
  let yaw = 0;
  let pitch = START_PITCH;

  // ---- Camera (manually driven third-person) ----
  const camera = new FreeCamera("missionCamera", new Vector3(0, CAMERA_HEIGHT, -CAMERA_DISTANCE_BEHIND), scene);
  camera.minZ = 0.1;
  camera.fov = 1.0;
  scene.activeCamera = camera;
  const atmosphere = biome ? createBiomeParticles(scene, biome, light) : null;

  // ---- Post-processing: bloom, tonemapping/vignette, glow ----
  const pipeline = typeof scene.postProcessRenderPipelineManager?.addPipeline === "function" ? new DefaultRenderingPipeline("missionPipeline", true, scene, [camera]) : undefined;
  if (pipeline) {
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.65;
    pipeline.bloomWeight = 0.45;
    pipeline.bloomKernel = 48;
    pipeline.bloomScale = 0.5;
    pipeline.fxaaEnabled = true;
    pipeline.imageProcessing.contrast = 1.15;
    pipeline.imageProcessing.exposure = 1.05;
    pipeline.imageProcessing.toneMappingEnabled = true;
    pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    pipeline.imageProcessing.vignetteEnabled = true;
    pipeline.imageProcessing.vignetteWeight = 1.0;
    pipeline.imageProcessing.vignetteStretch = 0.4;
    pipeline.imageProcessing.vignetteColor = new Color4(0, 0, 0, 1);
  }

  const glowLayer = new GlowLayer("glowLayer", scene);
  glowLayer.intensity = 0.6;

  // ---- Enemies ----
  const meleeLook = createLook(scene, "melee", new Color3(0.45, 0.08, 0.08), new Color3(1.0, 0.25, 0.05));
  const rangedLook = createLook(scene, "ranged", new Color3(0.3, 0.1, 0.45), new Color3(0.85, 0.3, 1.0));
  const bossLook = createLook(scene, "boss", new Color3(0.22, 0.18, 0.16), new Color3(1.0, 0.75, 0.1));
  const looks = {
    melee: meleeLook,
    ranged: rangedLook,
    boss: bossLook,
    shield: createLook(scene, "shield", new Color3(0.1, 0.2, 0.55), new Color3(0.2, 0.5, 1)),
    bomber: createLook(scene, "bomber", new Color3(0.6, 0.3, 0.05), new Color3(1, 0.6, 0)),
    sniper: createLook(scene, "sniper", new Color3(0.08, 0.35, 0.18), new Color3(0.2, 1, 0.45)),
  };
  const shieldMaterial = new StandardMaterial("enemyShield", scene);
  shieldMaterial.emissiveColor = new Color3(0.15, 0.45, 0.9);
  shieldMaterial.disableLighting = true;
  shieldMaterial.alpha = 0.4;

  const enemyStartPositions: Array<[number, number]> = [
    [10, 0],
    [-10, 5],
    [0, 14],
    [-6, -9],
    [9, -6],
    [13, 11],
    [-14, 14],
    [15, -13],
    [-16, -5],
  ];
  const ui = AdvancedDynamicTexture.CreateFullscreenUI("MissionHUD", true, scene);
  fitToScreen(ui, scene);
  const sizes = waveSizes(plan.enemyCount, plan.waves);
  const kinds = roster(sizes, plan.rangedCount);
  const infiltration = plan.objective === "infiltration";
  const guardRadius = detectionRadius(context.stealthLevel);
  const pickupSpots: ReadonlyArray<readonly [number, number]> = infiltration ? [DATA_POSITION] : [[0, 9], [-11, -3], [11, -9], [-4, 15]];
  /** Where reinforcements come in from. */
  const entries: Array<[number, number]> = [[0, 24], [24, 0], [0, -24], [-24, 0], [17, 17], [-17, 17], [17, -17], [-17, -17]];
  function spawnEnemy(kind: Enemy["kind"], i: number, x: number, z: number): Enemy {
    const size = kind === "boss" ? (plan.boss?.size ?? 1) : 1;
    const look = looks[kind];
    const armed = kind === "ranged" || kind === "sniper";
    const body = createCharacter(scene, `enemy${i}`, look, armed);
    dress?.(body, SUITS[kind], armed);
    // After dressing, which hides the simple figure it finds.
    if (kind === "melee" || kind === "shield" || kind === "boss") attachBlade(scene, body, kind === "boss" ? 1.6 : 1);
    const mesh = body.hitbox;
    if (kind === "shield") {
      const plate = MeshBuilder.CreateBox(`enemy${i}-shield`, { width: 1.25, height: 1.5, depth: 0.08 }, scene);
      plate.position.set(-0.1, 0.05, 0.62);
      plate.material = shieldMaterial;
      plate.parent = mesh;
      plate.isPickable = false;
    }
    if (kind === "bomber") {
      const charge = MeshBuilder.CreateSphere(`enemy${i}-charge`, { diameter: 0.55, segments: 8 }, scene);
      charge.position.set(0, 0.35, -0.45);
      charge.material = looks.bomber.glow;
      charge.parent = mesh;
      charge.isPickable = false;
    }
    mesh.scaling.setAll(size);
    mesh.position.set(x, size, z);
    shadowGenerator.addShadowCaster(mesh, true);
    const health = kind === "boss" ? plan.bossHealth : kind === "bomber" ? Math.round(plan.enemyHealth / 2) : plan.enemyHealth;

    const healthBar = new Rectangle(`enemyBar${i}`);
    healthBar.widthInPixels = kind === "boss" ? 110 : 52;
    healthBar.heightInPixels = 7;
    healthBar.thickness = 1;
    healthBar.color = "#000000";
    healthBar.background = "#3a1414";
    healthBar.isHitTestVisible = false;
    ui.addControl(healthBar);
    healthBar.linkWithMesh(mesh);
    healthBar.linkOffsetY = kind === "boss" ? -105 : -60;

    const healthFill = new Rectangle(`enemyBarFill${i}`);
    healthFill.width = 1;
    healthFill.thickness = 0;
    healthFill.background = "#ff6a3a";
    healthFill.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    healthBar.addControl(healthFill);

    return { mesh, body, kind, size, chargeMs: -1, alerted: false, nextShotMs: 1200 + (i % 6) * 350, health, maxHealth: health, lastAttackTimeMs: 0, healthBar, healthFill };
  }
  // The first wave: guards at their posts around the objects, or spread over the field.
  const enemies = kinds.slice(0, sizes[0]).map((kind, i) => {
    if (infiltration) {
      const [x, z] = INFILTRATION_POSTS[i];
      return spawnEnemy(kind, i, x, z);
    }
    const [x, z] = plan.collectCount > 0 ? guardPost(pickupSpots[i % plan.collectCount], i) : enemyStartPositions[i];
    const guard = spawnEnemy(kind, i, x, z);
    if (plan.collectCount > 0) guard.patrolIndex = i;
    return guard;
  });
  let wave = 0;
  let spawned = sizes[0];
  let waveAgeMs = 0;
  // A champion comes with the last wave.
  if (plan.boss && plan.waves === 1) enemies.push(spawnEnemy("boss", enemies.length, 0, 18));
  let bossMoveMs = 0;
  let bossDeathMs = 0;
  let shieldExplained = false;
  const bonuses = createBonuses(scene, ui);
  const aims = new Map<Enemy, { to: Vector3; line: LinesMesh }>();
  const bossRing = MeshBuilder.CreateTorus("bossReach", { diameter: BOSS_REACH * 2, thickness: 0.12, tessellation: 48 }, scene);
  const ringMaterial = new StandardMaterial("bossReachMaterial", scene);
  ringMaterial.emissiveColor = new Color3(1, 0.2, 0.1);
  ringMaterial.disableLighting = true;
  bossRing.material = ringMaterial;
  bossRing.isPickable = false;
  bossRing.setEnabled(false);
  const detectionRings: Mesh[] = [];
  let alarmRaised = false;
  if (infiltration) {
    for (const enemy of enemies) {
      const ring = MeshBuilder.CreateTorus("detection", { diameter: guardRadius * 2, thickness: 0.09 }, scene);
      ring.position.set(enemy.mesh.position.x, 0.08, enemy.mesh.position.z);
      ring.material = ringMaterial;
      ring.isPickable = false;
      detectionRings.push(ring);
    }
    const exit = MeshBuilder.CreateTorus("extraction", { diameter: EXTRACTION_RADIUS * 2, thickness: 0.15 }, scene);
    const green = new StandardMaterial("extractionMaterial", scene);
    green.emissiveColor = new Color3(0.15, 1, 0.4);
    green.disableLighting = true;
    exit.material = green;
    exit.position.y = 0.08;
    exit.isPickable = false;
  }
  function raiseAlarm() {
    if (alarmRaised) return;
    alarmRaised = true;
    for (const ring of detectionRings) ring.dispose();
    for (const enemy of enemies) enemy.alerted = true;
    playSfx("raidWarning");
    showBanner("Alerte ! Les gardes vous poursuivent.");
  }
  const boostCard = createCard("boostCard", 300, 28, 14);
  boostCard.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  boostCard.topInPixels = -94;
  boostCard.isVisible = false;
  ui.addControl(boostCard);
  const boostText = new TextBlock("boostText", "");
  boostText.fontSize = 13;
  boostText.color = THEME.gain;
  boostCard.addControl(boostText);
  let reinforced = false;
  let bossAnnounced = false;

  // ---- Objective pickups ----
  const sabotage = plan.objective === "sabotage";
  const pickupMat = new StandardMaterial("pickupMat", scene);
  pickupMat.emissiveColor = sabotage ? new Color3(1, 0.08, 0.05) : new Color3(1.0, 0.85, 0.2);
  pickupMat.disableLighting = true;
  /** Time spent beside each object. */
  const taken = [0, 0, 0, 0];
  const pickups: Mesh[] = pickupSpots.slice(0, plan.collectCount).map(([x, z], i) => {
    const crate = sabotage
      ? MeshBuilder.CreateCylinder(`relay${i}`, { height: 1.6, diameterTop: 0.45, diameterBottom: 1, tessellation: 6 }, scene)
      : MeshBuilder.CreateBox(`pickup${i}`, { size: 0.8 }, scene);
    crate.position.set(x, 0.8, z);
    crate.material = pickupMat;
    crate.isPickable = false;
    return crate;
  });

  // ---- HUD ----
  const statusBar = createCard("statusBar", 640, 48, 24);
  statusBar.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  statusBar.topInPixels = 10;
  ui.addControl(statusBar);

  const statusRow = new StackPanel("statusRow");
  statusRow.isVertical = false;
  statusRow.width = "604px";
  statusRow.heightInPixels = 28;
  statusRow.spacing = 8;
  statusBar.addControl(statusRow);
  statusRow.addControl(createIcon("heart", THEME.danger, 22));

  const healthTrack = createCard("healthTrack", 150, 12, 6);
  healthTrack.background = "#3a1414";
  statusRow.addControl(healthTrack);
  const healthFill = new Rectangle("healthFill");
  healthFill.width = 1;
  healthFill.thickness = 0;
  healthFill.cornerRadius = 5;
  healthFill.background = THEME.danger;
  healthFill.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
  healthTrack.addControl(healthFill);

  const healthText = new TextBlock("healthText", `${playerHealth}`);
  healthText.color = THEME.text;
  healthText.fontSize = 15;
  healthText.widthInPixels = 36;
  statusRow.addControl(healthText);

  const objectiveText = new TextBlock("objectiveText");
  objectiveText.color = THEME.warning;
  objectiveText.fontSize = 15;
  objectiveText.widthInPixels = 360;
  statusRow.addControl(objectiveText);
  if(touch)scene.onBeforeRenderObservable.add(()=>{
    const width=Math.min(640,Math.max(180,innerWidth-220));
    const narrow=innerWidth<540;
    statusBar.widthInPixels=narrow?innerWidth-16:width;
    statusBar.topInPixels=narrow?62:10;
    statusRow.scaleX=statusRow.scaleY=1;
    statusRow.widthInPixels=statusBar.widthInPixels-12;
    healthTrack.widthInPixels=width<470?48:150;
    objectiveText.widthInPixels=statusRow.widthInPixels-healthTrack.widthInPixels-86;
    objectiveText.textWrapping=true;
    objectiveText.fontSize=13;
    statusRow.heightInPixels=42;
    weaponCard.topInPixels=narrow?116:68;
    alertCard.topInPixels=weaponCard.topInPixels+35;
    alertCard.widthInPixels=Math.min(460,innerWidth-16);
    for(const child of alertCard.children)child.scaleX=child.scaleY=1;
  });

  const dashCard = createCard("dashCard", 220, 32, 16);
  dashCard.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  dashCard.topInPixels = -16;
  ui.addControl(dashCard);
  const dashText = new TextBlock("dashText", "");
  dashText.fontSize = 13;
  dashCard.addControl(dashText);

  for (const [name, width, height] of [["crosshairH", 18, 2], ["crosshairV", 2, 18]] as const) {
    const bar = new Rectangle(name);
    bar.widthInPixels = width;
    bar.heightInPixels = height;
    bar.thickness = 0;
    bar.background = "#ffffff";
    bar.isHitTestVisible = false;
    ui.addControl(bar);
  }

  const centerMsg = new TextBlock("centerMsg");
  centerMsg.color = "white";
  centerMsg.fontSize = 22;
  // Read over enemies and scenery.
  centerMsg.outlineWidth = 4;
  centerMsg.outlineColor = "#000000";
  centerMsg.textWrapping = true;
  centerMsg.widthInPixels = 620;
  centerMsg.heightInPixels = conditions ? 196 : 150;
  centerMsg.topInPixels = -110;
  centerMsg.isHitTestVisible = false;
  const controlsHelp = touch
    ? "Manette à gauche : se déplacer · glisser à droite : viser"
    : "ZQSD / WASD : se déplacer · souris : viser\nClic : tirer · E : changer d'arme · Espace : esquiver · Échap : pause";
  centerMsg.text = `${context.planetName} : ${plan.briefing}\n${plan.boss ? `${plan.boss.name} : ${plan.boss.hint}
` : ""}Commandant niveau ${level} · ${touch ? "Touchez" : "Cliquez"} pour commencer.\n${controlsHelp}`;
  ui.addControl(centerMsg);
  if (touch) {
    // Narrow screen: wrap the briefing, and keep the bottom for the stick and buttons.
    centerMsg.widthInPixels = Math.min(620, ui.getSize().width - 24);
    centerMsg.heightInPixels = conditions ? 288 : 240;
    centerMsg.fontSize = 18;
    dashCard.isVisible = false;
  }

  // ---- Input state ----
  const keys: Record<string, boolean> = {};
  let missionEnded = false;
  let paused = true; // also true before the first click, so nothing attacks during the briefing
  let wasLocked = false;
  let survivedMs = 0;
  let patrolSeconds = 0;
  let graceMs = GRACE_MS;
  let tracer: Mesh | null = null;
  let tracerMs = 0;
  let dashMs = 0;
  let dashSafeMs = 0;
  let dashCooldownMs = 0;
  let shakeMs = 0;
  const effects = createExplosions(scene);

  const cooldowns = { primary: 0, secondary: 0 };
  /** Grenades in the air. */
  const grenades: Array<{ mesh: Mesh; from: Vector3; to: Vector3; ageMs: number }> = [];
  let kills = 0;
  let damageTaken = 0;
  let stepMs = 0;
  const wind = createWind();
  const dashDirection = Vector3.Zero();
  const projectiles: Array<{ mesh: Mesh; velocity: Vector3; ttlMs: number }> = [];

  function fireProjectile(enemy: Enemy, angleOffset: number) {
    enemy.body.fire?.();
    const origin = enemy.body.muzzle?.() ?? enemy.mesh.position.add(new Vector3(0, 0.3 * enemy.size, 0));
    const aim = player.position.subtract(origin);
    const angle = Math.atan2(aim.x, aim.z) + angleOffset;
    const flat = Math.hypot(aim.x, aim.z) || 1;
    const velocity = new Vector3(Math.sin(angle), aim.y / flat, Math.cos(angle)).scaleInPlace(projectileSpeed);
    const mesh = MeshBuilder.CreateSphere("projectile", { diameter: 0.35, segments: 6 }, scene);
    mesh.position.copyFrom(origin);
    mesh.material = enemy.kind === "boss" ? bossLook.glow : rangedLook.glow;
    mesh.isPickable = false;
    projectiles.push({ mesh, velocity, ttlMs: 4000 });
  }

  function damagePlayer(amount: number) {
    if (dashSafeMs > 0) return;
    playerHealth -= amount * protection * (context.damageFactor ?? 1);
    damageTaken += amount * protection * (context.damageFactor ?? 1);
    playSfx("hurt");
    shakeMs = SHAKE_MS;
  }

  function pause() {
    if (paused || missionEnded) return;
    paused = true;
    centerMsg.isVisible = false;
    menu.open();
  }

  function resume() {
    if (missionEnded) return;
    paused = false;
    menu.close();
    arsenal?.close();
    arsenal = null;
    centerMsg.isVisible = false;
  }
  const menu = createPauseMenu({
    resume() {
      resume();
      if (!touch) lockPointer();
    },
    abandon() {
      menu.close();
      endMission(false);
    },
  });
  let deck: Scene | undefined;
  function visitArmory(back: () => void) {
    deck = interior(engine, undefined, "armory", () => {
      deck = undefined;
      Object.assign(loadout, savedLoadout(level));
      back();
    }, level);
  }
  let arsenal: { close(): void } | null = createBriefing(visitArmory, loadout, `${plan.briefing}\n${plan.boss ? `${plan.boss.name} : ${plan.boss.hint}\n` : ""}${controlsHelp}`, () => {
    if (!touch) lockPointer();
    resume();
    if (plan.boss && !bossAnnounced) playSfx("bossIntro");
    bossAnnounced = true;
  });

  centerMsg.isVisible = false;

  function showEndScreen(result: MissionResult, recap: Recap) {
    const backdrop = new Rectangle("endBackdrop");
    backdrop.thickness = 0;
    backdrop.background = "rgba(0,0,0,0.72)";
    backdrop.isPointerBlocker = true;
    ui.addControl(backdrop);

    const stack = new StackPanel("endStack");
    stack.spacing = 14;
    backdrop.addControl(stack);

    const addLine = (text: string, color: string, size: number) => {
      const line = new TextBlock(`end-${size}`, text);
      line.color = color;
      line.fontSize = size;
      line.height = `${size + 14}px`;
      stack.addControl(line);
    };
    addLine(result.success ? "MISSION RÉUSSIE" : "MISSION ÉCHOUÉE", result.success ? "#4ae2a0" : "#e24a4a", 34);
    for (const [text, color, size] of recapLines(recap)) addLine(text, color, size);
    const { minerals, energy, tools } = result.reward;
    addLine(
      result.success ? `Butin : +${minerals} minerais · +${energy} énergie · +${tools} outils` : "Aucun butin cette fois.",
      "#c9d6e8",
      18
    );

    const back = Button.CreateSimpleButton("endBackButton", "Retour à la carte");
    back.width = "220px";
    back.height = "46px";
    back.color = "white";
    back.background = "#2a4a6f";
    back.cornerRadius = 6;
    // Deferred: the caller disposes this scene, which must not happen while it is still in use.
    back.onPointerUpObservable.addOnce(() => setTimeout(() => onMissionEnd(result), 0));
    stack.addControl(back);
  }

  function endMission(success: boolean) {
    if (missionEnded) return;
    missionEnded = true;
    pad?.dispose();
    centerMsg.isVisible = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    playSfx(success ? "victory" : "defeat");
    const seconds = survivedMs / 1000;
    const stars = missionStars(success, Math.max(0, playerHealth) / commander.maxHealth, seconds, parSeconds(plan));
    showEndScreen(
      { success, reward: success ? withStarBonus(plan.reward, stars) : { minerals: 0, energy: 0, tools: 0 } },
      { stars, seconds, kills, damage: damageTaken }
    );
  }

  function dash() {
    if (paused || missionEnded || dashCooldownMs > 0) return;
    dashMs = DASH_MS;
    dashSafeMs = DASH_SAFE_MS;
    dashCooldownMs = DASH_COOLDOWN_MS * commander.dashCooldownFactor;
    dashDirection.setAll(0); // filled from the movement input on the next frame
    playSfx("click");
  }
  const switchWeapon = () => (slot = slot === "primary" ? "secondary" : "primary");

  const onKeyDown = (e: KeyboardEvent) => {
    if (arsenal) return;
    keys[e.code] = true;
    if (e.key === "Escape") pause();
    if (e.code === "KeyE") switchWeapon();
    if (e.code === "Digit1") slot = "primary";
    if (e.code === "Digit2") slot = "secondary";
    if (e.code === "Space") {
      e.preventDefault();
      dash();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.code] = false;
  };

  const onMouseMove = (e: MouseEvent) => {
    if (paused || document.pointerLockElement !== canvas) return;
    const sensitivity = MOUSE_SENSITIVITY * mouseSensitivity();
    yaw += e.movementX * sensitivity;
    pitch = Scalar.Clamp(pitch + e.movementY * sensitivity, MIN_PITCH, MAX_PITCH);
  };

  function lockPointer() {
    // Embedded browsers can refuse pointer lock; the mission stays playable without mouse look.
    if (document.pointerLockElement !== canvas) {
      Promise.resolve(canvas.requestPointerLock() as unknown).catch(() => {});
    }
  }

  // pointerdown, not click: the click that pressed "Launch Mission" would otherwise land here.
  const onCanvasPointerDown = () => {
    if (arsenal || missionEnded) return;
    if (!touch) lockPointer();
    if (paused) {
      resume();
      if (plan.boss && !bossAnnounced) playSfx("bossIntro");
      bossAnnounced = true;
      return;
    }
    // On a touch screen a finger on the view aims; the fire button shoots.
    if (!touch) fireShot();
  };

  // The browser swallows Escape while the pointer is locked, so losing the lock means "pause".
  const onPointerLockChange = () => {
    const locked = document.pointerLockElement === canvas;
    if (wasLocked && !locked) pause();
    wasLocked = locked;
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("blur", pause);
  document.addEventListener("pointerlockchange", onPointerLockChange);
  canvas.addEventListener("pointerdown", onCanvasPointerDown);

  const pad = touch
    ? createTouchControls(canvas, {
        look(dx, dy) {
          if (paused) return;
          yaw += dx * TOUCH_SENSITIVITY;
          pitch = Scalar.Clamp(pitch + dy * TOUCH_SENSITIVITY, MIN_PITCH, MAX_PITCH);
        },
        fire: () => {
          if (!paused && !missionEnded) fireShot();
        },
        dash: () => dash(),
        switchWeapon: () => switchWeapon(),
        pause,
      })
    : null;

  /** What sets each leader's champion apart. */
  function moveBoss(enemy: Enemy, towards: Vector3, distance: number, dtMs: number) {
    const boss = plan.boss;
    if (!boss) return;
    if (!reinforced && boss.reinforcements > 0 && enemy.health <= enemy.maxHealth / 2) {
      reinforced = true;
      for (let n = 0; n < boss.reinforcements; n++) {
        const side = n % 2 === 0 ? 5 : -5;
        enemies.push(spawnEnemy("melee", enemies.length, enemy.mesh.position.x + side, enemy.mesh.position.z));
      }
      showBanner("Des renforts arrivent !");
      playSfx("raidWarning");
    }
    bossMoveMs += dtMs;
    const at = enemy.mesh.position;
    if (boss.move === "charge") {
      // The last part of each cycle is the rush; reaching the player ends it.
      if (bossMoveMs < BOSS_CHARGE_EVERY_MS) return;
      if (distance <= ENEMY_ATTACK_RADIUS || bossMoveMs >= BOSS_CHARGE_EVERY_MS + BOSS_CHARGE_MS) {
        bossMoveMs = 0;
        return;
      }
      if (bossMoveMs - dtMs < BOSS_CHARGE_EVERY_MS) playSfx("bossCharge");
      at.addInPlace(towards.scale((BOSS_CHARGE_SPEED * dtMs) / 1000));
    } else if (boss.move === "blink" && bossMoveMs >= BOSS_BLINK_EVERY_MS) {
      bossMoveMs = 0;
      playSfx("blink");
      const angle = Math.random() * Math.PI * 2;
      at.x = Scalar.Clamp(player.position.x + Math.cos(angle) * BOSS_BLINK_DISTANCE, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
      at.z = Scalar.Clamp(player.position.z + Math.sin(angle) * BOSS_BLINK_DISTANCE, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
    } else return;
    const free = pushOut(at.x, at.z, WALKER_RADIUS * enemy.size, props);
    at.x = free.x;
    at.z = free.z;
  }

  function hurt(enemy: Enemy, amount: number, piercing = false) {
    if (enemy.health <= 0) return;
    if (amount > 0) enemy.alerted = true;
    // A shield takes most of a rifle shot from the front; the plasma goes round it.
    if (enemy.kind === "shield" && !piercing && shielded(enemy.mesh.rotation.y, enemy.mesh.position, player.position)) {
      amount *= SHIELD_LEAK;
      if (!shieldExplained) showBanner("Bouclier : contournez-le ou utilisez le plasma.");
      shieldExplained = true;
    }
    enemy.health -= amount * commander.damageFactor * bonuses.damageFactor()*(kit&2?1.2:1)*(kit&8?1.1:1)*(vehicle===2?1.45:1);
    if (enemy.health <= 0) kills += 1;
    playSfx(enemy.health <= 0 ? "enemyDown" : "hit");
    enemy.healthFill.width = Math.max(0, enemy.health / enemy.maxHealth);
    // Where the shot lands, and the jolt it gives.
    const away = enemy.mesh.position.subtract(player.position);
    away.y = 0;
    away.normalize();
    effects.hit(enemy.mesh.position.add(new Vector3(0, 0.35 * enemy.size, 0)).subtract(away.scale(0.35)), 0.17, 4);
    const knock = enemy.kind === "boss" ? 0.08 : 0.28;
    const pushed = pushOut(enemy.mesh.position.x + away.x * knock, enemy.mesh.position.z + away.z * knock, WALKER_RADIUS * enemy.size, props);
    enemy.mesh.position.x = pushed.x;
    enemy.mesh.position.z = pushed.z;
    if (enemy.health <= 0) {
      clearAim(enemy);
      if (enemy.kind === "bomber") return explode(enemy);
      enemy.healthBar.dispose();
      if (enemy.kind === "boss") championFalls(enemy);
      fall(enemy, away);
    } else {
      enemy.mesh.scaling.setAll(enemy.size * 1.15); // eased back in the main loop as a hit flinch
    }
  }

  /** The dead topple over backwards, lie a moment, then sink into the ground. */
  function fall(enemy: Enemy, away: Vector3) {
    const { mesh, body, size } = enemy;
    body.animate(0, false);
    mesh.isPickable = false;
    mesh.scaling.setAll(size);
    for (const child of mesh.getChildMeshes()) if (child.name.endsWith("-ring") || child.name.endsWith("-shield")) child.setEnabled(false);
    const lasts = enemy.kind === "boss" ? BOSS_DEATH_MS / 1000 : CORPSE_SECONDS;
    const falls = enemy.kind === "boss" ? FALL_SECONDS * 3 : FALL_SECONDS;
    // Facing the shooter, so that backwards is away from them.
    mesh.rotation.y = Math.atan2(-away.x, -away.z);
    let age = 0;
    const observer = scene.onBeforeRenderObservable.add(() => {
      age += scene.getEngine().getDeltaTime() / 1000;
      const tipped = Math.min(1, age / falls) ** 2;
      mesh.rotation.x = (-Math.PI / 2) * tipped;
      mesh.position.y = size * (1 - 0.75 * tipped) - Math.max(0, age - lasts + 0.5) * 1.2 * size;
      if (age < lasts) return;
      scene.onBeforeRenderObservable.remove(observer);
      mesh.dispose();
    });
  }

  const bolt = (name: string, color: Color3) => {
    const material = new StandardMaterial(name, scene);
    material.emissiveColor = color;
    material.disableLighting = true;
    return material;
  };
  const rifleBolt = bolt("rifleBolt", new Color3(0.4, 0.95, 1));
  const plasmaBolt = bolt("plasmaBolt", new Color3(0.5, 1, 0.5));
  const blastMat = new StandardMaterial("blastMat", scene);
  blastMat.emissiveColor = new Color3(0.5, 1, 0.5);
  blastMat.disableLighting = true;
  blastMat.alpha = 0.45;
  let blast: Mesh | null = null;
  let blastMs = 0;

  function throwGrenade() {
    const from = player.position.add(new Vector3(0, 0.8, 0));
    // As far as the enemy in the sights, or else a medium throw.
    const ahead = enemies
      .filter((en) => en.health > 0)
      .map((en) => ({ en, d: Math.hypot(en.mesh.position.x - player.position.x, en.mesh.position.z - player.position.z) }))
      .filter(({ en, d }) => d <= GRENADE_RANGE && Math.cos(Math.atan2(en.mesh.position.x - player.position.x, en.mesh.position.z - player.position.z) - yaw) > 0.94)
      .sort((a, b) => a.d - b.d)[0];
    const reach = ahead?.d ?? 12;
    const to = new Vector3(player.position.x + Math.sin(yaw) * reach, 0.3, player.position.z + Math.cos(yaw) * reach);
    const mesh = MeshBuilder.CreateSphere("grenade", { diameter: 0.35, segments: 8 }, scene);
    mesh.material = plasmaBolt;
    mesh.isPickable = false;
    mesh.position.copyFrom(from);
    grenades.push({ mesh, from, to, ageMs: 0 });
  }

  function burst(at: Vector3) {
    effects.hit(at, 1.4, 10);
    playSfx("explosion");
    for (const other of enemies) {
      if (other.health > 0 && Math.hypot(other.mesh.position.x - at.x, other.mesh.position.z - at.z) <= GRENADE_RADIUS * commander.splashFactor) {
        hurt(other, SECONDARIES.grenade.damage, true);
      }
    }
  }

  function fireShot() {
    if (cooldowns[slot] > 0) return;
    if (infiltration) raiseAlarm();
    const chosen = slot === "primary" ? PRIMARIES[loadout.primary] : SECONDARIES[loadout.secondary];
    cooldowns[slot] = chosen.cooldownMs * (conditions?.weaponCooldown ?? 1);
    if (slot === "secondary" && loadout.secondary === "grenade") {
      playerBody.fire?.();
      playSfx("click");
      return throwGrenade();
    }
    const plasma = slot === "secondary";
    const heavy = plasma || loadout.primary === "marksman";
    const ray = GetForwardRay(camera, SHOT_RANGE);
    const pick = PickWithRay(scene, ray, (mesh) => enemies.some((en) => en.mesh === mesh));
    const exposed = enemies.filter((en) => en.health > 0 && !isCovered(player.position, en.mesh.position, props));
    if (!plasma && loadout.primary === "shotgun") {
      playerBody.fire?.();
      playSfx("plasma");
      effects.hit(player.position.add(new Vector3(Math.sin(yaw) * 1.5, 0.5, Math.cos(yaw) * 1.5)), 0.5, 14);
      for (const en of exposed) {
        if (inSpread(player.position, yaw, en.mesh.position)) {
          hurt(en, shotgunDamage(Math.hypot(en.mesh.position.x - player.position.x, en.mesh.position.z - player.position.z)));
        }
      }
      return;
    }
    let target = exposed.find((en) => en.mesh === pick?.pickedMesh);
    let impact = pick?.pickedPoint ?? ray.origin.add(ray.direction.scale(30));
    if (!target) {
      // A near miss still hits: close enemies would otherwise require aiming at the ground.
      const index = aimAssist(ray.origin, ray.direction, player.position, exposed.map((en) => en.mesh.position), SHOT_RANGE);
      if (index >= 0) {
        target = exposed[index];
        impact = target.mesh.position.clone();
      }
    }

    tracer?.dispose();
    playerBody.fire?.();
    const from = playerBody.muzzle?.();
    if (from) {
      // With a modelled blaster the shot is a bolt of light leaving its muzzle.
      tracer = MeshBuilder.CreateTube("tracer", { path: [from, impact], radius: heavy ? 0.07 : 0.035, tessellation: 6 }, scene);
      tracer.material = plasma ? plasmaBolt : rifleBolt;
    } else {
      const line = MeshBuilder.CreateLines("tracer", { points: [player.position.add(new Vector3(0, 0.6, 0)), impact] }, scene);
      line.color = plasma ? new Color3(0.5, 1, 0.5) : new Color3(0.4, 0.95, 1);
      tracer = line;
    }
    tracer.isPickable = false;
    tracerMs = 90;
    playSfx(plasma ? "plasma" : "shot");

    if (!plasma) {
      if (target) hurt(target, PRIMARIES[loadout.primary].damage, loadout.primary === "marksman");
      return;
    }
    blast?.dispose();
    blast = MeshBuilder.CreateSphere("blast", { diameter: PLASMA_SPLASH_RADIUS * commander.splashFactor * 2, segments: 10 }, scene);
    blast.position.copyFrom(impact);
    blast.material = blastMat;
    blast.isPickable = false;
    blastMs = 130;
    const centre = impact.clone();
    if (target) hurt(target, SECONDARIES.plasma.damage, true);
    for (const other of enemies) {
      if (other !== target && other.health > 0 && Vector3.Distance(other.mesh.position, centre) <= PLASMA_SPLASH_RADIUS * commander.splashFactor) {
        hurt(other, PLASMA_SPLASH_DAMAGE, true);
      }
    }
  }

  const weaponCard = createCard("weaponCard", 260, 32, 16);
  weaponCard.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
  weaponCard.topInPixels = -54;
  ui.addControl(weaponCard);
  if (touch) {
    weaponCard.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
    weaponCard.topInPixels = 108;
  }
  const weaponText = new TextBlock("weaponText", "");
  weaponText.fontSize = 13;
  weaponCard.addControl(weaponText);

  const alertCard = createCard("alertCard", 460, 36, 18);
  alertCard.color = THEME.danger;
  alertCard.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
  alertCard.topInPixels = 66;
  alertCard.isVisible = false;
  const alertText = new TextBlock("alertText", "");
  alertText.color = THEME.text;
  alertText.fontSize = 13;
  alertText.textWrapping = true;
  alertCard.addControl(alertText);
  ui.addControl(alertCard);
  let alertTimeout: number | undefined;
  function showAlert(message: string) {
    showBanner(`Sur la carte : ${message}`);
  }
  function showBanner(message: string) {
    alertText.text = message;
    alertCard.isVisible = true;
    window.clearTimeout(alertTimeout);
    alertTimeout = window.setTimeout(() => (alertCard.isVisible = false), 6000);
  }

  function nextWave() {
    wave += 1;
    waveAgeMs = 0;
    // Farthest from the player first, so nobody appears in their face.
    const away = ([x, z]: [number, number]) => Math.hypot(x - player.position.x, z - player.position.z);
    const doors = [...entries].sort((a, b) => away(b) - away(a));
    for (let n = 0; n < sizes[wave]; n++) {
      const [x, z] = doors[n % doors.length];
      const enemy = spawnEnemy(kinds[spawned], spawned + 10 * wave, x, z);
      enemy.alerted = true;
      enemies.push(enemy);
      spawned += 1;
    }
    if (plan.boss && wave === plan.waves - 1) {
      const champion = spawnEnemy("boss", 90, doors[0][0], doors[0][1]);
      champion.alerted = true;
      enemies.push(champion);
      playSfx("bossIntro");
    } else playSfx("raidWarning");
    showBanner("Des renforts arrivent !");
    waveBonuses(wave).forEach((kind, n) => dropBonus(kind, n ? 3.5 : -3.5));
  }

  /** Leaves a pickup a few steps ahead of the player, clear of the props. */
  function dropBonus(kind: BonusKind, aside: number) {
    const x = player.position.x + Math.sin(yaw) * 5 + Math.cos(yaw) * aside;
    const z = player.position.z + Math.cos(yaw) * 5 - Math.sin(yaw) * aside;
    const free = pushOut(Scalar.Clamp(x, -20, 20), Scalar.Clamp(z, -20, 20), 1, props);
    bonuses.spawn(kind, new Vector3(free.x, 0.9, free.z), 0.35);
  }

  /** A bomber goes off, for whoever stands close: the player and its own side. */
  function explode(bomber: Enemy) {
    const at = bomber.mesh.position.clone();
    // Counted here when it goes off by itself; a shot one was already counted.
    if (bomber.health > 0) kills += 1;
    bomber.health = 0;
    bomber.healthBar.dispose();
    bomber.mesh.dispose();
    effects.destroy(at, meleeLook.armor);
    playSfx("explosion");
    if (Math.hypot(at.x - player.position.x, at.z - player.position.z) <= BLAST_RADIUS) damagePlayer(BLAST_DAMAGE);
    for (const other of enemies) {
      if (other.health > 0 && Vector3.Distance(other.mesh.position, at) <= BLAST_RADIUS) hurt(other, 40, true);
    }
  }

  /** The champion's end: it takes its time, and the mission waits for it. */
  function championFalls(champion: Enemy) {
    bossDeathMs = BOSS_DEATH_MS;
    bossRing.setEnabled(false);
    for (const shot of projectiles.splice(0)) shot.mesh.dispose();
    showBanner(`${plan.boss!.name} est vaincu !`);
    const at = champion.mesh.position.clone();
    for (let n = 0; n < 5; n++) {
      window.setTimeout(() => {
        if (scene.isDisposed) return;
        const spot = at.add(new Vector3(Math.sin(n * 2.4) * 1.2, 0.3 + (n % 3) * 0.6, Math.cos(n * 2.4) * 1.2));
        effects.hit(spot, 1.2, 8);
        shakeMs = SHAKE_MS;
        playSfx(n === 4 ? "explosion" : "enemyDown");
        if (n === 4) effects.destroy(at, bossLook.armor);
      }, n * 450);
    }
  }

  /** How far the player stands from a sniper's line of fire. */
  const offLine = (from: Vector3, to: Vector3) => {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const t = Math.max(0, ((player.position.x - from.x) * dx + (player.position.z - from.z) * dz) / (dx * dx + dz * dz || 1));
    return Math.hypot(from.x + dx * t - player.position.x, from.z + dz * t - player.position.z);
  };

  /** A sniper aims with a visible line, holds still on a point, then fires along it. */
  function snipe(enemy: Enemy, covered: boolean, distance: number, dtMs: number) {
    let aim = aims.get(enemy);
    if (enemy.chargeMs < 0) {
      if (covered || distance > SNIPER_RANGE || (enemy.nextShotMs -= dtMs) > 0) return;
      enemy.chargeMs = 0;
      playSfx("sniper");
    }
    enemy.chargeMs += dtMs;
    const from = enemy.mesh.position.add(new Vector3(0, 0.4, 0));
    if (!aim) {
      aim = { to: player.position.clone(), line: MeshBuilder.CreateLines("aim", { points: [from, player.position], updatable: true }, scene) };
      aim.line.color = new Color3(0.2, 1, 0.4);
      aim.line.isPickable = false;
      aims.set(enemy, aim);
    }
    const locked = enemy.chargeMs >= SNIPER_AIM_MS - SNIPER_LOCK_MS;
    if (!locked) aim.to.copyFrom(player.position);
    else aim.line.color.set(1, 0.2, 0.15);
    // Drawn past the point aimed at, so stepping back doesn't help.
    const end = from.add(aim.to.subtract(from).scale(1.6));
    MeshBuilder.CreateLines("aim", { points: [from, end], instance: aim.line });
    if (enemy.chargeMs < SNIPER_AIM_MS) return;
    enemy.body.fire?.();
    playSfx("plasma");
    if (!covered && offLine(from, aim.to) < 0.9) damagePlayer(SNIPER_DAMAGE);
    clearAim(enemy);
    enemy.nextShotMs = SNIPER_REST_MS;
  }

  function clearAim(enemy: Enemy) {
    aims.get(enemy)?.line.dispose();
    aims.delete(enemy);
    enemy.chargeMs = -1;
  }

  // ---- Main loop ----

  // ---- Main loop ----
  scene.onBeforeRenderObservable.add(() => {
    const dtMs = scene.getEngine().getDeltaTime();
    const dt = dtMs / 1000;
    const still = paused || missionEnded;
    pad?.tick(!still && !document.hidden,dashCooldownMs,slot==="primary"||loadout.secondary!=="grenade");
    const climate = weather?.(still ? 0 : Math.min(dt, 0.1));
    if (climate) {
      scene.fogDensity = climate.fog;
      sunLight.intensity = initialSun * climate.sunlight;
      atmosphere?.update(climate.intensity, still);
    }
    wind.set(still ? 0 : climate?.wind ?? 1);
    if (missionEnded) return;
    const nowMs = performance.now();

    if (tracer && (tracerMs -= dtMs) <= 0) {
      tracer.dispose();
      tracer = null;
    }

    // Player facing
    player.rotation.y = yaw;

    // Movement relative to current facing
    const forward = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = Vector3.Zero();
    // e.code is the physical key, so KeyW/KeyA already mean Z/Q on an AZERTY keyboard.
    if (keys["KeyW"]) move.addInPlace(forward);
    if (keys["KeyS"]) move.subtractInPlace(forward);
    if (keys["KeyD"]) move.addInPlace(right);
    if (keys["KeyA"]) move.subtractInPlace(right);
    if (pad) move.addInPlace(forward.scale(pad.stick.y)).addInPlace(right.scale(pad.stick.x));
    const walking = !paused && move.lengthSquared() > 0;
    if (walking) move.normalize();
    playerBody.animate(dt, walking && vehicle!==1 && vehicle!==2);
    if(walking&&!paused)roll(dt*walkSpeed);
    if (!paused) {
      playerHealth = Math.min(commander.maxHealth, playerHealth + commander.regenPerSecond * dt);
      dashCooldownMs -= dtMs;
      cooldowns.primary -= dtMs;
      cooldowns.secondary -= dtMs;
      for (let i = grenades.length - 1; i >= 0; i--) {
        const grenade = grenades[i];
        grenade.ageMs += dtMs;
        const t = Math.min(1, grenade.ageMs / 700);
        Vector3.LerpToRef(grenade.from, grenade.to, t, grenade.mesh.position);
        grenade.mesh.position.y += Math.sin(t * Math.PI) * 3;
        if (t < 1) continue;
        grenade.mesh.dispose();
        grenades.splice(i, 1);
        burst(grenade.to);
      }
      if (walking && (stepMs -= dtMs) <= 0) {
        stepMs = 320;
        playSfx("step");
      }
      if (blast && (blastMs -= dtMs) <= 0) {
        blast.dispose();
        blast = null;
      }
      dashSafeMs -= dtMs;
      if (dashMs > 0) {
        // Dodges along the movement keys, or straight back when standing still.
        if (dashDirection.lengthSquared() === 0) dashDirection.copyFrom(walking ? move : forward.scale(-1));
        player.position.addInPlace(dashDirection.scale(dashSpeed * (Math.min(dtMs, dashMs) / 1000)));
        dashMs -= dtMs;
      } else if (walking) {
        player.position.addInPlace(move.scale(walkSpeed * bonuses.speedFactor() * dt));
      }
      const free = pushOut(player.position.x, player.position.z, WALKER_RADIUS, props);
      player.position.x = Scalar.Clamp(free.x, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
      player.position.z = Scalar.Clamp(free.z, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
    }

    // Camera follow (behind + above player, looking where yaw/pitch point)
    const behindOffset = forward.scale(-CAMERA_DISTANCE_BEHIND);
    camera.position.set(
      player.position.x + behindOffset.x,
      player.position.y + CAMERA_HEIGHT,
      player.position.z + behindOffset.z
    );
    camera.rotation.set(pitch, yaw, 0);
    shakeMs = Math.max(0, shakeMs - dtMs);
    const jolt = shakeMs / SHAKE_MS;
    camera.position.x += (Math.random() - 0.5) * 0.28 * jolt;
    camera.position.y += (Math.random() - 0.5) * 0.28 * jolt;
    if (pipeline) {
      pipeline.imageProcessing.vignetteColor.set(0.55 * jolt, 0, 0, 1);
      pipeline.imageProcessing.vignetteWeight = 1 + 4 * jolt;
    }

    // Enemy AI
    if (!paused && graceMs > 0) graceMs -= dtMs;
    if (!paused && graceMs <= 0) patrolSeconds += dt;
    for (const enemy of enemies) {
      if (paused || graceMs > 0 || enemy.mesh.isDisposed() || enemy.health <= 0) continue;
      enemy.mesh.scaling.setAll(Scalar.Lerp(enemy.mesh.scaling.x, enemy.size, Math.min(1, dt * 12)));
      const dir = player.position.subtract(enemy.mesh.position);
      dir.y = 0;
      const dist = dir.length();
      dir.normalize();
      const covered = isCovered(enemy.mesh.position, player.position, props);
      if (infiltration && !alarmRaised) {
        if (!guardSpotsPlayer(dist, covered, guardRadius)) {
          enemy.body.animate(dt, false);
          continue;
        }
        raiseAlarm();
      }
      // Once engaged, keep pursuing even if the player steps outside detection range.
      enemy.alerted ||= alarmRaised || plan.objective === "survive" || enemy.kind === "boss" ||
        dist <= (plan.collectCount > 0 ? GUARD_RADIUS : ENEMY_CHASE_RADIUS);
      const awake = enemy.alerted;
      const patrol = enemy.patrolIndex;
      if (!awake && patrol !== undefined) {
        const [x, z] = guardPost(pickupSpots[patrol % plan.collectCount], patrol, patrolSeconds);
        const pos = enemy.mesh.position;
        const dx = x - pos.x, dz = z - pos.z;
        const gap = Math.hypot(dx, dz);
        const step = Math.min(gap, ENEMY_MOVE_SPEED * dt);
        if (gap > 0) {
          const next = pushOut(pos.x + dx * step / gap, pos.z + dz * step / gap, WALKER_RADIUS * enemy.size, props, step * 0.5);
          pos.x = next.x;
          pos.z = next.z;
          enemy.mesh.rotation.y = Math.atan2(dx, dz);
        }
        enemy.body.animate(dt, step > 0);
        continue;
      }
      const stopAt =
        enemy.kind === "ranged" ? RANGED_DISTANCE : enemy.kind === "sniper" ? SNIPER_DISTANCE : enemy.kind === "bomber" ? BOMBER_TRIGGER * 0.7 : ENEMY_ATTACK_RADIUS;
      // A shooter behind a rock keeps moving until it has a line of fire.
      const swinging = (enemy.body.swingMs ?? -1) >= 0;
      // A sniper holds still while it aims.
      const aiming = enemy.kind === "sniper" && enemy.chargeMs >= 0;
      const walkingEnemy = !swinging && !aiming && awake && (dist > stopAt || (covered && dist > ENEMY_ATTACK_RADIUS));
      if (walkingEnemy) {
        const speed =
          enemy.kind === "boss"
            ? ENEMY_MOVE_SPEED * (plan.boss?.speedFactor ?? 1)
            : enemy.kind === "bomber"
              ? BOMBER_SPEED
              : ENEMY_MOVE_SPEED * (enemy.kind === "shield" ? 0.8 : 1);
        enemy.mesh.position.addInPlace(dir.scale(speed * dt));
        const around = pushOut(enemy.mesh.position.x, enemy.mesh.position.z, WALKER_RADIUS * enemy.size, props, speed * dt * 0.5);
        enemy.mesh.position.x = around.x;
        enemy.mesh.position.z = around.z;
      }
      if (enemy.kind === "boss" && !swinging) moveBoss(enemy, dir, dist, dtMs);
      if (awake) {
        const facing = Math.atan2(dir.x, dir.z);
        const gap = facing - enemy.mesh.rotation.y;
        const turn = Math.atan2(Math.sin(gap), Math.cos(gap));
        // A shield bearer turns slowly enough to be got round.
        enemy.mesh.rotation.y = enemy.kind === "shield" ? enemy.mesh.rotation.y + Scalar.Clamp(turn, -1.4 * dt, 1.4 * dt) : facing;
      }
      enemy.body.animate(dt, walkingEnemy);

      const champion = enemy.kind === "boss";
      if (enemy.kind === "melee" || enemy.kind === "shield" || champion) {
        const before = enemy.body.swingMs ?? -1;
        const reach = champion ? BOSS_REACH : ENEMY_ATTACK_RADIUS;
        if (before >= 0) {
          const now = before + dtMs * (champion ? BOSS_SWING_RATE : 1);
          // Only lands on whoever did not step or dodge away.
          if (before < IMPACT_MS && now >= IMPACT_MS) {
            if (champion) effects.hit(enemy.mesh.position.add(dir.scale(2)), 0.9, 7);
            if (dist <= reach + 0.4) damagePlayer(champion ? BOSS_ATTACK_DAMAGE : ENEMY_ATTACK_DAMAGE);
          }
          enemy.body.swingMs = now < SWING_MS ? now : -1;
        } else if (dist <= reach && nowMs - enemy.lastAttackTimeMs >= SWING_INTERVAL_MS * (champion ? 1.8 : 1)) {
          enemy.lastAttackTimeMs = nowMs;
          enemy.body.swingMs = 0;
        }
        if (champion) {
          // The ground shows how far the blow will reach.
          const swing = enemy.body.swingMs ?? -1;
          bossRing.setEnabled(swing >= 0 && swing < IMPACT_MS);
          bossRing.position.set(enemy.mesh.position.x, 0.08, enemy.mesh.position.z);
        }
      }
      if (enemy.kind === "bomber") {
        if (enemy.chargeMs < 0 && dist <= BOMBER_TRIGGER) enemy.chargeMs = 0;
        if (enemy.chargeMs >= 0) {
          enemy.chargeMs += dtMs;
          enemy.mesh.scaling.setAll(1 + 0.25 * Math.abs(Math.sin(enemy.chargeMs / 60)));
          if (enemy.chargeMs >= BOMBER_FUSE_MS) explode(enemy);
        }
      }
      if (enemy.kind === "sniper") snipe(enemy, covered, dist, dtMs);
      if ((enemy.kind === "ranged" || champion) && awake && (enemy.nextShotMs -= dtMs) <= 0) {
        enemy.nextShotMs = champion ? (plan.boss?.shotIntervalMs ?? RANGED_SHOT_INTERVAL_MS) : RANGED_SHOT_INTERVAL_MS;
        if (champion) plan.boss?.spread.forEach((offset) => fireProjectile(enemy, offset));
        else fireProjectile(enemy, 0);
      }
    }

    if (!paused) {
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const shot = projectiles[i];
        shot.mesh.position.addInPlace(shot.velocity.scale(dt));
        shot.ttlMs -= dtMs;
        const hit =
          Math.hypot(shot.mesh.position.x - player.position.x, shot.mesh.position.z - player.position.z) <= PROJECTILE_HIT_RADIUS &&
          Math.abs(shot.mesh.position.y - player.position.y) <= 1.2;
        if (hit) damagePlayer(PROJECTILE_DAMAGE);
        const stopped = props.some((p) => p.solid > 0 && Math.hypot(shot.mesh.position.x - p.x, shot.mesh.position.z - p.z) < p.solid);
        if (hit || stopped || shot.ttlMs <= 0) {
          shot.mesh.dispose();
          projectiles.splice(i, 1);
        }
      }
    }

    if (!paused) {
      survivedMs += dtMs;
      pickups.forEach((crate, i) => {
        if (crate.isDisposed()) return;
        const flat = Math.hypot(crate.position.x - player.position.x, crate.position.z - player.position.z);
        const near = flat <= PICKUP_RADIUS;
        taken[i] = interactionProgress(taken[i], dtMs, near, sabotage);
        crate.rotation.y += near ? dt * 6 : dt;
        if (taken[i] >= PICKUP_MS) {
          if (sabotage) {
            effects.hit(crate.position, 1.4, 10);
            playSfx("explosion");
            for (const enemy of enemies) enemy.alerted = true;
          } else playSfx("claim");
          crate.dispose();
          // Without waves, each object taken leaves a repair behind.
          if (plan.waves === 1) dropBonus("heal", 0);
        }
      });
      const healed=drone.update(dt,bonuses.items.map(item=>item.mesh),pickups,
        enemies.filter(enemy=>enemy.health>0).map(enemy=>enemy.mesh),playerHealth>0&&playerHealth<commander.maxHealth);
      playerHealth=Math.min(commander.maxHealth,playerHealth+healed);
      for (const kind of bonuses.update(dtMs, player.position, 1.7,drone.position)) {
        if (kind === "heal") playerHealth = Math.min(commander.maxHealth, playerHealth + HEAL_AMOUNT);
      }
      bossDeathMs -= dtMs;
      // Nothing can spoil the champion's end.
      if (bossDeathMs > 0) dashSafeMs = Math.max(dashSafeMs, 100);
      waveAgeMs += dtMs;
      const standing = enemies.filter((en) => en.health > 0).length;
      const due = standing <= 1 || (plan.objective === "survive" && waveAgeMs >= SURVIVE_WAVE_MS);
      if (graceMs <= 0 && wave < plan.waves - 1 && due) nextWave();
    }

    const health = Math.max(0, Math.ceil(playerHealth));
    healthText.text = `${health}`;
    healthFill.width = health / commander.maxHealth;
    const dashReady = dashCooldownMs <= 0;
    dashText.text = dashReady ? "Esquive prête (Espace)" : "Esquive en recharge…";
    dashText.color = dashReady ? THEME.gain : THEME.muted;
    const held = slot === "primary" ? PRIMARIES[loadout.primary] : SECONDARIES[loadout.secondary];
    const other = slot === "primary" ? SECONDARIES[loadout.secondary] : PRIMARIES[loadout.primary];
    const loading = cooldowns[slot] > 0 && held.cooldownMs > 1000;
    weaponText.text = loading ? `${held.name} : recharge…` : touch ? held.name : `${held.name} · E : ${other.name}`;
    weaponText.color = loading ? THEME.muted : THEME.text;
    boostText.text = [bonuses.status(),drone.status()].filter(Boolean).join(" · ");
    boostCard.isVisible = boostText.text !== "";
    const aliveCount = enemies.filter((en) => en.health > 0).length;
    const collected = pickups.filter((c) => c.isDisposed()).length;
    const secondsLeft = Math.max(0, Math.ceil(plan.surviveSeconds - survivedMs / 1000));
    const taking = Math.max(0, ...pickups.map((c, i) => (c.isDisposed() ? 0 : Math.floor((taken[i] / PICKUP_MS) * 100))));
    const distanceToStart = infiltration ? Math.hypot(player.position.x, player.position.z) : 0;
    if (infiltration) {
      objectiveText.text = collected ? `Extraction : ${Math.ceil(distanceToStart)} m` : `Vol des données : ${taking} %`;
    } else if (sabotage) {
      objectiveText.text = `Relais sabotés : ${collected}/${plan.collectCount}${taking > 0 ? ` · Sabotage : ${taking} %` : ""}`;
    } else if (plan.objective === "eliminate") {
      objectiveText.text = `Ennemis restants : ${aliveCount}${plan.waves > 1 ? ` · Vague ${wave + 1}/${plan.waves}` : ""}`;
    } else if (plan.objective === "collect") {
      objectiveText.text = `Objectifs récupérés : ${collected}/${plan.collectCount}${taking > 0 ? ` · Ramassage : ${taking} %` : ""}`;
    } else objectiveText.text = `Évacuation dans ${secondsLeft} s`;

    if (playerHealth <= 0) endMission(false);
    else if (bossDeathMs > 0) return;
    else if (
      (plan.objective === "eliminate" && aliveCount === 0 && wave === plan.waves - 1) ||
      ((plan.objective === "collect" || sabotage) && collected === plan.collectCount) ||
      (infiltration && extractedData(collected === plan.collectCount, distanceToStart)) ||
      (plan.objective === "survive" && secondsLeft === 0)
    ) {
      endMission(true);
    }
  });

  if(context.kind==="assault")invasion(scene,enemies,
    ()=>!paused&&!missionEnded&&graceMs<=0&&playerHealth>0,
    (x,z,r)=>pushOut(x,z,r,props),
    (foe,amount)=>{if(foe.kind!=="boss"||foe.health>35)hurt(foe,amount)},
    dress
  );
  outposts(scene,{
    position:()=>player.position,
    active:()=>!document.hidden && !paused && !missionEnded && playerHealth>0,
    block:(x,z,radius)=>props.push({file:"",x,z,size:1,solid:radius}),
    shoot:at=>{const target=enemies.find(e=>e.health>0&&Vector3.Distance(e.mesh.position,at)<14);if(target)hurt(target,15)},
    extract:()=>{plan.reward.minerals+=2},
  });
  return {
    get scene() { return deck ?? scene; },
    showAlert,
    dispose() {
      menu.close();
      deck?.dispose();
      arsenal?.close();
      wind.stop();
      atmosphere?.dispose();
      window.clearTimeout(alertTimeout);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("blur", pause);
      pad?.dispose();
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      canvas.removeEventListener("pointerdown", onCanvasPointerDown);
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock();
      }
      ui.dispose();
      pipeline?.dispose();
      glowLayer.dispose();
      shadowGenerator.dispose();
      scene.dispose();
    },
  };
}
