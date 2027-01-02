import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { layout, streets, type Lot } from "../strategic/settlements";
import type { PlanetBuilding } from "../strategic/types";
import { cityPlan, label, type TourOptions } from "./cityPlan";
import { groundEvents } from "./groundEvents";
import { walkingPad } from "./touchControls";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { createCharacter, createLook } from "./characters";
import { machine } from "./vehicles";
import type { DevelopTarget } from "../strategic/types";
import { tr, isEnglish } from "../core/language";
import { outposts } from "./outposts";

export function tour(
  engine: Engine,
  world: DevelopTarget,
  vehicle: number,
  cinema: boolean,
  exit: () => void,
  services = 0,
  orbit = false,
  options?: TourOptions,
) {
  const scene = new Scene(engine);
  const tint = Color3.FromHexString(
    {
      oceanic: "#234b60",
      desert: "#865c47",
      volcanic: "#552632",
      glacial: "#688593",
    }[world.biome?.id ?? "oceanic"],
  );
  scene.clearColor = Color4.FromColor3(tint, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.009;
  scene.fogColor = tint;
  const sky = new HemisphericLight("sky", new Vector3(0.24, 1, 0.4), scene);
  sky.intensity = 0.78;
  const sun = new DirectionalLight("sun", new Vector3(-1, -1, 0.5), scene);
  sun.diffuse = new Color3(1, 0.79, 0.56);
  const cam = new ArcRotateCamera(
    "landing",
    -Math.PI / 2,
    1.18,
    9,
    new Vector3(0, 1, 0),
    scene,
  );
  cam.attachControl(engine.getRenderingCanvas(), true);
  cam.lowerRadiusLimit = 4;
  cam.upperRadiusLimit = 110;
  cam.lowerBetaLimit = 0.1;
  cam.upperBetaLimit = 1.49;
  cam.panningSensibility = 0;
  cam.keysDown = [];
  cam.keysUp = [];
  cam.keysLeft = [];
  cam.keysRight = [];
  const mat = (color: string, lit = false) => {
    const m = new StandardMaterial(color, scene);
    m.diffuseColor = Color3.FromHexString(color);
    if (lit) m.emissiveColor = m.diffuseColor;
    return m;
  };
  const deck = mat("#263648"),
    metal = mat("#afbec6"),
    glass = mat("#2b607d"),
    gold = mat("#ffb645", true),
    aqua = mat("#4be4ff", true),
    green = mat("#5fc78c"),
    red = mat("#ff6458", true);
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m = metal,
  ) => {
    const mesh = MeshBuilder.CreateBox(
      "module",
      { width: w, height: h, depth: d },
      scene,
    );
    mesh.position.set(x, y, z);
    mesh.material = m;
    return mesh;
  };
  const tower = (
    x: number,
    y: number,
    z: number,
    d: number,
    h: number,
    m = metal,
    top = d,
  ) => {
    const mesh = MeshBuilder.CreateCylinder(
      "column",
      { height: h, diameterBottom: d, diameterTop: top, tessellation: 16 },
      scene,
    );
    mesh.position.set(x, y, z);
    mesh.material = m;
    return mesh;
  };
  const terrain = mat("#304051");
  terrain.diffuseColor = tint.scale(0.75);
  const globe = MeshBuilder.CreateSphere(
    "crust",
    { diameter: 184, segments: 64 },
    scene,
  );
  globe.position.y = -92;
  const crust = mat("#ffffff");
  crust.specularColor = new Color3(0.15, 0.18, 0.22);
  globe.material = crust;
  const coords = globe.getVerticesData(VertexBuffer.PositionKind);
  if (coords) {
    const colors: number[] = [];
    const earth = Color3.FromHexString(
      {
        oceanic: "#729c79",
        desert: "#df9556",
        volcanic: "#b14f34",
        glacial: "#9dd8ea",
      }[world.biome?.id ?? "oceanic"],
    );
    const seed = world.key.split("").reduce((n, c) => n + c.charCodeAt(0), 0);
    for (let i = 0; i < coords.length; i += 3) {
      const x = coords[i] * 0.07,
        y = coords[i + 1] * 0.07,
        z = coords[i + 2] * 0.07;
      const noise =
        Math.sin(seed + x + Math.cos(z)) +
        Math.cos(y * 1.6 + 2 * z) +
        0.53 * Math.sin(x * 3.1 + y * 1.77 - z * 0.6) +
        0.29 * Math.cos(z * 5 - y * 3);
      const color = Color3.Lerp(
        tint,
        earth,
        Math.max(0, Math.min(1, (noise - 0.06) * 1.6)),
      );
      const clouds = Math.max(
        0,
        Math.sin(5 * y + 1.5 * Math.sin(x) + z * 0.5) * Math.sin(z + x) - 0.62,
      );
      const pixel = Color3.Lerp(color, Color3.White(), clouds);
      colors.push(pixel.r, pixel.g, pixel.b, 1);
    }
    globe.setVerticesData(VertexBuffer.ColorKind, colors);
  }
  tower(0, -2.6, 0, 59, 5.1, terrain);
  const rim = MeshBuilder.CreateTorus(
    "atmosphere",
    { diameter: 186, thickness: 1.2, tessellation: 128 },
    scene,
  );
  rim.position.y = -92;
  rim.material = aqua;
  for (let i = 0; i < 60; i++) {
    const a = 2.4 * i,
      r = 42 + 42 * Math.abs(Math.sin(2.2 * i));
    const land = tower(
      Math.cos(a) * r,
      Math.sqrt(92 * 92 - r * r) - 92,
      Math.sin(a) * r,
      7 + 7 * Math.sin(a) ** 2,
      3 + 3 * Math.cos(a) ** 2,
      terrain,
      3,
    );
    land.rotation.z = (-Math.cos(a) * r) / 92;
    land.rotation.x = (Math.sin(a) * r) / 92;
  }
  for (let i = 0; i < 48; i++) {
    const a = i * 2.4,
      r = 55 + 25 * Math.sin(i * 7);
    if (r > 35)
      tower(
        Math.cos(a) * r,
        Math.sqrt(92 * 92 - r * r) - 92,
        Math.sin(a) * r,
        17,
        12 + Math.sin(i) * 9,
        terrain,
        3,
      );
  }
  const ground = tower(0, 0, 0, 52, 0.08, deck);
  ground.receiveShadows = true;
  for (const radius of [5, 13, 23]) {
    const line = MeshBuilder.CreateTorus(
      "guide",
      { diameter: radius * 2, thickness: 0.075, tessellation: 100 },
      scene,
    );
    line.position.y = 0.06;
    line.material = aqua;
  }
  const district = options?.district ?? { jobs: [], services };
  const asphalt = mat("#111c2c");
  const shadows = new ShadowGenerator(matchMedia("(pointer: coarse)").matches ? 512 : 1024, sun);
  shadows.bias = 0.0008;
  shadows.normalBias = 0.045;
  shadows.usePercentageCloserFiltering = true;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 145;
  sun.shadowFrustumSize = 62;
  const coverFarm = mat("#80ffa2"), coverShield = mat("#62d7ff");
  const plaza = tower(0, 0.07, 0, 3, 0.09, asphalt);
  plaza.receiveShadows = true;
  let lots = new Map<PlanetBuilding, Lot>();
  let plots: (Lot & { b: PlanetBuilding })[] = [];
  let traffic: { car: Mesh; road: ReturnType<typeof streets>[number] }[] = [];
  let city: AbstractMesh[] = [];
  function rebuild() {
    for (const m of city) if (!m.isDisposed()) m.dispose();
    const first = scene.meshes.length;
    lots = layout(world.buildings, district, options?.queued ?? (() => false));
    plots = [...lots].map(([b, { x, z, radius }], i) => {
      const h = 2 + b.level * 0.68;
      const lamp = b.damaged
        ? red
        : b.id === "farm"
          ? green
          : i % 2
            ? gold
            : aqua;
      tower(x, 0.2, z, 7.6, 0.45, metal);
      tower(x, 0.46, z, 7.2, 0.1, lamp);
      tower(x, 0.65, z, 7.1, 0.32, deck);
      if (!b.level) {
        for (const side of [-1, 1]) box(x + side * 2, 1.2, z, 0.15, 1.6, 3, gold);
      } else if (b.id === "shield" || b.id === "farm") {
        for (let j = 0; j < 3; j++)
          tower(
            x + Math.cos(j * 2) * 1.3,
            h / 3 + 0.8,
            z + Math.sin(j * 2) * 1.3,
            1.6,
            h * 0.66,
            green,
          );
        const dome = MeshBuilder.CreateSphere(
          "dome",
          { diameter: 6.8, slice: 0.5 },
          scene,
        );
        const cover = b.id === "farm" ? coverFarm : coverShield;
        cover.alpha = 0.45;
        dome.material = cover;
        dome.position.set(x, 0.8, z);
        dome.scaling.y = 1 + h * 0.13;
      } else if (
        ["factory", "warehouse", "missileBattery", "minefield"].includes(b.id)
      ) {
        for (let j = -1; j <= 1; j++) {
          tower(x + j * 1.8, 0.8 + h / 2, z, 1.6, h, metal);
          tower(x + j * 1.8, h + 0.8, z, 1.7, 0.45, lamp);
          tower(
            x + j * 1.8,
            h + 1.6,
            z,
            1.6,
            1.25,
            deck,
            b.id === "missileBattery" ? 0 : 1.3,
          );
        }
      } else {
        for (let j = 0; j < b.level; j++) {
          const width = Math.max(1.2, 4.4 - j * 0.18);
          box(x, 1.15 + j * 0.68, z, width, 0.6, width, glass);
          box(x, 1.46 + j * 0.68, z, width + 0.14, 0.11, width + 0.14, lamp);
        }
        tower(x, h, z, 1.6, 2, metal, 0.25);
        if (b.id === "generator" || b.id === "satellite")
          box(x, h + 0.7, z, 6, 0.22, 3, glass).rotation.x = 0.45;
        if (b.id === "flak" || b.id === "extractor")
          tower(x, h + 1, z, 0.68, 4.5, deck).rotation.z = 0.94;
      }
      return { x, z, b, radius };
    });
    const serviceNames = isEnglish()
      ? [
          "Hospital",
          "University",
          "Shopping center",
          "Spaceport",
          "Maintenance center",
        ]
      : [
          "Hôpital",
          "Université",
          "Centre commercial",
          "Spatioport",
          "Centre de maintenance",
        ];
    for (let i = 0; i < 5; i++) {
      if (!(services & (1 << i))) continue;
      const a = (i * 2 * Math.PI) / 5,
        x = 24 * Math.sin(a),
        z = 24 * Math.cos(a);
      tower(x, 0.1, z, 5, 0.3, deck);
      const light = [red, aqua, gold, aqua, green][i];
      if (i === 0) {
        box(x, 1.5, z, 3, 3, 3);
        box(x, 3.6, z, 2, 0.45, 0.4, light);
        box(x, 3.6, z, 0.45, 2, 0.4, light);
      }
      if (i === 1) {
        for (let side = -1; side <= 1; side++) {
          box(x + side * 1.25, 2, z, 1, 4, 2, glass);
        }
        box(x, 4, z, 4, 0.3, 2, light);
      }
      if (i === 2) {
        for (let j = 0; j < 3; j++) {
          tower(x, 0.75 + j, z, 4 - j * 0.4, 1, glass);
          tower(x, 1.25 + j, z, 4 - j * 0.4, 0.1, light);
        }
      }
      if (i === 3) {
        tower(x, 0.3, z, 4, 0.1, light);
        tower(x, 0.4, z, 3.5, 0.1, deck);
      }
      if (i === 4) {
        box(x, 1, z, 3, 2, 3);
        box(x, 1, z - 1.5, 2, 1.8, 0.15, deck);
        box(x, 2, z, 3, 0.25, 3, light);
      }
      plots.push({
        x,
        z,
        radius: 2.5,
        b: {
          id: "service" + i,
          level: 1,
          name: serviceNames[i],
          icon: "",
          baseCost: 0,
          costGrowth: 1,
        },
      });
    }
    traffic = streets(plots).flatMap((road, i) => {
        const { x, z, dx, dz, length, angle } = road;
        const midX = x + dx * length / 2, midZ = z + dz * length / 2;
        const pave = box(midX, 0.08, midZ, 2.3, 0.075, length + 0.45, asphalt);
        pave.rotation.y = angle;
        pave.receiveShadows = true;
        for (const side of [-1, 1]) {
          box(midX + side * dz, 0.13, midZ - side * dx, 0.06, 0.04, length, aqua).rotation.y = angle;
        }
        if (length < 2.5) return [];
        const car = box(0, 0.26, 0, 0.55, 0.35, 1.2, i % 2 ? metal : glass);
        const window = box(0, 0.19, 0, 0.43, 0.17, 0.6, deck);
        window.parent = car;
        const lights = box(0, 0.02, 0.61, 0.45, 0.08, 0.04, i % 2 ? aqua : gold);
        lights.parent = car;
        return [{ car, road }];
      });
    city = scene.meshes.slice(first);
    for (const mesh of city) if (mesh.position.y > 0.35 && !mesh.parent) shadows.addShadowCaster(mesh);
  }
  rebuild();
  const shuttle = tower(0, 0, 0, 1.2, 3, metal, 0.2);
  const fins = box(0, -0.85, 0, 2.7, 0.26, 0.7, glass);
  fins.parent = shuttle;
  const flame = tower(0, -2, 0, 0.28, 1.1, aqua, 0.85);
  flame.parent = shuttle;
  let clock = 0, day = 1;
  function daylight(dt: number) {
    district.daylight = ((district.daylight ?? 0) + dt) % 120;
    const phase = district.daylight * Math.PI / 60;
    const elevation = Math.cos(phase);
    day = Math.min(1, Math.max(0, elevation * 2 + 0.35));
    sky.intensity = 0.22 + 0.53 * day;
    sun.intensity = 0.1 + 0.95 * day;
    sun.position.set(58 * Math.sin(phase), 14 + 48 * Math.max(0, elevation), -26);
    sun.setDirectionToTarget(Vector3.Zero());
    sun.diffuse.set(0.46 + day * 0.54, 0.55 + day * 0.21 + 0.22 * Math.max(0, elevation), 0.95 - 0.48 * day + 0.41 * Math.max(0, elevation));
    scene.fogColor = tint.scale(0.15 + 0.85 * day);
    for (const m of [aqua, gold, glass]) m.emissiveColor = m.diffuseColor.scale((1 - day) * 0.95 + (m === glass ? 0.04 : 0.35));
  }
  function transit(dt: number) {
    clock += dt;
    traffic.forEach(({ car, road }, i) => {
      const { x, z, length, dx, dz, angle } = road;
      const t = (clock * 2.3 / (length - 1.4) + i * 0.37) % 2;
      const sign = t < 1 ? 1 : -1;
      const d = 0.7 + (1 - Math.abs(t - 1)) * (length - 1.4);
      car.setEnabled(day > 0.2 || i % 2 === 0);
      car.position.set(x + d * dx + sign * 0.4 * dz, 0.33, z + d * dz - sign * 0.4 * dx);
      car.rotation.y = angle + (sign < 0 ? Math.PI : 0);
    });
    const t = (clock % 18) / 18;
    const h = Math.max(0, (Math.sin(t * Math.PI) - 0.24) / 0.76);
    const pad = plots.find((p) => p.b.id === "service3");
    shuttle.position.set(
      (pad?.x ?? -5) + h * h * 23,
      2 + h * h * 98,
      pad?.z ?? 0,
    );
    shuttle.rotation.z = -h * 0.35;
    flame.isVisible = h > 0;
  }
  const body = createCharacter(
    scene,
    "visitor",
    createLook(scene, "visitor", Color3.White(), Color3.Teal()),
    false,
  );
  const p = body.hitbox;
  p.position.set(0, 1, 0);
  if (!options?.guest) outposts(scene, {
    position: () => p.position,
    active: () => !document.hidden && !orbit && !editor?.active && !options?.life.disaster,
    extract: () => {
      if (world.storage.minerals < world.capacity) world.storage.minerals += 1;
    },
  });
  const wheels = machine(scene, p, vehicle);
  const bar = document.createElement("section");
  bar.className = "oc-battle oc-tour";
  const title = document.createElement("b");
  bar.append(title);
  const editor = options && !options.guest ? cityPlan(scene, cam, ground, world, options, bar, () => lots, p.position, rebuild) : undefined;
  const events = groundEvents(scene, world, options, bar, box, tower, mat, rebuild);
  shadows.addShadowCaster(p);
  const pad=walkingPad(engine.getRenderingCanvas()!);
  bar.classList.toggle("oc-walk",!!pad);
  scene.onDisposeObservable.add(()=>pad?.dispose());
  scene.onBeforeRenderObservable.add(()=>pad?.visible(bar.style.display!=="none"&&!document.querySelector(".oc-range")));
  const keys = new Set<string>();
  const down = (e: KeyboardEvent) => {
    if (e.key === "Escape") { if (editor?.active) editor.close(); else leave(); }
    else keys.add(e.key.toLowerCase());
  };
  const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const clear = () => keys.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  function leave() {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
    bar.remove();
    scene.dispose();
    exit();
  }
  for (const [text, key] of [
    ["←", "a"],
    ["↑", "w"],
    ["↓", "s"],
    ["→", "d"],
    [tr("Retour en orbite"), ""],
  ]) {
    if(pad&&key&&key!=="e")continue;
    const b = document.createElement("button");
    b.textContent = text;
    if (key) {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        keys.add(key);
      };
      b.onlostpointercapture = () => keys.delete(key);
    } else b.onclick = leave;
    bar.append(b);
  }
  document.body.append(bar);
  let elapsed = orbit ? 0 : cinema ? 1.5 : 3;
  cam.upperRadiusLimit = 375;
  const orbitButton = document.createElement("button");
  bar.append(orbitButton);
  const orbitLabel = () => {
    orbitButton.textContent = orbit
      ? isEnglish()
        ? "Land"
        : "Atterrir"
      : isEnglish()
        ? "Orbit"
        : "Orbite";
  };
  orbitLabel();
  orbitButton.onclick = () => {
    orbit = !orbit;
    orbitLabel();
    if (orbit) {
      cam.radius = 263;
      cam.beta = 0.84;
    }
    elapsed = 0;
  };
  if (orbit) {
    cam.radius = 263;
    cam.beta = 0.84;
  }
  scene.onBeforeRenderObservable.add(() => {
    if (document.hidden) return;
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
    bar.classList.toggle("orbiting", orbit);
    if (editor) editor.trigger.hidden = orbit || elapsed < 3 || !!options?.life.disaster;
    daylight(dt);
    transit(dt);
    events(dt, p.position, orbit || elapsed < 3 || !!editor?.active, cam);
    if (editor?.active) { editor.frame(); return; }
    if (orbit) {
      cam.target.set(0, -85, 0);
      cam.lowerRadiusLimit = 135;
      cam.alpha += dt * 0.045;
      scene.fogDensity = 0.00045;
      scene.clearColor = new Color4(0.01, 0.025, 0.055, 1);
      title.textContent =
        world.getName() +
        " · " +
        plots.length +
        " " +
        (isEnglish() ? "buildings" : "bâtiments");
      return;
    }
    cam.lowerRadiusLimit = 4;
    if (elapsed < 3) {
      elapsed += dt;
      const t = Math.max(0, 1 - elapsed / 3);
      cam.beta = 1.18 - 0.34 * t;
      cam.radius = 9 + 254 * t * t;
      cam.target.set(0, 1.6 - 86.6 * t * t, 0);
      scene.fogDensity = 0.00045 + 0.00855 * (1 - t) ** 4;
      scene.clearColor = Color4.FromColor3(tint.scale(1 - t), 1);
      title.textContent = world.getName();
      return;
    }
    scene.clearColor = Color4.FromColor3(scene.fogColor, 1);
    const held = (...k: string[]) => Number(k.some((x) => keys.has(x)));
    const f = held("z", "w", "arrowup") - held("s", "arrowdown")+(pad?.stick.y??0),
      r = held("d", "arrowright") - held("a", "q", "arrowleft")+(pad?.stick.x??0);
    const move = new Vector3(
      -Math.cos(cam.alpha) * f - Math.sin(cam.alpha) * r,
      0,
      -Math.sin(cam.alpha) * f + Math.cos(cam.alpha) * r,
    );
    const step = dt * [5, 10, 6, 5][vehicle];
    if (f || r) {
      move.normalize().scaleInPlace(step);
      const next = p.position.add(move);
      if (
        next.length() < 26 &&
        !plots.some((v) => Math.hypot(v.x - next.x, v.z - next.z) < v.radius + 0.4)
      ) {
        p.position.copyFrom(next);
        wheels(step);
      }
      p.rotation.y = Math.atan2(move.x, move.z);
    }
    body.animate(dt, !!(r || f) && vehicle !== 1 && vehicle !== 2);
    cam.target.copyFrom(p.position);
    cam.target.y = 1.6;
    const near = plots.find(
      (v) => Math.hypot(v.x - p.position.x, v.z - p.position.z) < 8,
    );
    title.textContent = near
      ? tr(near.b.name) + " · " + (near.b.level || label("Chantier", "Queued"))
      : world.getName() + (pad?"":" · ZQSD / WASD");
    title.textContent += day < 0.25 ? label(" · Nuit", " · Night") : "";
  });
  return scene;
}
