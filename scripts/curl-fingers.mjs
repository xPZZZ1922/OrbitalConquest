// The astronaut model has flat open gloves and no finger bones, so a handle goes straight through them.
// This bends the fingers of both gloves into a grip, in the model's rest pose. Run once on the original file:
//   node scripts/curl-fingers.mjs original.glb public/assets/realistic/astronaut/astronaut.glb
import { readFileSync, writeFileSync } from "node:fs";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";

const [input, output] = process.argv.slice(2);
const glb = readFileSync(input);
const jsonLength = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength));
const binStart = 20 + jsonLength + 8;
const SIZE = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function accessor(index) {
  const a = gltf.accessors[index];
  const view = gltf.bufferViews[a.bufferView];
  const size = SIZE[a.componentType];
  const width = WIDTH[a.type];
  const stride = view.byteStride ?? size * width;
  const start = binStart + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const at = (i, k) => start + i * stride + k * size;
  const read = (i, k) => {
    if (a.componentType === 5126) return glb.readFloatLE(at(i, k));
    const raw = size === 1 ? glb.readUInt8(at(i, k)) : size === 2 ? glb.readUInt16LE(at(i, k)) : glb.readUInt32LE(at(i, k));
    return a.normalized ? raw / (2 ** (8 * size) - 1) : raw;
  };
  return { count: a.count, componentType: a.componentType, read, write: (i, k, value) => glb.writeFloatLE(value, at(i, k)) };
}

const skin = gltf.skins[0];
const inverse = accessor(skin.inverseBindMatrices);
const joint = (name) => {
  const slot = skin.joints.findIndex((n) => gltf.nodes[n].name === name);
  const toLocal = Matrix.FromArray(Array.from({ length: 16 }, (_, k) => inverse.read(slot, k)));
  const toModel = Matrix.Invert(toLocal);
  return { slot, toLocal, position: toModel.getTranslation() };
};

for (const side of ["Left", "Right"]) {
  const hand = joint(`${side}Hand`);
  const forearm = joint(`${side}ForeArm`);
  const along = hand.position.subtract(forearm.position).normalize();
  for (const primitive of gltf.meshes.flatMap((m) => m.primitives)) {
    const positions = accessor(primitive.attributes.POSITION);
    const normals = accessor(primitive.attributes.NORMAL);
    const joints = accessor(primitive.attributes.JOINTS_0);
    const weights = accessor(primitive.attributes.WEIGHTS_0);
    if (positions.componentType !== 5126 || normals.componentType !== 5126) throw new Error("expected float geometry");
    const vector = (source, i) => new Vector3(source.read(i, 0), source.read(i, 1), source.read(i, 2));
    const glove = [];
    for (let i = 0; i < positions.count; i++) {
      let weight = 0;
      for (let k = 0; k < 4; k++) if (joints.read(i, k) === hand.slot) weight += weights.read(i, k);
      if (weight > 0.5) glove.push(i);
    }
    const length = glove.reduce((max, i) => Math.max(max, Vector3.Dot(vector(positions, i).subtract(hand.position), along)), 0);

    // The palm faces the thinnest way through the glove, towards the body in this rest pose.
    const inward = new Vector3(-Math.sign(hand.position.x), 0, 0);
    let palm = inward.subtract(along.scale(Vector3.Dot(inward, along))).normalize();
    const across = Vector3.Cross(along, palm).normalize();
    let thinnest = Infinity;
    const first = palm;
    for (let step = -18; step <= 18; step++) {
      const angle = (step * Math.PI) / 72;
      const candidate = first.scale(Math.cos(angle)).add(across.scale(Math.sin(angle)));
      const depths = glove.map((i) => Vector3.Dot(vector(positions, i).subtract(hand.position), candidate));
      const mean = depths.reduce((a, b) => a + b, 0) / depths.length;
      const spread = depths.reduce((a, b) => a + (b - mean) ** 2, 0) / depths.length;
      if (spread < thinnest) [thinnest, palm] = [spread, candidate];
    }

    const knuckle = length * 0.42;
    const radius = (length - knuckle) / 3.6;
    const middle = glove.reduce((sum, i) => sum + Vector3.Dot(vector(positions, i).subtract(hand.position), palm), 0) / glove.length;
    const axis = Vector3.Cross(along, palm).normalize();
    for (const i of glove) {
      const p = vector(positions, i).subtract(hand.position);
      const d = Vector3.Dot(p, along);
      if (d <= knuckle) continue;
      const angle = (d - knuckle) / radius;
      const depth = Vector3.Dot(p, palm) - middle;
      const sideways = Vector3.Dot(p, axis);
      const reach = radius - Math.min(depth, radius * 0.8);
      const bent = along
        .scale(knuckle + reach * Math.sin(angle))
        .add(palm.scale(middle + radius - reach * Math.cos(angle)))
        .add(axis.scale(sideways))
        .add(hand.position);
      const turn = Matrix.RotationAxis(Vector3.Cross(along, palm).normalize(), angle);
      const normal = Vector3.TransformNormal(vector(normals, i), turn).normalize();
      // RotationAxis may turn either way: keep the one that takes the finger direction to the palm.
      const check = Vector3.TransformNormal(along, Matrix.RotationAxis(axis, 0.1));
      const fixed = Vector3.Dot(check, palm) > 0 ? normal : Vector3.TransformNormal(vector(normals, i), Matrix.RotationAxis(axis, -angle)).normalize();
      [bent.x, bent.y, bent.z].forEach((v, k) => positions.write(i, k, v));
      [fixed.x, fixed.y, fixed.z].forEach((v, k) => normals.write(i, k, v));
    }

    // Where a handle sits, in the hand bone's own space.
    const centre = hand.position.add(along.scale(knuckle)).add(palm.scale(middle + radius));
    const local = (point) => Vector3.TransformCoordinates(point, hand.toLocal);
    const direction = (v) => Vector3.TransformNormal(v, hand.toLocal).normalize();
    const show = (v) => `[${v.asArray().map((x) => +x.toFixed(4)).join(", ")}]`;
    console.log(side, "glove vertices", glove.length, "length", length.toFixed(3), "radius", radius.toFixed(3));
    console.log(`  grip ${show(local(centre))} fingers ${show(direction(along))} palm ${show(direction(palm))}`);
  }
}
writeFileSync(output, glb);
