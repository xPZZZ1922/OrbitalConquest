// The optional equipment of the flight suit, shaped to the astronaut model and carried by its bones.
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

export interface Outfit {
  helmet: number;
  suit: number;
  badge: number;
  gear: number;
  color: string;
  trim: string;
}

/** A woven cloth, tinted by the material's own colour. */
function weave(scene: Scene) {
  const texture = new DynamicTexture("gearWeave", { width: 64, height: 64 }, scene, true);
  const c = texture.getContext() as CanvasRenderingContext2D;
  c.fillStyle = "#d8d8d8";
  c.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 4) for (let y = 0; y < 64; y += 4) {
    c.fillStyle = (x + y) % 8 ? "#f4f4f4" : "#b4b4b4";
    c.fillRect(x, y, 3, 3);
  }
  texture.update();
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.uScale = texture.vScale = 3;
  return texture;
}

/** Fits `outfit` on the figure of `body` (2 units tall, facing +z). Returns what removes it. */
export function suitGear(body: Mesh, outfit: Outfit) {
  const scene = body.getScene();
  const root = new TransformNode("flightSuitEquipment", scene);
  root.parent = body;
  const cloth = weave(scene);

  function material(name: string, colour: Color3, shine = 0.08, fabric = false, glow = 0) {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = colour;
    m.specularColor = new Color3(shine, shine, shine);
    m.specularPower = 40;
    m.emissiveColor = colour.scale(glow);
    if (fabric) m.diffuseTexture = cloth;
    root.onDisposeObservable.add(() => m.dispose(false, false));
    return m;
  }
  const base = Color3.FromHexString(outfit.color), accent = Color3.FromHexString(outfit.trim);
  const fabric = material("gearFabric", base.scale(0.5), 0.04, true, 0.06);
  const plate = material("gearPlate", base.scale(0.8), 0.35, false, 0.05);
  const webbing = material("gearWebbing", new Color3(0.13, 0.15, 0.17), 0.03, true, 0.1);
  const metal = material("gearMetal", new Color3(0.55, 0.58, 0.62), 0.6, false, 0.06);
  const light = material("gearLight", accent, 0.2, false, 0.85);

  /** Follows a bone from where it stands now (torso and head, which barely leave that pose). */
  const onBone: [TransformNode, string][] = [];
  /** Follows a limb whatever its pose: placed between two joints, its y towards the first. */
  const onLimb: { node: TransformNode; from: string; to: string; t: number; out: Vector3 }[] = [];

  function group(bone: string) {
    const node = new TransformNode("gearGroup", scene);
    node.parent = root;
    onBone.push([node, bone]);
    return node;
  }
  function limb(from: string, to: string, t: number, out: Vector3, fallback: Vector3) {
    const node = new TransformNode("gearLimb", scene);
    node.parent = root;
    node.position.copyFrom(fallback);
    onLimb.push({ node, from, to, t, out });
    return node;
  }
  function adopt<T extends Mesh>(mesh: T, parent: TransformNode, m: StandardMaterial, x = 0, y = 0, z = 0) {
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.material = m;
    mesh.isPickable = false;
    return mesh;
  }

  /** A soft-edged block: a rounded rectangle seen from above, its top and bottom edges rolled in. */
  function pad(parent: TransformNode, m: StandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number) {
    const rings: [number, number][] = [[-0.5, 0], [-0.5, 0.78], [-0.38, 1], [0.38, 1], [0.5, 0.78], [0.5, 0]];
    const paths = rings.map(([level, size]) => {
      const path: Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        path.push(new Vector3(Math.sign(c) * Math.abs(c) ** 0.4 * size * w / 2, level * h, Math.sign(s) * Math.abs(s) ** 0.4 * size * d / 2));
      }
      return path;
    });
    return adopt(MeshBuilder.CreateRibbon("gearPad", { pathArray: paths, sideOrientation: 2 }, scene), parent, m, x, y, z);
  }

  /**
   * A band wrapping the trunk between angles (0 in front, π behind): each level gives its height
   * and the half-width and half-depth of the wrap there.
   */
  function shell(parent: TransformNode, m: StandardMaterial, from: number, to: number, levels: [number, number, number][], z = 0) {
    const paths = levels.map(([y, rx, rz]) => {
      const path: Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = from + ((to - from) * i) / 20, s = Math.sin(a), c = Math.cos(a);
        path.push(new Vector3(Math.sign(s) * Math.abs(s) ** 0.7 * rx, y, Math.sign(c) * Math.abs(c) ** 0.7 * rz));
      }
      return path;
    });
    return adopt(MeshBuilder.CreateRibbon("gearShell", { pathArray: paths, sideOrientation: 2 }, scene), parent, m, 0, 0, z);
  }

  function tube(parent: TransformNode, m: StandardMaterial, radius: number, points: [number, number, number][]) {
    const path = points.map(([x, y, z]) => new Vector3(x, y, z));
    const curve = path.length > 2 ? smooth(path) : path;
    return adopt(MeshBuilder.CreateTube("gearTube", { path: curve, radius, tessellation: 10, cap: 3 }, scene), parent, m);
  }
  function smooth(points: Vector3[]) {
    const out: Vector3[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      for (let k = 0; k < 8; k++) out.push(Vector3.CatmullRom(a, b, c, d, k / 8));
    }
    out.push(points[points.length - 1]);
    return out;
  }
  function disc(parent: TransformNode, m: StandardMaterial, diameter: number, depth: number, x: number, y: number, z: number, axis: "x" | "z") {
    const mesh = adopt(MeshBuilder.CreateCylinder("gearDisc", { diameter, height: depth, tessellation: 20 }, scene), parent, m, x, y, z);
    if (axis === "x") mesh.rotation.z = Math.PI / 2;
    else mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  function belt(hips: TransformNode) {
    shell(hips, webbing, 0, Math.PI * 2, [[0.07, 0.285, 0.25], [0.16, 0.285, 0.25]], 0.04);
    pad(hips, metal, 0.11, 0.07, 0.04, 0, 0.115, 0.295);
  }

  // Helmet fittings. The helmet itself is the model's own: centred near (0, 0.82, 0.07), 0.17 wide.
  const head = group("Head");
  if (outfit.helmet === 1) for (const side of [-1, 1]) {
    pad(head, webbing, 0.07, 0.09, 0.13, side * 0.19, 0.87, 0.08);
    disc(head, metal, 0.07, 0.05, side * 0.19, 0.87, 0.165, "z");
    disc(head, light, 0.048, 0.02, side * 0.19, 0.87, 0.195, "z");
  }
  if (outfit.helmet === 2) {
    for (const side of [-1, 1]) {
      disc(head, webbing, 0.16, 0.05, side * 0.185, 0.81, 0.04, "x");
      disc(head, light, 0.07, 0.015, side * 0.214, 0.81, 0.04, "x");
    }
    tube(head, metal, 0.011, [[-0.2, 0.86, 0.01], [-0.23, 1.0, -0.03], [-0.25, 1.14, -0.08]]);
    disc(head, light, 0.035, 0.035, -0.252, 1.155, -0.083, "x");
    tube(head, webbing, 0.012, [[0.2, 0.78, 0.07], [0.19, 0.71, 0.22], [0.08, 0.69, 0.29]]);
    pad(head, webbing, 0.06, 0.04, 0.04, 0.06, 0.69, 0.29);
  }

  const chest = group("Spine");
  const waist = group("Spine02");
  const hips = group("Hips");

  if (outfit.suit === 1) {
    // Plate carrier: front and back plates, cummerbund, shoulder straps, pouches, collar.
    const front: [number, number, number][] = [[0.24, 0.29, 0.3], [0.34, 0.3, 0.345], [0.5, 0.29, 0.34], [0.59, 0.2, 0.28]];
    shell(chest, fabric, -1.15, 1.15, front, 0.01);
    shell(chest, plate, -0.72, 0.72, [[0.36, 0.3, 0.362], [0.5, 0.29, 0.357], [0.56, 0.22, 0.31]], 0.01);
    shell(chest, fabric, Math.PI - 1.2, Math.PI + 1.2, [[0.24, 0.3, 0.33], [0.55, 0.29, 0.33]]);
    shell(waist, webbing, 0.9, Math.PI * 2 - 0.9, [[0.2, 0.29, 0.25], [0.3, 0.3, 0.27]], 0.03);
    for (const x of [-0.17, 0, 0.17]) {
      pad(waist, fabric, 0.14, 0.17, 0.09, x, 0.24, 0.335);
      pad(waist, webbing, 0.145, 0.055, 0.1, x, 0.315, 0.338);
      disc(waist, metal, 0.022, 0.012, x, 0.305, 0.392, "z");
    }
    for (const side of [-1, 1]) tube(chest, webbing, 0.035,
      [[side * 0.17, 0.54, 0.31], [side * 0.18, 0.65, 0.17], [side * 0.18, 0.66, -0.08], [side * 0.17, 0.54, -0.29]]);
    shell(chest, plate, -1.9, 1.9, [[0.59, 0.17, 0.2], [0.66, 0.18, 0.2]], 0.04);
    pad(chest, light, 0.14, 0.022, 0.012, 0, 0.525, 0.374);
    belt(hips);
    for (const [prefix, side] of [["Right", 1], ["Left", -1]] as const) {
      // Layered shoulder guard over the upper arm, and a knee guard.
      const shoulder = limb(`${prefix}Arm`, `${prefix}ForeArm`, 0.18, new Vector3(side, 0, 0), new Vector3(side * 0.37, 0.45, 0));
      pad(shoulder, plate, 0.27, 0.15, 0.31, 0, 0.04, 0);
      pad(shoulder, fabric, 0.25, 0.12, 0.28, 0, -0.08, 0);
      pad(shoulder, light, 0.02, 0.025, 0.16, side * 0.135, 0.04, 0);
      const knee = limb(`${prefix}UpLeg`, `${prefix}Leg`, 0.97, new Vector3(0, 0, 1), new Vector3(side * 0.16, -0.45, 0.06));
      pad(knee, plate, 0.17, 0.19, 0.08, 0, 0, 0.12);
      pad(knee, webbing, 0.26, 0.05, 0.25, 0, 0.02, 0);
    }
  } else if (outfit.suit === 2) {
    // Scout: light webbing harness, belt kit, thigh bag and a wrist screen.
    for (const side of [-1, 1]) {
      tube(chest, webbing, 0.026, [[side * 0.2, 0.23, 0.31], [side * 0.19, 0.42, 0.34], [side * 0.17, 0.59, 0.27],
        [side * 0.18, 0.66, 0.05], [side * 0.17, 0.57, -0.28]]);
      pad(chest, metal, 0.062, 0.045, 0.025, side * 0.19, 0.44, 0.355);
      pad(hips, fabric, 0.12, 0.14, 0.11, side * 0.25, 0.08, 0.2).rotation.y = side * 0.7;
    }
    tube(chest, webbing, 0.022, [[-0.19, 0.42, 0.34], [0, 0.4, 0.365], [0.19, 0.42, 0.34]]);
    pad(chest, light, 0.05, 0.03, 0.02, 0, 0.4, 0.385);
    pad(chest, fabric, 0.12, 0.1, 0.06, 0.1, 0.5, 0.33);
    belt(hips);
    const thigh = limb("RightUpLeg", "RightLeg", 0.45, new Vector3(1, 0, 0), new Vector3(0.2, -0.22, 0.05));
    pad(thigh, fabric, 0.09, 0.24, 0.17, 0.13, 0, 0.02);
    pad(thigh, webbing, 0.25, 0.045, 0.25, 0, 0.07, 0);
    pad(thigh, webbing, 0.25, 0.045, 0.25, 0, -0.07, 0);
    const wrist = limb("LeftForeArm", "LeftHand", 0.55, new Vector3(0, 1, 0), new Vector3(-0.48, 0.12, 0.05));
    pad(wrist, webbing, 0.15, 0.16, 0.15, 0, 0, 0);
    pad(wrist, light, 0.075, 0.1, 0.015, 0, 0, 0.083);
  }

  // Rank: bars on a patch, on the left of the chest.
  const badgeZ = outfit.suit === 1 ? 0.378 : outfit.suit === 2 ? 0.335 : 0.318;
  const badge = group("Spine");
  pad(badge, webbing, 0.115, 0.04 + outfit.badge * 0.034, 0.02, -0.12, 0.455 - outfit.badge * 0.017, badgeZ);
  for (let i = 0; i <= outfit.badge; i++) pad(badge, light, 0.085, 0.017, 0.012, -0.12, 0.455 - i * 0.034, badgeZ + 0.012);

  if (outfit.gear === 1) {
    // Oxygen: two bottles on the pack, with their valves and the hoses to the collar.
    for (const side of [-1, 1]) {
      const x = side * 0.13;
      const bottle = MeshBuilder.CreateCapsule("gearBottle", { height: 0.56, radius: 0.105, tessellation: 20, capSubdivisions: 8 }, scene);
      adopt(bottle, chest, metal, x, 0.34, -0.43);
      for (const y of [0.2, 0.46]) adopt(MeshBuilder.CreateTorus("gearClamp", { diameter: 0.215, thickness: 0.028, tessellation: 24 }, scene), chest, webbing, x, y, -0.43);
      disc(chest, webbing, 0.075, 0.06, x, 0.65, -0.43, "x");
      tube(chest, webbing, 0.022, [[x, 0.66, -0.43], [side * 0.27, 0.72, -0.25], [side * 0.25, 0.64, 0.06], [side * 0.1, 0.58, 0.29]]);
    }
    disc(chest, light, 0.04, 0.02, 0, 0.5, -0.5, "z");
  }
  if (outfit.gear === 2) {
    // Radio: a field set on the pack, whip aerial and handset lead.
    pad(chest, fabric, 0.36, 0.4, 0.18, 0, 0.34, -0.4);
    pad(chest, webbing, 0.37, 0.07, 0.19, 0, 0.5, -0.4);
    for (const x of [-0.09, -0.02]) disc(chest, metal, 0.04, 0.03, x, 0.44, -0.5, "z");
    pad(chest, light, 0.14, 0.06, 0.012, 0.04, 0.32, -0.494);
    tube(chest, metal, 0.012, [[0.13, 0.52, -0.4], [0.16, 0.9, -0.45], [0.2, 1.28, -0.55]]);
    disc(chest, light, 0.035, 0.035, 0.201, 1.29, -0.553, "x");
    tube(chest, webbing, 0.014, [[-0.16, 0.4, -0.42], [-0.3, 0.55, -0.2], [-0.24, 0.62, 0.1], [-0.17, 0.52, 0.31]]);
    pad(chest, webbing, 0.07, 0.11, 0.05, -0.17, 0.5, 0.34);
  }

  // The figure arrives later: attach once its bones exist, then keep limbs in step with each frame.
  const prefix = `astronaut-${body.name}-`;
  let bones: Map<string, TransformNode> | undefined;
  const observer = scene.onAfterAnimationsObservable.add(() => {
    if (!bones) {
      if (!scene.getTransformNodeByName(prefix + "Hips")) return;
      bones = new Map();
      for (const node of body.getDescendants(false)) {
        if (node instanceof TransformNode && node.name.startsWith(prefix)) bones.set(node.name.slice(prefix.length), node);
      }
      // Fitted in the body's standing frame, then handed to the bone, keeping that placement.
      const frame = body.computeWorldMatrix(true);
      for (const [node, name] of onBone) {
        const bone = bones.get(name);
        if (!bone) continue;
        const local = frame.multiply(Matrix.Invert(bone.computeWorldMatrix(true)));
        node.rotationQuaternion = new Quaternion();
        local.decompose(node.scaling, node.rotationQuaternion, node.position);
        node.parent = bone;
        root.onDisposeObservable.add(() => node.dispose());
      }
    }
    if (!onLimb.length) return;
    const toBody = Matrix.Invert(body.computeWorldMatrix(true));
    const joint = (name: string) => Vector3.TransformCoordinates(bones!.get(name)!.computeWorldMatrix(true).getTranslation(), toBody);
    for (const { node, from, to, t, out } of onLimb) {
      if (!bones.has(from) || !bones.has(to)) continue;
      const a = joint(from), b = joint(to);
      node.position.copyFrom(Vector3.Lerp(a, b, t));
      const up = a.subtract(b).normalize();
      // The side given to face outwards, squared against the limb.
      const face = out.subtract(up.scale(Vector3.Dot(out, up))).normalize();
      const z = Math.abs(out.z) > 0.5 ? face : Vector3.Cross(face, up).normalize();
      const x = Math.abs(out.z) > 0.5 ? Vector3.Cross(up, face).normalize() : Vector3.Cross(up, z).normalize();
      node.rotationQuaternion ??= new Quaternion();
      Quaternion.RotationQuaternionFromAxisToRef(x, up, z, node.rotationQuaternion);
    }
  });
  root.onDisposeObservable.add(() => scene.onAfterAnimationsObservable.remove(observer));

  return () => root.dispose(false, false);
}
