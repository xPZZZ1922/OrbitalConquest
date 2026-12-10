import { Engine } from "@babylonjs/core/Engines/engine";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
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
import { createWardrobe, SUITS } from "./astronaut";
import { createExplosions } from "./effects";
import { createPauseMenu } from "./pauseMenu";
import { attachBlade, IMPACT_MS, SWING_MS } from "./blade";
import { isLowQuality, mouseSensitivity } from "../core/settings";
import { aimAssist, commanderStats, isCovered, MissionContext, MissionResult, planMission, pushOut, guardPost, isRanged, waveSizes } from "./missions";

interface Enemy {
  mesh: Mesh;
  body: Character;
  kind: "melee" | "ranged" | "boss";
  size: number;
  nextShotMs: number;
  health: number;
  maxHealth: number;
  lastAttackTimeMs: number;
  /** Came as a reinforcement, so goes for the player from anywhere. */
  alerted: boolean;
  healthBar: Rectangle;
  healthFill: Rectangle;
}

const PLAYER_MOVE_SPEED = 6; // units/sec
const ENEMY_MOVE_SPEED = 2.5; // units/sec
const ENEMY_CHASE_RADIUS = 15;
const ENEMY_ATTACK_RADIUS = 2.5;
const ENEMY_ATTACK_DAMAGE = 8;
const ENEMY_ATTACK_INTERVAL_MS = 1000;
/** Between two blade swings, leaving time to strike back. */
const SWING_INTERVAL_MS = 1400;
/** How long to stand by an object to take it. */
const PICKUP_MS = 3000;
/** Guards leave their post only for someone this close. */
const GUARD_RADIUS = 11;
/** An evacuation sends its waves on the clock, cleared or not. */
const SURVIVE_WAVE_MS = 15000;
const SHOT_DAMAGE = 15;
const SHOT_RANGE = 100;
const PLASMA_DAMAGE = 35;
const PLASMA_SPLASH_DAMAGE = 20;
const PLASMA_SPLASH_RADIUS = 4;
const PLASMA_COOLDOWN_MS = 1600;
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
const BOSS_ATTACK_DAMAGE = 16;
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

const SPACE_KIT_ROOT = "/assets/space-kit/";

export function createMissionScene(
  engine: Engine,
  context: MissionContext,
  onMissionEnd: (result: MissionResult) => void
): IGameScene & { showAlert(message: string): void } {
  const plan = planMission(context);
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
  if (!light) applyRealism(scene, { ground, skyBox, ambient: ambientLight, sun: sunLight, shadows: shadowGenerator, props, tint });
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
  dress?.(playerBody, SUITS.player, true);

  let playerHealth = commander.maxHealth;
  let yaw = 0;
  let pitch = START_PITCH;

  // ---- Camera (manually driven third-person) ----
  const camera = new UniversalCamera("missionCamera", new Vector3(0, CAMERA_HEIGHT, -CAMERA_DISTANCE_BEHIND), scene);
  camera.minZ = 0.1;
  camera.fov = 1.0;
  scene.activeCamera = camera;

  // ---- Post-processing: bloom, tonemapping/vignette, glow ----
  const pipeline = new DefaultRenderingPipeline("missionPipeline", true, scene, [camera]);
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

  const glowLayer = new GlowLayer("glowLayer", scene);
  glowLayer.intensity = 0.6;

  // ---- Enemies ----
  const meleeLook = createLook(scene, "melee", new Color3(0.45, 0.08, 0.08), new Color3(1.0, 0.25, 0.05));
  const rangedLook = createLook(scene, "ranged", new Color3(0.3, 0.1, 0.45), new Color3(0.85, 0.3, 1.0));
  const bossLook = createLook(scene, "boss", new Color3(0.22, 0.18, 0.16), new Color3(1.0, 0.75, 0.1));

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
  const kinds: Enemy["kind"][] = Array.from({ length: plan.enemyCount }, (_, i) => (isRanged(i, plan.rangedCount, plan.enemyCount) ? "ranged" : "melee"));
  const sizes = waveSizes(plan.enemyCount, plan.waves);
  const pickupSpots: Array<[number, number]> = [[0, 9], [-11, -3], [11, -9], [-4, 15]];
  /** Where reinforcements come in from. */
  const entries: Array<[number, number]> = [[0, 24], [24, 0], [0, -24], [-24, 0], [17, 17], [-17, 17], [17, -17], [-17, -17]];
  function spawnEnemy(kind: Enemy["kind"], i: number, x: number, z: number): Enemy {
    const size = kind === "boss" ? (plan.boss?.size ?? 1) : 1;
    const look = kind === "boss" ? bossLook : kind === "ranged" ? rangedLook : meleeLook;
    const body = createCharacter(scene, `enemy${i}`, look, kind !== "melee");
    dress?.(body, SUITS[kind], kind !== "melee");
    // After dressing, which hides the simple figure it finds.
    if (kind === "melee") attachBlade(scene, body);
    const mesh = body.hitbox;
    mesh.scaling.setAll(size);
    mesh.position.set(x, size, z);
    shadowGenerator.addShadowCaster(mesh, true);
    const health = kind === "boss" ? plan.bossHealth : plan.enemyHealth;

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

    return { mesh, body, kind, size, alerted: false, nextShotMs: 1200 + (i % 6) * 350, health, maxHealth: health, lastAttackTimeMs: 0, healthBar, healthFill };
  }
  // The first wave: guards at their posts around the objects, or spread over the field.
  const enemies = kinds.slice(0, sizes[0]).map((kind, i) => {
    const [x, z] = plan.collectCount > 0 ? guardPost(pickupSpots[i % plan.collectCount], i) : enemyStartPositions[i];
    return spawnEnemy(kind, i, x, z);
  });
  let wave = 0;
  let spawned = sizes[0];
  let waveAgeMs = 0;
  // A champion comes with the last wave.
  if (plan.boss && plan.waves === 1) enemies.push(spawnEnemy("boss", enemies.length, 0, 18));
  let bossMoveMs = 0;
  let reinforced = false;
  let bossAnnounced = false;

  // ---- Objective pickups ----
  const pickupMat = new StandardMaterial("pickupMat", scene);
  pickupMat.emissiveColor = new Color3(1.0, 0.85, 0.2);
  pickupMat.disableLighting = true;
  /** Time spent beside each object. */
  const taken = [0, 0, 0, 0];
  const pickups: Mesh[] = pickupSpots.slice(0, plan.collectCount).map(([x, z], i) => {
    const crate = MeshBuilder.CreateBox(`pickup${i}`, { size: 0.8 }, scene);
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
  centerMsg.heightInPixels = 150;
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
    centerMsg.heightInPixels = 240;
    centerMsg.fontSize = 18;
    dashCard.isVisible = false;
  }

  // ---- Input state ----
  const keys: Record<string, boolean> = {};
  let missionEnded = false;
  let paused = true; // also true before the first click, so nothing attacks during the briefing
  let wasLocked = false;
  let survivedMs = 0;
  let graceMs = GRACE_MS;
  let tracer: Mesh | null = null;
  let tracerMs = 0;
  let dashMs = 0;
  let dashSafeMs = 0;
  let dashCooldownMs = 0;
  let shakeMs = 0;
  const effects = createExplosions(scene);
  let weapon: "rifle" | "plasma" = "rifle";
  let plasmaCooldownMs = 0;
  const dashDirection = Vector3.Zero();
  const projectiles: Array<{ mesh: Mesh; velocity: Vector3; ttlMs: number }> = [];

  function fireProjectile(enemy: Enemy, angleOffset: number) {
    enemy.body.fire?.();
    const origin = enemy.body.muzzle?.() ?? enemy.mesh.position.add(new Vector3(0, 0.3 * enemy.size, 0));
    const aim = player.position.subtract(origin);
    const angle = Math.atan2(aim.x, aim.z) + angleOffset;
    const flat = Math.hypot(aim.x, aim.z) || 1;
    const velocity = new Vector3(Math.sin(angle), aim.y / flat, Math.cos(angle)).scaleInPlace(PROJECTILE_SPEED);
    const mesh = MeshBuilder.CreateSphere("projectile", { diameter: 0.35, segments: 6 }, scene);
    mesh.position.copyFrom(origin);
    mesh.material = enemy.kind === "boss" ? bossLook.glow : rangedLook.glow;
    mesh.isPickable = false;
    projectiles.push({ mesh, velocity, ttlMs: 4000 });
  }

  function damagePlayer(amount: number) {
    if (dashSafeMs > 0) return;
    playerHealth -= amount * (context.damageFactor ?? 1);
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

  function showEndScreen(result: MissionResult) {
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
    showEndScreen({ success, reward: success ? plan.reward : { minerals: 0, energy: 0, tools: 0 } });
  }

  function dash() {
    if (paused || missionEnded || dashCooldownMs > 0) return;
    dashMs = DASH_MS;
    dashSafeMs = DASH_SAFE_MS;
    dashCooldownMs = DASH_COOLDOWN_MS * commander.dashCooldownFactor;
    dashDirection.setAll(0); // filled from the movement input on the next frame
    playSfx("click");
  }
  const switchWeapon = () => (weapon = weapon === "rifle" ? "plasma" : "rifle");

  const onKeyDown = (e: KeyboardEvent) => {
    keys[e.code] = true;
    if (e.key === "Escape") pause();
    if (e.code === "KeyE") switchWeapon();
    if (e.code === "Digit1") weapon = "rifle";
    if (e.code === "Digit2") weapon = "plasma";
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
    if (missionEnded) return;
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

  function hurt(enemy: Enemy, amount: number) {
    if (enemy.health <= 0) return;
    enemy.health -= amount * commander.damageFactor;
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
      enemy.healthBar.dispose();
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
    for (const child of mesh.getChildMeshes()) if (child.name.endsWith("-ring")) child.setEnabled(false);
    // Facing the shooter, so that backwards is away from them.
    mesh.rotation.y = Math.atan2(-away.x, -away.z);
    let age = 0;
    const observer = scene.onBeforeRenderObservable.add(() => {
      age += scene.getEngine().getDeltaTime() / 1000;
      const tipped = Math.min(1, age / FALL_SECONDS) ** 2;
      mesh.rotation.x = (-Math.PI / 2) * tipped;
      mesh.position.y = size * (1 - 0.75 * tipped) - Math.max(0, age - CORPSE_SECONDS + 0.5) * 1.2 * size;
      if (age < CORPSE_SECONDS) return;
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

  function fireShot() {
    const plasma = weapon === "plasma";
    if (plasma && plasmaCooldownMs > 0) return;
    const ray = camera.getForwardRay(SHOT_RANGE);
    const pick = scene.pickWithRay(ray, (mesh) => enemies.some((en) => en.mesh === mesh));
    const exposed = enemies.filter((en) => en.health > 0 && !isCovered(player.position, en.mesh.position, props));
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
      tracer = MeshBuilder.CreateTube("tracer", { path: [from, impact], radius: plasma ? 0.07 : 0.035, tessellation: 6 }, scene);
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
      if (target) hurt(target, SHOT_DAMAGE);
      return;
    }
    plasmaCooldownMs = PLASMA_COOLDOWN_MS;
    blast?.dispose();
    blast = MeshBuilder.CreateSphere("blast", { diameter: PLASMA_SPLASH_RADIUS * commander.splashFactor * 2, segments: 10 }, scene);
    blast.position.copyFrom(impact);
    blast.material = blastMat;
    blast.isPickable = false;
    blastMs = 130;
    const centre = impact.clone();
    if (target) hurt(target, PLASMA_DAMAGE);
    for (const other of enemies) {
      if (other !== target && other.health > 0 && Vector3.Distance(other.mesh.position, centre) <= PLASMA_SPLASH_RADIUS * commander.splashFactor) {
        hurt(other, PLASMA_SPLASH_DAMAGE);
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
  }

  // ---- Main loop ----
  scene.onBeforeRenderObservable.add(() => {
    if (missionEnded) return;
    const dtMs = scene.getEngine().getDeltaTime();
    const dt = dtMs / 1000;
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
    playerBody.animate(dt, walking);
    if (!paused) {
      playerHealth = Math.min(commander.maxHealth, playerHealth + commander.regenPerSecond * dt);
      dashCooldownMs -= dtMs;
      plasmaCooldownMs -= dtMs;
      if (blast && (blastMs -= dtMs) <= 0) {
        blast.dispose();
        blast = null;
      }
      dashSafeMs -= dtMs;
      if (dashMs > 0) {
        // Dodges along the movement keys, or straight back when standing still.
        if (dashDirection.lengthSquared() === 0) dashDirection.copyFrom(walking ? move : forward.scale(-1));
        player.position.addInPlace(dashDirection.scale(DASH_SPEED * (Math.min(dtMs, dashMs) / 1000)));
        dashMs -= dtMs;
      } else if (walking) {
        player.position.addInPlace(move.scale(PLAYER_MOVE_SPEED * dt));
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
    pipeline.imageProcessing.vignetteColor.set(0.55 * jolt, 0, 0, 1);
    pipeline.imageProcessing.vignetteWeight = 1 + 4 * jolt;

    // Enemy AI
    if (!paused && graceMs > 0) graceMs -= dtMs;
    for (const enemy of enemies) {
      if (paused || graceMs > 0 || enemy.mesh.isDisposed() || enemy.health <= 0) continue;
      enemy.mesh.scaling.setAll(Scalar.Lerp(enemy.mesh.scaling.x, enemy.size, Math.min(1, dt * 12)));
      const dir = player.position.subtract(enemy.mesh.position);
      dir.y = 0;
      const dist = dir.length();
      dir.normalize();
      const awake =
        plan.objective === "survive" || enemy.alerted || enemy.kind === "boss" || dist <= (plan.collectCount > 0 ? GUARD_RADIUS : ENEMY_CHASE_RADIUS);
      const stopAt = enemy.kind === "ranged" ? RANGED_DISTANCE : ENEMY_ATTACK_RADIUS;
      const covered = isCovered(enemy.mesh.position, player.position, props);
      // A shooter behind a rock keeps moving until it has a line of fire.
      const swinging = (enemy.body.swingMs ?? -1) >= 0;
      const walkingEnemy = !swinging && awake && (dist > stopAt || (covered && dist > ENEMY_ATTACK_RADIUS));
      if (walkingEnemy) {
        const speed = enemy.kind === "boss" ? ENEMY_MOVE_SPEED * (plan.boss?.speedFactor ?? 1) : ENEMY_MOVE_SPEED;
        enemy.mesh.position.addInPlace(dir.scale(speed * dt));
        const around = pushOut(enemy.mesh.position.x, enemy.mesh.position.z, WALKER_RADIUS * enemy.size, props, speed * dt * 0.5);
        enemy.mesh.position.x = around.x;
        enemy.mesh.position.z = around.z;
      }
      if (enemy.kind === "boss") moveBoss(enemy, dir, dist, dtMs);
      if (awake) enemy.mesh.rotation.y = Math.atan2(dir.x, dir.z);
      enemy.body.animate(dt, walkingEnemy);

      if (enemy.kind === "boss" && dist <= ENEMY_ATTACK_RADIUS && nowMs - enemy.lastAttackTimeMs >= ENEMY_ATTACK_INTERVAL_MS) {
        enemy.lastAttackTimeMs = nowMs;
        damagePlayer(BOSS_ATTACK_DAMAGE);
      }
      if (enemy.kind === "melee") {
        const before = enemy.body.swingMs ?? -1;
        if (before >= 0) {
          const now = before + dtMs;
          // Only lands on whoever did not step or dodge away.
          if (before < IMPACT_MS && now >= IMPACT_MS && dist <= ENEMY_ATTACK_RADIUS + 0.4) damagePlayer(ENEMY_ATTACK_DAMAGE);
          enemy.body.swingMs = now < SWING_MS ? now : -1;
        } else if (dist <= ENEMY_ATTACK_RADIUS && nowMs - enemy.lastAttackTimeMs >= SWING_INTERVAL_MS) {
          enemy.lastAttackTimeMs = nowMs;
          enemy.body.swingMs = 0;
        }
      }
      if (enemy.kind !== "melee" && awake && (enemy.nextShotMs -= dtMs) <= 0) {
        enemy.nextShotMs = enemy.kind === "boss" ? (plan.boss?.shotIntervalMs ?? RANGED_SHOT_INTERVAL_MS) : RANGED_SHOT_INTERVAL_MS;
        if (enemy.kind === "boss") plan.boss?.spread.forEach((offset) => fireProjectile(enemy, offset));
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
        // Stepping away loses the progress, faster than it was gained.
        taken[i] = near ? taken[i] + dtMs : Math.max(0, taken[i] - 2 * dtMs);
        crate.rotation.y += near ? dt * 6 : dt;
        if (taken[i] >= PICKUP_MS) {
          crate.dispose();
          playSfx("claim");
        }
      });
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
    weaponText.text =
      weapon === "rifle"
        ? touch ? "Fusil" : "Fusil · E pour le plasma"
        : plasmaCooldownMs > 0 ? "Canon à plasma : recharge…" : touch ? "Canon à plasma prêt" : "Canon à plasma prêt · E : fusil";
    weaponText.color = weapon === "plasma" && plasmaCooldownMs > 0 ? THEME.muted : THEME.text;
    const aliveCount = enemies.filter((en) => en.health > 0).length;
    const collected = pickups.filter((c) => c.isDisposed()).length;
    const secondsLeft = Math.max(0, Math.ceil(plan.surviveSeconds - survivedMs / 1000));
    const taking = Math.max(0, ...pickups.map((c, i) => (c.isDisposed() ? 0 : Math.floor((taken[i] / PICKUP_MS) * 100))));
    objectiveText.text =
      plan.objective === "eliminate"
        ? `Ennemis restants : ${aliveCount}${plan.waves > 1 ? ` · Vague ${wave + 1}/${plan.waves}` : ""}`
        : plan.objective === "collect"
          ? `Objectifs récupérés : ${collected}/${plan.collectCount}${taking > 0 ? ` · Ramassage : ${taking} %` : ""}`
          : `Évacuation dans ${secondsLeft} s`;

    if (playerHealth <= 0) endMission(false);
    else if (
      (plan.objective === "eliminate" && aliveCount === 0 && wave === plan.waves - 1) ||
      (plan.objective === "collect" && collected === plan.collectCount) ||
      (plan.objective === "survive" && secondsLeft === 0)
    ) {
      endMission(true);
    }
  });

  return {
    scene,
    showAlert,
    dispose() {
      menu.close();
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
      pipeline.dispose();
      glowLayer.dispose();
      shadowGenerator.dispose();
      scene.dispose();
    },
  };
}
