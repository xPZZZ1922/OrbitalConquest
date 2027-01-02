import { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { BiomeId } from "../strategic/biomes";
import { createBiomeTerrain } from "./biomeTerrain";
import { createCharacter, createLook } from "./characters";
import { flightSuit, flightSuitTint } from "./flightSuit";
import { orbitalView } from "./shipExterior";
import { buildHull } from "./shipHulls";
import { createShipyard } from "./spaceEffects";
import { loadModel } from "./loading";
import { readLivery } from "./livery";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import "@babylonjs/core/Engines/Extensions/engine.rawTexture";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture";
import "@babylonjs/loaders/glTF/2.0";
import { titanHull } from "./titanHull";
import { PAD_RADIUS, type Site } from "./deepFlightRules";

export function flightArt(scene: Scene, light: boolean) {
  function finish(hex: string, glow = false) {
    const mat = new StandardMaterial(hex, scene);
    mat.diffuseColor = Color3.FromHexString(hex);
    if (glow) {
      mat.disableLighting = true;
      mat.emissiveColor = mat.diffuseColor;
    }
    return mat;
  }
  const aqua = finish("#50efff", true), amber = finish("#ffae41", true);
  const steel = finish("#57647a"), basalt = finish("#504a50");
  const block = (parent: TransformNode, x: number, y: number, z: number, w: number, h: number, d: number, mat = steel) => {
    const part = MeshBuilder.CreateBox("plate", {width:w, height:h, depth:d}, scene);
    part.position.set(x,y,z);
    part.material = mat;
    part.parent = parent;
    return part;
  };

  function pilot(eva: boolean, landing: boolean) {
    const body = eva
      ? createCharacter(scene, "EVA", createLook(scene, "EVA", flightSuitTint(), aqua.emissiveColor), true).hitbox
      : new TransformNode("shuttle", scene);
    if (body instanceof Mesh) flightSuit(body);
    if (eva) {
      for (const side of [-1, 1]) {
        block(body, side*.22,.2,-.26,.12,.5,.19);
        block(body, side*.22,.05,-.36,.1,.1,.08,aqua);
      }
    } else {
      // Landing flies the player's own fighter, mining a harvester. The lofted hull stands in until the model loads.
      const livery = readLivery();
      const tint = Color3.FromHexString(livery.color);
      buildHull(body, landing ? "corvette" : "cargo", tint, light);
      scene.environmentTexture ??= new HDRCubeTexture("assets/realistic/sky_night_2k.hdr", scene, light ? 128 : 256, false, true, false, true);
      scene.environmentIntensity = .5;
      if (landing) createShipyard(scene, light)(body, finish(livery.jet, true), tint, "player");
      else harvester(body);
    }
    return body;
  }

  /** From nose to tail, once in the game. */
  const MINER_LENGTH = 4.8;
  const drills: TransformNode[] = [];
  let work: ((drilling: boolean) => void) | undefined;

  /** "Mining Ship" by vinish.dev, CC BY 4.0 (see public/assets/realistic/CREDITS.md). Built nose along +z. */
  function harvester(body: TransformNode) {
    const placeholder = body.getChildMeshes(true);
    loadModel("assets/realistic/ships/mining-ship.glb", scene).then((asset) => {
      if (scene.isDisposed) return;
      asset.addAllToScene();
      const holder = new TransformNode("harvester", scene);
      for (const node of asset.rootNodes) node.parent = holder;
      for (const group of asset.animationGroups) group.stop();
      const clip = (name: string) => asset.animationGroups.find((g) => g.name === name)!;
      const flight = clip("Fly Forward"), drilling = clip("Drill Rock");
      // Settle in the flight pose (legs up) before measuring.
      flight.start(true);
      flight.goToFrame(flight.from);
      clip("Beacon Turns").start(true);
      holder.computeWorldMatrix(true);
      const { min, max } = holder.getHierarchyBoundingVectors(true);
      const scale = MINER_LENGTH / Math.max(.001, max.z - min.z);
      holder.scaling.setAll(scale);
      holder.position = min.add(max).scale(-.5 * scale);
      holder.parent = body;
      for (const name of ["Drill_L", "Drill_R"]) {
        const drill = holder.getDescendants(false).find((n) => n.name === name) as TransformNode | undefined;
        if (!drill) continue;
        const tip = new TransformNode(name + "-tip", scene);
        tip.parent = drill;
        tip.position.z = 1.1;
        drills.push(tip);
      }
      let active = false;
      work = (on) => {
        if (on === active) return;
        active = on;
        if (on) {
          flight.pause();
          drilling.start(true);
        } else {
          drilling.stop();
          flight.play(true);
        }
      };
      for (const mesh of placeholder) mesh.dispose();
    }).catch((error: unknown) => console.warn("[mining] ship model failed to load", error));
  }

  function surface(biome: BiomeId) {
    scene.fogMode = Scene.FOGMODE_EXP2;
    const tint = Color3.FromHexString({oceanic:"#286975", desert:"#b36a38", glacial:"#91c9e7", volcanic:"#74332b"}[biome]);
    scene.fogColor = Color3.Lerp(tint, Color3.White(), .27);
    // A curved horizon at orbital height. The flat play area meets it below the mountain ring.
    const globe = MeshBuilder.CreateSphere("world", {diameter:540, segments:light ? 52 : 112}, scene);
    globe.position.y = -270.25;
    globe.material = finish("#ffffff");
    const points = globe.getVerticesData(VertexBuffer.PositionKind)!;
    const colors: number[] = [];
    for (let i=0; i<points.length; i+=3) {
      const x = points[i], y = points[i+1], z = points[i+2];
      const f = Math.sin(.053*x+Math.cos(z*.09)) + Math.cos(.065*z+y*.06) + Math.sin(.21*x+.14*z)*.5;
      const color = Color3.Lerp(tint.scale(.52+.16*f), scene.fogColor, Math.max(0, f*.44));
      colors.push(color.r,color.g,color.b,1);
    }
    globe.setVerticesData(VertexBuffer.ColorKind, colors);
    const stars = new Mesh("sky", scene);
    const sky: number[] = [];
    for (let i=0; i<3200; i++) sky.push(Math.random()*1900-950, -480, Math.random()*1900-950);
    stars.setVerticesData(VertexBuffer.PositionKind,sky);
    stars.isUnIndexed = true;
    const starlight = finish("#b8d9ff", true);
    starlight.pointsCloud = true;
    starlight.pointSize = 1.5;
    stars.material = starlight;
    const ground = MeshBuilder.CreateGround("basin", {width:80,height:80},scene);
    ground.material = finish(tint.toHexString());
    createBiomeTerrain(scene,biome,light);
    const pad = MeshBuilder.CreateCylinder("pad",{diameter:13,height:.24,tessellation:12},scene);
    pad.material = steel;
    for (const radius of [PAD_RADIUS, 2]) {
      const rim = MeshBuilder.CreateTorus("guidance",{diameter:radius*2,thickness:.16,tessellation:48},scene);
      rim.position.y = .15;
      rim.material = aqua;
    }
    for (let i=0;i<12;i++) {
      const a = i*Math.PI/6;
      block(pad,5.88*Math.sin(a),.2,5.88*Math.cos(a),.17,.24,.7,amber).rotation.y = a;
    }
    const shadow = MeshBuilder.CreateDisc("footprint",{radius:1.4,tessellation:32},scene);
    shadow.rotation.x = Math.PI/2;
    const shade = finish("#050b14");
    shade.alpha = .55;
    shadow.material = shade;
    return (x:number, y:number, z:number) => {
      const atmosphere = Math.max(0, 1-y/175);
      scene.clearColor = Color4.FromColor3(scene.fogColor.scale(atmosphere),1);
      scene.fogDensity = atmosphere*.009;
      shadow.position.set(x,.26,z);
    };
  }

  function orbit(eva: boolean, biome: BiomeId, name: string) {
    orbitalView(scene, biome, name);
    if (eva) titanHull(scene);
    const sites: {root: TransformNode; kind:Site; units:number; progress:number; radius:number}[] = [];
    function add(kind: Site, x:number, y:number, z:number) {
      const root = new TransformNode(kind,scene);
      root.position.set(x,y,z);
      const ore = kind === "energy" || kind === "minerals";
      const mark = kind === "energy" || kind === "salvage" ? aqua : amber;
      if (ore) {
        const rock = MeshBuilder.CreateIcoSphere("ore",{radius:2.2,subdivisions:2,flat:true},scene);
        rock.scaling.set(1,.83,1.07);
        rock.parent = root;
        rock.material = basalt;
        for (let i=0;i<12;i++) {
          const a = i*Math.PI/6;
          const vein = block(root, 1.98*Math.sin(a), .7*Math.cos(4*a), 2.04*Math.cos(a), .25,.88,.53,mark);
          vein.rotation.set(.25,a,.65);
        }
      } else if (kind === "repair") {
        block(root,0,-.33,0,3.3,.65,2);
        for (const s of [-1,1]) block(root,s*1.25,.06,0,.15,.09,1.8,mark);
        for (let i=-2;i<=2;i++) block(root,i*.36,.06,.12*Math.sin(i*3),.18,.16,1,mark).rotation.y=.24*i;
      } else {
        for (let i=-1;i<=1;i++) block(root, i*.91,0,0,.86,.76,1.55).rotation.z=i*.3;
        block(root,0,0,0,.98,.83,1.61,mark);
        block(root,0,0,0,1.07,.92,1.24);
      }
      sites.push({root,kind,units:ore ? 5 : 1,progress:0,radius:ore ? 2.55 : 1.6});
    }
    if (eva) {
      add("repair",0,1.17,-13);
      add("salvage",-11,8,-3);
      add("salvage",10,14,6);
      add("salvage",22,7,-20);
    } else {
      add("minerals",0,0,14);
      add("energy",11,4,22);
      add("minerals",-13,-4,27);
      add("energy",-16,9,7);
      add("minerals",23,-11,10);
      add("energy",0,-7,-15);
      const rubble = MeshBuilder.CreateIcoSphere("belt",{subdivisions:1},scene);
      rubble.material = steel;
      for (let i=0;i<(light ? 75 : 165);i++) {
        const part = i ? rubble.createInstance("fragment") : rubble;
        const a = i*2.39996, radius = 70+Math.random()*36;
        part.position.set(radius*Math.cos(a),Math.random()*50-25,radius*Math.sin(a));
        part.scaling.set(1,.72,1.42).scaleInPlace(.5+Math.random()*3);
        part.rotation.set(a,a*.53,0);
      }
    }
    return sites;
  }

  const beams = [0, 1].map(() => {
    const beam = MeshBuilder.CreateBox("laser",{width:.066,height:.066,depth:1},scene);
    beam.material = amber;
    beam.setEnabled(false);
    return beam;
  });
  /** One beam from `start`, or one from each drill of the harvester. */
  function laser(start: Vector3, end?: Vector3) {
    work?.(!!end);
    const from = drills.length ? drills.map((tip) => { tip.computeWorldMatrix(true); return tip.getAbsolutePosition(); }) : [start];
    beams.forEach((beam, i) => {
      beam.setEnabled(!!end && i < from.length);
      if (!end || i >= from.length) return;
      beam.position.copyFrom(Vector3.Center(from[i],end));
      beam.scaling.z = Vector3.Distance(from[i],end);
      beam.lookAt(end);
    });
  }
  return {pilot,surface,orbit,laser};
}
