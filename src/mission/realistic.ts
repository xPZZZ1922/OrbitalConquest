// Photographic rendering of the ground missions: HDR sky, scanned ground, rocks and props
// (Poly Haven, CC0 — see public/assets/realistic/CREDITS.md). Obstacles keep the positions and
// collision radii of the plan, so only the look changes.
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import { loadModel } from "./loading";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import type { Prop } from "./missions";

const ROOT = "assets/realistic/";

interface Stage {
  customHorizon?: boolean;
  ground: Mesh;
  skyBox: Mesh;
  ambient: HemisphericLight;
  sun: DirectionalLight;
  shadows: ShadowGenerator;
  props: Prop[];
  /** Colour of the planet's soil, mixed into the rock. */
  tint?: string;
}

export function applyRealism(scene: Scene, { ground, skyBox, ambient, sun, shadows, props, tint, customHorizon }: Stage) {
  // ---- Sky: it also lights and reflects on everything ----
  const environment = new HDRCubeTexture(`${ROOT}sky_night_2k.hdr`, scene, 512, false, true, false, true);
  scene.environmentTexture = environment;
  scene.environmentIntensity = 0.45;
  const sky = new StandardMaterial("realSky", scene);
  sky.backFaceCulling = false;
  sky.disableLighting = true;
  sky.diffuseColor = Color3.Black();
  sky.specularColor = Color3.Black();
  sky.reflectionTexture = environment.clone();
  sky.reflectionTexture!.coordinatesMode = Texture.SKYBOX_MODE;
  sky.reflectionTexture!.level = 0.12;
  skyBox.material = sky;

  scene.fogDensity = 0.016;
  scene.fogColor = new Color3(0.07, 0.085, 0.12);
  ambient.intensity = 0.25;
  sun.diffuse = new Color3(0.75, 0.83, 1);
  sun.intensity = 2.2;
  shadows.useBlurExponentialShadowMap = false;
  shadows.usePercentageCloserFiltering = true;
  shadows.darkness = 0.2;

  // ---- Ground: scanned rock, wide enough to fade into the haze ----
  const tiled = (file: string) => {
    const texture = new Texture(`${ROOT}ground/${file}.jpg`, scene);
    texture.uScale = texture.vScale = 44;
    return texture;
  };
  const rock = new PBRMaterial("realGround", scene);
  rock.albedoTexture = tiled("diffuse");
  rock.bumpTexture = tiled("normal");
  // One image holds occlusion, roughness and metalness in its three channels.
  rock.metallicTexture = tiled("arm");
  rock.useAmbientOcclusionFromMetallicTextureRed = true;
  rock.useRoughnessFromMetallicTextureGreen = true;
  rock.useRoughnessFromMetallicTextureAlpha = false;
  rock.useMetallnessFromMetallicTextureBlue = true;
  rock.metallic = 1;
  rock.roughness = 1;
  rock.specularIntensity = 0.35;
  rock.albedoColor = new Color3(0.75, 0.68, 0.62);
  if (tint) {
    // The planet's hue at the rock's brightness, so that dark soils don't turn black.
    const soil = Color3.FromHexString(tint);
    const lift = 0.75 / Math.max(soil.r, soil.g, soil.b, 0.001);
    rock.albedoColor = Color3.Lerp(rock.albedoColor, soil.scale(lift), 0.6);
  }
  ground.material = rock;
  ground.scaling.set(4, 1, 4);

  // ---- Props ----
  const containers = new Map<string, Promise<AssetContainer>>();
  const load = (id: string) => {
    let container = containers.get(id);
    if (!container) {
      container = loadModel(`${ROOT}${id}/${id}.gltf`, scene);
      containers.set(id, container);
    }
    return container;
  };

  /** A copy of a model, `size` wide at most, resting on the ground. */
  async function put(id: string, x: number, z: number, size: number, turn: number, sink = 0.08) {
    const container = await load(id);
    if (scene.isDisposed) return;
    const holder = new TransformNode(`real-${id}`, scene);
    const copy = container.instantiateModelsToScene(undefined, false);
    for (const node of copy.rootNodes) node.parent = holder;
    const meshes = holder.getChildMeshes() as AbstractMesh[];
    const bounds = () => {
      holder.computeWorldMatrix(true);
      for (const mesh of meshes) mesh.computeWorldMatrix(true);
      return holder.getHierarchyBoundingVectors(true);
    };
    const first = bounds();
    const extent = first.max.subtract(first.min);
    holder.scaling.setAll(size / Math.max(extent.x, extent.z, extent.y, 0.001));
    holder.rotation.y = turn;
    const placed = bounds();
    holder.position.set(
      x - (placed.min.x + placed.max.x) / 2,
      -placed.min.y - (placed.max.y - placed.min.y) * sink,
      z - (placed.min.z + placed.max.z) / 2
    );
    for (const mesh of meshes) {
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      shadows.addShadowCaster(mesh);
    }
  }

  const report = (error: unknown) => console.warn("[realistic] model failed to load", error);
  /** Pieces of equipment standing together: model, offset, size. */
  const group = (x: number, z: number, turn: number, pieces: [string, number, number, number][]) => {
    for (const [id, dx, dz, size] of pieces) put(id, x + dx, z + dz, size, turn + dx * 0.3, 0).catch(report);
  };

  props.forEach((prop, i) => {
    const turn = i * 2.4;
    const reach = Math.max(prop.solid, 0.8);
    if (prop.solid <= 0) {
      // Walked through, so only low rubble: nothing that looks like cover.
      put(i % 2 ? "boulder_01" : "namaqualand_boulder_02", prop.x, prop.z, 1.8, turn, 0.65).catch(report);
    } else if (prop.file.includes("barrel")) {
      group(prop.x, prop.z, turn, [["Barrel_01", -0.45, 0, 1.1], ["Barrel_01", 0.45, 0.1, 1.1], ["propane_tank", 0, 0.7, 1]]);
    } else if (prop.file.includes("hangar")) {
      // A supply depot where the hangar stood.
      group(prop.x, prop.z, turn, [["old_military_crate", -0.8, 0, 1.7], ["old_military_crate", 0.8, 0.5, 1.5], ["metal_tool_chest", 0.3, -0.9, 1.3]]);
    } else if (prop.file.includes("rover")) {
      group(prop.x, prop.z, turn, [["portable_generator", 0, 0, 2], ["propane_tank", 1.1, 0.5, 1]]);
    } else if (prop.file.includes("pipe")) {
      put("modular_industrial_pipes_01", prop.x, prop.z, reach * 2.8, turn, 0).catch(report);
    } else if (prop.file.includes("turret")) {
      group(prop.x, prop.z, turn, [["utility_box_02", 0, 0, 1.6], ["old_military_crate", 0.9, 0.4, 1.1]]);
    } else if (prop.file.includes("platform")) {
      put("concrete_road_barrier", prop.x, prop.z, reach * 2.6, turn, 0).catch(report);
    } else {
      put(i % 2 ? "boulder_01" : "namaqualand_boulder_02", prop.x, prop.z, reach * 2.6, turn, 0.15).catch(report);
    }
  });

  // A ring of large rocks closes the horizon, beyond the reach of the player.
  if (customHorizon) return;
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const distance = 45 + ((i * 7) % 11);
    put(i % 2 ? "boulder_01" : "namaqualand_boulder_02", Math.cos(angle) * distance, Math.sin(angle) * distance, 9 + ((i * 5) % 9), i * 1.7, 0.25).catch(
      report
    );
  }
}
