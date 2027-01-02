import type { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { createEngineHum, playSfx } from "../core/AudioManager";
import { isLowQuality } from "../core/settings";
import { tr } from "../core/language";
import { HULL_LAYER } from "./titanHull";
import { flightHud } from "./deepFlightHud";
import { flightArt } from "./deepFlightArt";
import { Approach, HOLD, PAD_RADIUS, SAFE_SPEED, Sortie, clamp } from "./deepFlightRules";
import type { MissionContext, MissionResult } from "./missions";

export type DeepFlightContext = Omit<MissionContext,"kind"> & {kind:"landing"|"mining"|"eva"};
export type DeepFlightResult = MissionResult & {repaired?: number};

export function createDeepFlightScene(engine: Engine, context: DeepFlightContext, onEnd: (result: DeepFlightResult) => void) {
  const scene = new Scene(engine);
  const landing = context.kind === "landing", eva = context.kind === "eva", mining = context.kind === "mining";
  const biome = context.biome ?? "oceanic";
  const camera = new FreeCamera("chase",new Vector3(0,4,-10),scene);
  camera.minZ = .15;
  camera.maxZ = 2000;
  camera.layerMask |= HULL_LAYER;
  const fill = new HemisphericLight("fill",Vector3.Up(),scene);
  fill.intensity = .72;
  const sun = new DirectionalLight("sun",new Vector3(1,-1,.5),scene);
  sun.intensity = 1.3;
  const art = flightArt(scene,isLowQuality());
  const player = art.pilot(eva,landing);
  const position = player.position;
  const surface = landing ? art.surface(biome) : null;
  const sites = landing ? [] : art.orbit(eva,biome,context.planetName);
  const sortie = new Sortie();
  const velocity = Vector3.Zero();
  const names = {minerals:"Gisement de minerais",energy:"Cristaux d’énergie",repair:"Brèche",salvage:"Débris"};
  let yaw = 0, pitch = 0, target = 0, alertTime = 0, elapsed = 0;
  let approach = new Approach(), started = false, closed = false;
  if (eva) position.set(0,5,-24);
  function aim() {
    const site = sites[target];
    if (!site) return;
    const delta = site.root.position.subtract(position);
    yaw = Math.atan2(delta.x,delta.z);
    pitch = clamp(Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),1.5);
  }
  function cycle() {
    for (let i = 0; i < sites.length; i++) {
      target = (target+1)%sites.length;
      if (sites[target].units > 0) { aim(); return; }
    }
  }
  aim();
  function finish(landed = false) {
    if (closed) return;
    closed = true;
    // The caller disposes the scene. Never do that from inside its render pass.
    queueMicrotask(()=>{ if (!scene.isDisposed) onEnd(sortie.result(landed)); });
  }
  const hud = flightHud(engine.getRenderingCanvas()!,landing,mining,{
    cycle,
    look(dx,dy) { yaw += dx; pitch = clamp(pitch+dy,1.5); },
    exit:()=>finish(),
    drop:ore=>sortie.jettison(ore),
    retry() {
      approach = new Approach();
      started = false;
      hud.retry.hidden = true;
      hud.info.hidden = false;
    },
  });
  const hum = createEngineHum();
  hud.title.textContent = tr(landing ? "Approche orbitale" : eva ? "Sortie extravéhiculaire" : "Prospection laser") + " · " + context.planetName;
  function stepLanding(dt:number) {
    const a = approach;
    if (!hud.retry.hidden) return;
    started ||= !!(hud.x || hud.z || hud.active);
    if (started) a.step(dt,clamp(hud.x),clamp(hud.z),hud.active);
    position.set(a.x,a.altitude+1,a.z);
    player.rotation.set(a.vz*.026,0,-a.vx*.045);
    surface!(a.x,a.altitude,a.z);
    const dive = Math.min(1,a.altitude/180);
    camera.position.copyFrom(position).addInPlace(new Vector3(0,10+6*dive,-9+7*dive));
    camera.setTarget(position.add(new Vector3(0,-1,1)));
    const dx = a.x > 0 ? "←" : "→", dz = a.z > 0 ? "↓" : "↑";
    const safe = a.speed <= SAFE_SPEED;
    hud.stats.textContent = Math.ceil(a.altitude)+" m  ·  "+a.speed.toFixed(1)+" m/s\n"+
      tr("Écart")+"  "+dx+" "+Math.abs(a.x).toFixed(1)+" m   "+dz+" "+Math.abs(a.z).toFixed(1)+" m";
    hud.hint.textContent = !started ? tr(hud.touch ? "Poussez le manche pour descendre" : "Appuyez sur une flèche pour descendre")
      : tr(safe ? "Vitesse sûre" : a.altitude > 28 ? "Orbite" : "Freinez") + "  ·  " + a.miss.toFixed(1) + " / " + PAD_RADIUS + " m";
    hud.hint.style.color = safe && a.miss <= PAD_RADIUS ? "#76ffb9" : "#ffca76";
    if (hud.touch && started) hud.info.hidden = true;
    hum.set(started ? hud.active ? .8 : .25 : 0);
    if (a.altitude > 0) return;
    hum.set(0);
    if (a.landed) {
      playSfx("claim");
      finish(true);
    } else {
      playSfx("hurt");
      hud.retry.textContent = tr(safe ? "Hors piste · recommencer" : "Impact · recommencer");
      hud.retry.hidden = false;
    }
  }

  function stepOrbit(dt:number) {
    const forward = new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const right = new Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const up = Vector3.Cross(forward,right);
    const thrust = forward.scale(hud.z).addInPlace(right.scale(hud.x));
    if (thrust.lengthSquared()>1) thrust.normalize();
    velocity.addInPlace(thrust.scale(dt*(eva ? 8 : 26)));
    velocity.scaleInPlace(Math.exp(-dt*(hud.active ? 7 : eva ? 1.4 : 2.5)));
    position.addInPlace(velocity.scale(dt));
    // Keep the suit above the dorsal plating and within its tether.
    if (eva) position.y = Math.max(position.y,position.z > -7 && Math.abs(position.x)<8 ? 5.4 : 2.55);
    if (position.length()>55) position.normalize().scaleInPlace(55);
    let alignment = -1;
    for (const [index,site] of sites.entries()) {
      if (!site.units) continue;
      if (site.kind !== "repair") {
        site.root.rotation.y += dt*.24;
        site.root.rotation.z += dt*.1;
      }
      const towards = site.root.position.subtract(position);
      const distance = towards.length();
      towards.normalize();
      const buffer = site.radius + (eva ? .9 : 2);
      if (distance < buffer) position.subtractInPlace(towards.scale(buffer-distance));
      const dot = Vector3.Dot(towards,forward);
      if (dot > alignment) { alignment = dot; target = index; }
    }
    player.rotation.set(-pitch,yaw,-velocity.dot(right)*.044);
    camera.position.copyFrom(position).subtractInPlace(forward.scale(eva ? 4.1 : 8)).addInPlace(up.scale(eva ? 1.9 : 3.8));
    if (eva) camera.position.y = Math.max(camera.position.y,2.45);
    camera.setTarget(position.add(forward.scale(eva ? 7 : 13)));
    const site = sites[target];
    const distance = Vector3.Distance(site.root.position,position);
    const range = eva ? 7 : 16;
    const full = sortie.load >= HOLD;
    const locked = site.units > 0 && !full && alignment > .94 && distance <= range;
    const firing = hud.active && locked;
    const origin = position.add(right.scale(eva ? .42 : 1.33)).addInPlace(forward.scale(eva ? 1.15 : 1.61));
    art.laser(origin,firing ? site.root.position : undefined);
    hum.set(firing ? .7 : Math.min(.45,velocity.length()*.07));
    if (firing) {
      site.progress += dt/(eva ? 2.3 : .78);
      if (site.progress >= 1 && sortie.collect(site.kind)) {
        playSfx("claim");
        site.progress = 0;
        site.units--;
        if (!site.units) {
          site.root.setEnabled(false);
          cycle();
        } else site.root.scaling.scaleInPlace(.94);
      }
    }
    const cargo = sortie.cargo;
    hud.stats.textContent = eva
      ? tr(sortie.repaired ? "Coque réparée" : "Brèche") + "  ·  " + (sortie.repaired ? "+25 %" : "0 %") + "\n"+tr("Débris récupérés")+"  "+sortie.salvaged+"/3"
      : tr("Soute")+"  "+sortie.load+" / "+HOLD+"\n"+tr("Minerais")+" "+cargo.minerals+"   "+tr("Énergie")+" "+cargo.energy;
    if (mining) hud.cargo(cargo.minerals,cargo.energy);
    hud.reticle.style.color = locked ? "#7affbf" : "#e6f8ff";
    hud.hint.textContent = full ? tr("Soute pleine · rentrez ou larguez du fret")
      : !sites.some(s=>s.units) ? tr("Sites épuisés · rentrez")
      : tr(names[site.kind])+" · "+distance.toFixed(1)+" / "+range+" m · "+
      (firing ? Math.floor(site.progress*100)+" %" : tr(alignment <= .94 ? "Cible suivante" : !locked ? "Approchez la cible" : hud.touch ? "Maintenez l’outil" : "Maintenez Espace"));
    if (hud.touch && elapsed > 5) hud.info.hidden = true;
  }

  scene.onBeforeRenderObservable.add(()=>{
    if (closed || document.hidden) { hum.set(0); return; }
    const dt = Math.min(.06,engine.getDeltaTime()/1000);
    elapsed += dt;
    alertTime -= dt;
    if (alertTime <= 0) hud.notice.textContent = "";
    if (landing) stepLanding(dt);
    else stepOrbit(dt);
  });
  const mute = () => { if (document.hidden) hum.set(0); };
  document.addEventListener("visibilitychange",mute);
  scene.onDisposeObservable.add(()=>{
    document.removeEventListener("visibilitychange",mute);
    hum.stop();
    hud.dispose();
  });
  return {
    scene,
    showAlert(message:string) { hud.notice.textContent = tr(message); alertTime = 4; },
    dispose() { scene.dispose(); },
  };
}
