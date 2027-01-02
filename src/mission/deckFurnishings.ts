// Furniture of the Titan's upper decks. Models by vinish.dev, CC BY 4.0 (see public/assets/realistic/CREDITS.md).
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { loadModel } from "./loading";

/** Where a figure can settle, in its deck's own coordinates; `y` is the height of the hitbox centre. */
export interface Seat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pose: "sit" | "lie";
  /** Camera heading while settled, where the usual one would be hidden by a backrest. */
  view?: number;
  recline?: number;
  /** Someone is there. */
  taken?: boolean;
  /** Shuts or opens the cover of a pod. */
  lid?: (closed: boolean) => void;
}

export interface Deck {
  root: TransformNode;
  block(x: number, z: number, w: number, d: number): void;
  seats: Seat[];
}

/** Metres to game units: the figures are 2 units tall. */
const SCALE = 1.15;
const FOLDER = "assets/realistic/furniture/";

interface Placing {
  x: number;
  z: number;
  y?: number;
  yaw?: number;
  scale?: number;
  /** Parts to keep, by node name, for a file holding more than one object. */
  keep?: RegExp;
  /** Parts to leave out. */
  drop?: RegExp;
  /** Animation played in a loop (or once, with `once`). */
  play?: string;
  once?: boolean;
  /** Receives this copy's animations once it has arrived. */
  ready?: (clips: AnimationGroup[]) => void;
  /** The point of the model, in its own metres, that lands on (x, y, z). */
  origin?: [number, number, number];
}

export function deckFurnishings(scene: Scene) {
  const models = new Map<string, Promise<AssetContainer>>();
  let sky: HDRCubeTexture | undefined;

  function place(deck: Deck, file: string, at: Placing) {
    let model = models.get(file);
    if (!model) models.set(file, (model = loadModel(FOLDER + file + ".glb", scene)));
    model.then((container) => {
      if (scene.isDisposed) return;
      const copy = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
      const holder = new TransformNode(file, scene);
      const offset = new TransformNode(file + "-origin", scene);
      offset.parent = holder;
      if (at.origin) offset.position.set(-at.origin[0], -at.origin[1], -at.origin[2]);
      for (const node of copy.rootNodes) node.parent = offset;
      holder.position.set(at.x, at.y ?? 0, at.z);
      holder.rotation.y = at.yaw ?? 0;
      holder.scaling.setAll(at.scale ?? SCALE);
      holder.parent = deck.root;
      if (at.keep) {
        // The file's single top object holds the parts.
        for (const part of offset.getChildren()[0].getChildren()[0].getChildren()) {
          if (!at.keep.test(part.name)) part.dispose();
        }
      }
      if (at.drop) for (const part of offset.getDescendants(false)) if (at.drop.test(part.name)) part.setEnabled(false);
      for (const mesh of holder.getChildMeshes()) {
        mesh.isPickable = false;
        const material = mesh.material;
        if (material instanceof PBRMaterial && !scene.environmentTexture && !material.reflectionTexture) {
          sky ??= new HDRCubeTexture("assets/realistic/sky_night_2k.hdr", scene, 128, false, true, false, true);
          material.reflectionTexture = sky;
          material.environmentIntensity = 0.9;
        }
      }
      for (const group of copy.animationGroups) {
        group.stop();
        if (group.name === at.play) group.start(!at.once);
      }
      at.ready?.(copy.animationGroups);
    }).catch((error: unknown) => console.warn(`[titan] ${file} failed to load`, error));
  }

  function paint(name: string, hex: string, glow = 0) {
    const existing = scene.getMaterialByName(name);
    if (existing instanceof StandardMaterial) return existing;
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.FromHexString(hex);
    material.emissiveColor = material.diffuseColor.scale(glow);
    return material;
  }

  function box(deck: Deck, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial) {
    const mesh = MeshBuilder.CreateBox("deckTrim", { width: w, height: h, depth: d }, scene);
    mesh.position.set(x, y, z);
    mesh.parent = deck.root;
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }

  function tiles(tile: string, joint: string) {
    const texture = new DynamicTexture("deckTiles", { width: 256, height: 256 }, scene, true);
    const c = texture.getContext() as CanvasRenderingContext2D;
    c.fillStyle = joint;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = tile;
    c.fillRect(3, 3, 250, 250);
    // Wear: faint speckles, the same on every visit.
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.07)";
      c.fillRect((i * 97) % 251, (i * 57 + (i % 13) * 19) % 251, 2, 2);
    }
    texture.update();
    texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
    return texture;
  }

  /** Tiled deck plating, two units to a tile, over the given rectangles. */
  function floor(deck: Deck, tile: string, joint: string, areas: [number, number, number, number][]) {
    for (const [left, right, near, far] of areas) {
      const ground = MeshBuilder.CreateGround("deckFloor", { width: right - left, height: far - near }, scene);
      ground.position.set((left + right) / 2, 0.006, (near + far) / 2);
      ground.parent = deck.root;
      ground.isPickable = false;
      const material = new StandardMaterial("deckFloor", scene);
      // One each: the tiling depends on the piece (a DynamicTexture clone comes out blank).
      const own = tiles(tile, joint);
      own.uScale = (right - left) / 2;
      own.vScale = (far - near) / 2;
      material.diffuseTexture = own;
      material.specularColor = new Color3(0.12, 0.14, 0.17);
      ground.material = material;
    }
  }

  /** Panelled forward bulkhead and a light strip along each side. */
  function walls(deck: Deck, panel: string, accent: string) {
    const skin = paint("deckPanel" + panel, panel, 0.08);
    const line = paint("deckAccent" + accent, accent, 0.75);
    for (let x = -7; x <= 7; x += 2) {
      box(deck, x, 1.25, -4.19, 1.9, 2.3, 0.08, skin);
      box(deck, x, 0.07, -4.25, 1.9, 0.14, 0.06, line);
    }
    for (const x of [-7.86, 7.86]) box(deck, x, 0.07, -11.45, 0.05, 0.08, 14.8, line);
  }

  function labBench(deck: Deck, x: number, z: number) {
    box(deck, x, 0.94, z, 3.2, 0.1, 1.15, paint("benchTop", "#d9dee2", 0.1));
    box(deck, x, 0.45, z, 2.9, 0.06, 0.9, paint("benchShelf", "#56646f"));
    for (const dx of [-1.48, 1.48]) for (const dz of [-0.45, 0.45]) box(deck, x + dx, 0.45, z + dz, 0.09, 0.9, 0.09, paint("benchLeg", "#8b99a3"));
    deck.block(x, z, 3.2, 1.15);
  }

  /** Beds with their heads to the side walls, and a recovery pod. */
  function infirmary(deck: Deck) {
    walls(deck, "#dfe7ea", "#5fe0d0");
    const bays = [[-1, -7], [-1, -10.6], [-1, -14.2], [1, -7], [1, -10.6]] as const;
    for (const [side, z] of bays) {
      const x = side * 6.45;
      // First bay of the ward file; the loader mirrors x, and the file stands 0.3 up.
      place(deck, "ward-bed-bays", { x, z, yaw: -side * Math.PI / 2, origin: [7.27, 0.3, -2.56],
        keep: /^(Bedhead_Panel_1|Hospital_Bed_2|Bedside_Locker_3|Drip_Stand_4)$/ });
      deck.block(x, z, 2.5, 1.3);
      // Hips at the hinge of the backrest, a little towards the head.
      deck.seats.push({ x: x + side * 0.24, y: 1.08, z, yaw: -side * Math.PI / 2, pose: "lie", recline: Math.PI / 6 });
    }
    // Larger than life, so that the lid shuts over the whole suit.
    let clips: AnimationGroup[] = [];
    const lid = (closed: boolean) => {
      for (const clip of clips) clip.stop();
      clips.find((clip) => clip.name === (closed ? "Close Lid" : "Open Lid"))?.start(false);
    };
    place(deck, "sleep-pod", { x: 6.2, z: -15.2, yaw: -Math.PI / 2, scale: 1.35, play: "Open Lid", once: true,
      ready: (loaded) => { clips = loaded; } });
    deck.block(6.2, -15.2, 3.3, 1.9);
    // The lift cabin stands behind: look from the other side.
    deck.seats.push({ x: 6.2, y: 1.55, z: -15.2, yaw: -Math.PI / 2, pose: "lie", view: Math.PI / 2 + 0.45, lid });
    place(deck, "ward-bed-bays", { x: -6.8, z: -18.4, yaw: Math.PI / 2, origin: [-8.43, 0.3, 1.53], keep: /^Wheelchair_43$/ });
    deck.block(-6.8, -18.4, 1.2, 1.2);
  }

  function laboratory(deck: Deck) {
    walls(deck, "#aab9c4", "#ffb86a");
    for (const z of [-7.5, -11, -14.5]) {
      place(deck, "chemistry-bench", { x: -7.35, z, yaw: Math.PI / 2, play: "Experiment Runs" });
      deck.block(-7.35, z, 0.9, 2);
    }
    for (const z of [-8.5, -14]) for (const x of [-3.4, 3.4]) labBench(deck, x, z);
    place(deck, "lab-microscope", { x: -4.2, y: 0.99, z: -8.5, yaw: Math.PI, scale: 1.7, play: "Look at a Slide" });
    place(deck, "lab-centrifuge", { x: -2.6, y: 0.99, z: -8.5, yaw: Math.PI, play: "Full Run" });
    place(deck, "robot-pipette", { x: 3.4, y: 0.99, z: -8.5, yaw: Math.PI, play: "Fill the Plate" });
    place(deck, "lab-centrifuge", { x: 2.6, y: 0.99, z: -14, play: "Rotor Spins" });
    place(deck, "lab-microscope", { x: 4.2, y: 0.99, z: -14, scale: 1.7 });
    place(deck, "lab-microscope", { x: -3.4, y: 0.99, z: -14, scale: 1.7, play: "Focus Up and Down" });
    place(deck, "robot-pipette", { x: 7.2, z: -10, y: 0.99, yaw: -Math.PI / 2, play: "Head Slides" });
    box(deck, 7.2, 0.5, -10, 1.3, 0.98, 1.4, paint("benchShelf", "#56646f"));
    deck.block(7.2, -10, 1.3, 1.4);
  }

  /** Tables with their stools, booths along the sides and drink machines. */
  function canteen(deck: Deck) {
    walls(deck, "#b9a58f", "#ffc56f");
    const sit = (x: number, z: number, yaw: number, view?: number) => deck.seats.push({ x, y: 0.69, z, yaw, pose: "sit", view });
    for (const x of [-3, 3]) for (const z of [-8.6, -13.4]) {
      place(deck, "prison-cafeteria-table", { x, z });
      deck.block(x, z, 2, 0.8);
      for (const dx of [-0.69, 0.69]) {
        sit(x + dx, z - 0.8, 0);
        sit(x + dx, z + 0.8, Math.PI);
      }
    }
    for (const [x, z] of [[-7, -7.5], [-7, -11], [-7, -14.5], [-7, -18], [7, -7.5], [7, -11], [7, -14.5]] as const) {
      place(deck, "pub-booth", { x, z });
      deck.block(x, z, 1.6, 2.3);
      // Seen from the aisle.
      const view = x < 0 ? 0.2 : Math.PI - 0.2;
      for (const dx of [-0.33, 0.33]) {
        sit(x + dx, z - 0.74, 0, view);
        sit(x + dx, z + 0.74, Math.PI, view);
      }
    }
    for (const x of [-3.6, 3.6]) {
      place(deck, "drinks-vending-machine", { x, z: -5.2, yaw: Math.PI, play: "Lamps Flicker" });
      deck.block(x, -5.2, 1.7, 1.5);
    }
  }

  /** The holographic table in the middle, the captain's chair behind it and watch stations on the sides. */
  function command(deck: Deck) {
    walls(deck, "#46586e", "#49eadb");
    place(deck, "hologram-table", { x: 0, z: -11, scale: 1.5, drop: /^(Holo_|Light_Cone|Scan_Plane)/ });
    deck.block(0, -11, 3.6, 3.2);
    const chair = (x: number, z: number, yaw: number, view?: number) => {
      place(deck, "gaming-cockpit-chair", { x, z, yaw, play: "Powers On", once: true });
      deck.block(x, z, 1.4, 1.4);
      deck.seats.push({ x, y: 0.7, z, yaw, pose: "sit", view });
    };
    chair(0, -15.6, 0, -Math.PI / 2 + 1.1);
    for (const z of [-8, -12.5]) {
      chair(-6.6, z, -Math.PI / 2);
      chair(6.6, z, Math.PI / 2);
    }
  }

  const plans = [
    [infirmary, "#d5dee0", "#8c9ca3"],
    [laboratory, "#8d9aa5", "#4c5964"],
    [canteen, "#8a6f58", "#4d3d31"],
    [command, "#31445a", "#132132"],
  ] as const;

  /** Fills deck 1 to 4; `areas` are the floor rectangles around the lift shaft. */
  return function furnishDeck(level: number, deck: Deck, areas: [number, number, number, number][]) {
    const [plan, tile, joint] = plans[level - 1];
    floor(deck, tile, joint, areas);
    plan(deck);
  };
}
