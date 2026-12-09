import {
  AbstractMesh,
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  DynamicTexture,
  Engine,
  GlowLayer,
  HemisphericLight,
  ImageProcessingConfiguration,
  LinesMesh,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scalar,
  Scene,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  UniversalCamera,
  Vector3,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import { SkyMaterial } from "@babylonjs/materials";
import { AdvancedDynamicTexture, Button, Control, Rectangle, StackPanel, TextBlock } from "@babylonjs/gui";
import type { IGameScene } from "../core/SceneManager";
import { playSfx } from "../core/AudioManager";
import { MissionContext, MissionResult, planMission } from "./missions";

interface Enemy {
  mesh: Mesh;
  health: number;
  maxHealth: number;
  lastAttackTimeMs: number;
  healthBar: Rectangle;
  healthFill: Rectangle;
}

const PLAYER_MAX_HEALTH = 100;
const PLAYER_MOVE_SPEED = 6; // units/sec
const ENEMY_MOVE_SPEED = 2.5; // units/sec
const ENEMY_CHASE_RADIUS = 15;
const ENEMY_ATTACK_RADIUS = 2.5;
const ENEMY_ATTACK_DAMAGE = 8;
const ENEMY_ATTACK_INTERVAL_MS = 1000;
const SHOT_DAMAGE = 15;
const SHOT_RANGE = 100;
const MOUSE_SENSITIVITY = 0.0025;
const CAMERA_DISTANCE_BEHIND = 7;
const CAMERA_HEIGHT = 3.2;
const MAX_PITCH = 1.2;
const MIN_PITCH = -0.9;
const START_PITCH = 0.2; // slightly downward, so the crosshair sits at enemy height
const PICKUP_RADIUS = 1.6;
const ARENA_HALF_SIZE = 38;

const SPACE_KIT_ROOT = "/assets/space-kit/";

export function createMissionScene(
  engine: Engine,
  context: MissionContext,
  onMissionEnd: (result: MissionResult) => void
): IGameScene {
  const plan = planMission(context);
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
  skyMaterial.turbidity = 10;
  skyMaterial.luminance = 1;
  skyMaterial.rayleigh = 2;
  skyMaterial.useSunPosition = true;
  skyMaterial.sunPosition = sunPosition;
  skyBox.material = skyMaterial;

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

  const obstacleConfigs: Array<{ x: number; z: number; size: number; file: string }> = [
    { x: 6, z: -4, size: 2.5, file: "platform_small.glb" },
    { x: -8, z: 3, size: 3, file: "hangar_smallA.glb" },
    { x: 10, z: 8, size: 2, file: "rock_largeA.glb" },
    { x: -5, z: -10, size: 2.2, file: "barrels.glb" },
    { x: 2, z: 12, size: 4, file: "platform_large.glb" },
    { x: -12, z: -6, size: 2.6, file: "rock_largeB.glb" },
  ];

  obstacleConfigs.forEach((config, i) => {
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

  // Small emissive beacon lights on a couple of structures for sci-fi glow accents.
  const beaconMat = new StandardMaterial("beaconMat", scene);
  beaconMat.diffuseColor = Color3.Black();
  beaconMat.specularColor = Color3.Black();
  beaconMat.emissiveColor = new Color3(0.2, 0.9, 1.0);
  beaconMat.disableLighting = true;

  const beaconConfigs: Array<{ x: number; z: number; y: number }> = [
    { x: -8, z: 3, y: 4.2 },
    { x: 2, z: 12, y: 5.4 },
  ];
  beaconConfigs.forEach((cfg, i) => {
    const beacon = MeshBuilder.CreateSphere(`beacon${i}`, { diameter: 0.4, segments: 8 }, scene);
    beacon.position.set(cfg.x, cfg.y, cfg.z);
    beacon.material = beaconMat;
    beacon.isPickable = false;
  });

  // ---- Player ----
  const player = MeshBuilder.CreateCapsule("player", { height: 2, radius: 0.5 }, scene);
  player.position.set(0, 1, 0);
  const playerMat = new PBRMaterial("playerMat", scene);
  playerMat.albedoColor = new Color3(0.15, 0.45, 0.75);
  playerMat.metallic = 0.4;
  playerMat.roughness = 0.45;
  playerMat.emissiveColor = new Color3(0.02, 0.05, 0.08);
  player.material = playerMat;
  player.isVisible = true;
  player.receiveShadows = true;

  const playerAccentMat = new StandardMaterial("playerAccentMat", scene);
  playerAccentMat.diffuseColor = Color3.Black();
  playerAccentMat.specularColor = Color3.Black();
  playerAccentMat.emissiveColor = new Color3(0.1, 0.85, 1.0);
  playerAccentMat.disableLighting = true;

  const playerVisor = MeshBuilder.CreateSphere("playerVisor", { diameter: 0.4, segments: 8 }, scene);
  playerVisor.position.set(0, 0.85, 0.32);
  playerVisor.material = playerAccentMat;
  playerVisor.parent = player;
  playerVisor.isPickable = false;

  const playerPack = MeshBuilder.CreateBox("playerPack", { width: 0.5, height: 0.7, depth: 0.25 }, scene);
  playerPack.position.set(0, 0.2, -0.4);
  playerPack.material = playerMat;
  playerPack.parent = player;
  playerPack.isPickable = false;

  shadowGenerator.addShadowCaster(player, true);

  let playerHealth = PLAYER_MAX_HEALTH;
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
  const enemyMat = new PBRMaterial("enemyMat", scene);
  enemyMat.albedoColor = new Color3(0.45, 0.08, 0.08);
  enemyMat.metallic = 0.25;
  enemyMat.roughness = 0.55;
  enemyMat.emissiveColor = new Color3(0.06, 0.01, 0.01);

  const enemyAccentMat = new StandardMaterial("enemyAccentMat", scene);
  enemyAccentMat.diffuseColor = Color3.Black();
  enemyAccentMat.specularColor = Color3.Black();
  enemyAccentMat.emissiveColor = new Color3(1.0, 0.25, 0.05);
  enemyAccentMat.disableLighting = true;

  const enemyStartPositions: Array<[number, number]> = [
    [10, 0],
    [-10, 5],
    [0, 14],
    [-6, -9],
    [9, -6],
    [13, 11],
  ];
  const ui = AdvancedDynamicTexture.CreateFullscreenUI("MissionHUD", true, scene);
  const enemies: Enemy[] = enemyStartPositions.slice(0, plan.enemyCount).map(([x, z], i) => {
    const mesh = MeshBuilder.CreateCapsule(`enemy${i}`, { height: 2, radius: 0.5 }, scene);
    mesh.position.set(x, 1, z);
    mesh.material = enemyMat;
    mesh.receiveShadows = true;

    const core = MeshBuilder.CreateSphere(`enemyCore${i}`, { diameter: 0.35, segments: 8 }, scene);
    core.position.set(0, 0.85, 0.3);
    core.material = enemyAccentMat;
    core.parent = mesh;
    core.isPickable = false;

    const spike = MeshBuilder.CreateBox(`enemySpike${i}`, { width: 0.15, height: 0.5, depth: 0.15 }, scene);
    spike.position.set(0, 1.15, 0);
    spike.rotation.x = Math.PI / 10;
    spike.material = enemyMat;
    spike.parent = mesh;
    spike.isPickable = false;

    shadowGenerator.addShadowCaster(mesh, true);

    const healthBar = new Rectangle(`enemyBar${i}`);
    healthBar.widthInPixels = 52;
    healthBar.heightInPixels = 7;
    healthBar.thickness = 1;
    healthBar.color = "#000000";
    healthBar.background = "#3a1414";
    healthBar.isHitTestVisible = false;
    ui.addControl(healthBar);
    healthBar.linkWithMesh(mesh);
    healthBar.linkOffsetY = -60;

    const healthFill = new Rectangle(`enemyBarFill${i}`);
    healthFill.width = 1;
    healthFill.thickness = 0;
    healthFill.background = "#ff6a3a";
    healthFill.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
    healthBar.addControl(healthFill);

    return { mesh, health: plan.enemyHealth, maxHealth: plan.enemyHealth, lastAttackTimeMs: 0, healthBar, healthFill };
  });

  // ---- Objective pickups ----
  const pickupMat = new StandardMaterial("pickupMat", scene);
  pickupMat.emissiveColor = new Color3(1.0, 0.85, 0.2);
  pickupMat.disableLighting = true;
  const pickupSpots: Array<[number, number]> = [[0, 9], [-11, -3], [11, -9], [-4, 15]];
  const pickups: Mesh[] = pickupSpots.slice(0, plan.collectCount).map(([x, z], i) => {
    const crate = MeshBuilder.CreateBox(`pickup${i}`, { size: 0.8 }, scene);
    crate.position.set(x, 0.8, z);
    crate.material = pickupMat;
    crate.isPickable = false;
    return crate;
  });

  // ---- HUD ----
  const healthText = new TextBlock("healthText");
  healthText.text = `Santé : ${playerHealth}`;
  healthText.color = "white";
  healthText.fontSize = 22;
  healthText.textHorizontalAlignment = 0; // left
  healthText.textVerticalAlignment = 0; // top
  healthText.paddingLeft = "16px";
  healthText.paddingTop = "16px";
  healthText.left = "0px";
  healthText.top = "0px";
  healthText.resizeToFit = true;
  healthText.horizontalAlignment = 0;
  healthText.verticalAlignment = 0;
  ui.addControl(healthText);

  const objectiveText = new TextBlock("objectiveText");
  objectiveText.color = "#ffd98a";
  objectiveText.fontSize = 18;
  objectiveText.resizeToFit = true;
  objectiveText.horizontalAlignment = 0;
  objectiveText.verticalAlignment = 0;
  objectiveText.paddingLeft = "16px";
  objectiveText.paddingTop = "46px";
  ui.addControl(objectiveText);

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
  centerMsg.textWrapping = true;
  centerMsg.widthInPixels = 620;
  centerMsg.heightInPixels = 150;
  centerMsg.topInPixels = -110;
  centerMsg.isHitTestVisible = false;
  const controlsHelp = "ZQSD / WASD : se déplacer · souris : viser\nClic : tirer · Échap : pause";
  centerMsg.text = `${context.planetName} : ${plan.briefing}\nCliquez pour commencer.\n${controlsHelp}`;
  ui.addControl(centerMsg);

  // ---- Input state ----
  const keys: Record<string, boolean> = {};
  let missionEnded = false;
  let paused = true; // also true before the first click, so nothing attacks during the briefing
  let wasLocked = false;
  let survivedMs = 0;
  let tracer: LinesMesh | null = null;
  let tracerMs = 0;

  function pause() {
    if (paused || missionEnded) return;
    paused = true;
    centerMsg.text = `PAUSE\nCliquez pour reprendre.\n${controlsHelp}`;
    centerMsg.isVisible = true;
  }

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
    centerMsg.isVisible = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    playSfx(success ? "victory" : "defeat");
    showEndScreen({ success, reward: success ? plan.reward : { minerals: 0, energy: 0, tools: 0 } });
  }

  const onKeyDown = (e: KeyboardEvent) => {
    keys[e.code] = true;
    if (e.key === "Escape") pause();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.code] = false;
  };

  const onMouseMove = (e: MouseEvent) => {
    if (paused || document.pointerLockElement !== canvas) return;
    yaw += e.movementX * MOUSE_SENSITIVITY;
    pitch = Scalar.Clamp(pitch + e.movementY * MOUSE_SENSITIVITY, MIN_PITCH, MAX_PITCH);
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
    lockPointer();
    if (paused) {
      paused = false;
      centerMsg.isVisible = false;
      return;
    }
    fireShot();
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

  function fireShot() {
    const ray = camera.getForwardRay(SHOT_RANGE);
    const pick = scene.pickWithRay(ray, (mesh) => enemies.some((en) => en.mesh === mesh));
    const impact = pick?.pickedPoint ?? ray.origin.add(ray.direction.scale(30));

    tracer?.dispose();
    tracer = MeshBuilder.CreateLines("tracer", { points: [player.position.add(new Vector3(0, 0.6, 0)), impact] }, scene);
    tracer.color = new Color3(0.4, 0.95, 1);
    tracer.isPickable = false;
    tracerMs = 90;
    playSfx("click");

    const enemy = enemies.find((en) => en.mesh === pick?.pickedMesh);
    if (!enemy || enemy.health <= 0) return;
    enemy.health -= SHOT_DAMAGE;
    enemy.healthFill.width = Math.max(0, enemy.health / enemy.maxHealth);
    if (enemy.health <= 0) {
      enemy.healthBar.dispose();
      enemy.mesh.dispose();
    } else {
      enemy.mesh.scaling.setAll(1.18); // eased back in the main loop as a hit flinch
    }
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
    if (!paused && move.lengthSquared() > 0) {
      move.normalize();
      player.position.addInPlace(move.scale(PLAYER_MOVE_SPEED * dt));
      player.position.x = Scalar.Clamp(player.position.x, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
      player.position.z = Scalar.Clamp(player.position.z, -ARENA_HALF_SIZE, ARENA_HALF_SIZE);
    }

    // Camera follow (behind + above player, looking where yaw/pitch point)
    const behindOffset = forward.scale(-CAMERA_DISTANCE_BEHIND);
    camera.position.set(
      player.position.x + behindOffset.x,
      player.position.y + CAMERA_HEIGHT,
      player.position.z + behindOffset.z
    );
    camera.rotation.set(pitch, yaw, 0);

    // Enemy AI
    for (const enemy of enemies) {
      if (paused || enemy.mesh.isDisposed() || enemy.health <= 0) continue;
      enemy.mesh.scaling.setAll(Scalar.Lerp(enemy.mesh.scaling.x, 1, Math.min(1, dt * 12)));
      const dist = Vector3.Distance(enemy.mesh.position, player.position);
      if (dist <= ENEMY_ATTACK_RADIUS) {
        if (nowMs - enemy.lastAttackTimeMs >= ENEMY_ATTACK_INTERVAL_MS) {
          enemy.lastAttackTimeMs = nowMs;
          playerHealth -= ENEMY_ATTACK_DAMAGE;
        }
      } else if (plan.objective === "survive" || dist <= ENEMY_CHASE_RADIUS) {
        const dir = player.position.subtract(enemy.mesh.position);
        dir.y = 0;
        dir.normalize();
        enemy.mesh.position.addInPlace(dir.scale(ENEMY_MOVE_SPEED * dt));
        enemy.mesh.rotation.y = Math.atan2(dir.x, dir.z);
      }
    }

    if (!paused) {
      survivedMs += dtMs;
      for (const crate of pickups) {
        if (crate.isDisposed()) continue;
        crate.rotation.y += dt;
        const flat = Math.hypot(crate.position.x - player.position.x, crate.position.z - player.position.z);
        if (flat <= PICKUP_RADIUS) {
          crate.dispose();
          playSfx("claim");
        }
      }
    }

    healthText.text = `Santé : ${Math.max(0, Math.ceil(playerHealth))}`;
    const aliveCount = enemies.filter((en) => en.health > 0).length;
    const collected = pickups.filter((c) => c.isDisposed()).length;
    const secondsLeft = Math.max(0, Math.ceil(plan.surviveSeconds - survivedMs / 1000));
    objectiveText.text =
      plan.objective === "eliminate"
        ? `Ennemis restants : ${aliveCount}`
        : plan.objective === "collect"
          ? `Objectifs récupérés : ${collected}/${plan.collectCount}`
          : `Évacuation dans ${secondsLeft} s`;

    if (playerHealth <= 0) endMission(false);
    else if (
      (plan.objective === "eliminate" && aliveCount === 0) ||
      (plan.objective === "collect" && collected === plan.collectCount) ||
      (plan.objective === "survive" && secondsLeft === 0)
    ) {
      endMission(true);
    }
  });

  return {
    scene,
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("blur", pause);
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
