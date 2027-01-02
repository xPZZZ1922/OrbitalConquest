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
    if (!eva) buildHull(body, landing ? "corvette" : "cargo", Color3.FromHexString("#ed9e41"), light);
    for (const side of [-1, 1]) {
      if (eva) block(body, side*.22,.2,-.26,.12,.5,.19);
      else if (!landing) {
        block(body, side*1.33,0,.85,.18,.26,1.45);
        block(body, side*1.33,0,1.6,.14,.16,.1,amber);
      }
      block(body, side*(eva ? .22 : .66), eva ? .05 : -.15, eva ? -.36 : -1.61,
        eva ? .1 : .29, eva ? .1 : .29, .08, aqua);
    }
    return body;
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

  const beam = MeshBuilder.CreateBox("laser",{width:.066,height:.066,depth:1},scene);
  beam.material = amber;
  beam.setEnabled(false);
  function laser(start: Vector3, end?: Vector3) {
    beam.setEnabled(!!end);
    if (!end) return;
    beam.position.copyFrom(Vector3.Center(start,end));
    beam.scaling.z = Vector3.Distance(start,end);
    beam.lookAt(end);
  }
  return {pilot,surface,orbit,laser};
}
