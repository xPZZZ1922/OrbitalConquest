import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { Character } from "./characters";
import { buildHull } from "./shipHulls";
import { HULL_LAYER } from "./titanHull";
import { playSfx } from "../core/AudioManager";
import { isEnglish, tr } from "../core/language";
import { allocated, validPower, closeDoor, projectContact, type TitanBridge, type TitanPower } from "./titanBridge";

const t = (fr: string, en: string) => isEnglish() ? en : fr;
const names = () => [t("Propulsion","Engines"), t("Armes","Weapons"), t("Boucliers","Shields"), t("Radars","Radar")];
const engines = () => t("Salle des machines", "Engine room");
const quarters = () => t("Quartiers du commandant", "Captain’s quarters");

/** Fixed lanes keep a walking crewmate out of the bunk frames and partitions.
 * The watch crosses the two bulkheads in the central aisle only. */
export function crewRoutine(scene:Scene,player:Mesh,team:Character[],alert:()=>boolean) {
  let time=0;
  let lastAlert=false;
  let watch=0;
  let pause=0;
  const route=[[.8,1],[.8,13.5],[4.1,14],[4.1,16.38],[4.1,14],[.8,13.5],[.8,1],[.8,-4.65]];
  function walk(actor:Character,x:number,z:number,dt:number,finalYaw:number){
    const body=actor.hitbox, p=body.position;
    const d=Math.hypot(x-p.x,z-p.z);
    const ratio=Math.min(1,dt*(alert()?2.5:1.26)/Math.max(.001,d));
    const nx=p.x+(x-p.x)*ratio,nz=p.z+(z-p.z)*ratio;
    const moving=d>.02 && Math.hypot(nx-player.position.x,nz-player.position.z)>.98;
    if(moving){
      body.rotation.y=Math.atan2(x-p.x,z-p.z);
      p.x=nx;p.z=nz;
    }else if(d<=.02) body.rotation.y=finalYaw;
    actor.animate(dt,moving);
    return d<=.02;
  }
  scene.onBeforeRenderObservable.add(()=>{
    const dt=Math.min(.08,scene.getEngine().getDeltaTime()/1000);
    const alarm=alert();
    if(!alarm)time+=dt;
    const [rest,technician,officer]=team;
    const ring=scene.getMeshByName("astronaut-crew0-ring");
    if(ring)ring.isVisible=false;
    // Lay the sleeper lengthwise, head against the pillow. The suit faces up.
    const sleep=!alarm && time%36<19;
    const body=rest.hitbox;
    if(sleep || body.rotation.x<-.01 || body.position.x<-3.4){
      const fraction=1-Math.exp(-dt*4);
      const target=sleep ? new Vector3(-5.96,1.32,-9) : new Vector3(-2.86,1,-9);
      if(sleep||Vector3.Distance(target,player.position)>=1.05){
        Vector3.LerpToRef(body.position,target,fraction,body.position);
        body.rotation.x+=((sleep?-Math.PI/2:0)-body.rotation.x)*fraction;
        body.rotation.y=Math.PI/2;
      }
      rest.animate(dt,false);
    }else {
      body.rotation.x=0;
      walk(rest,-2.75,alarm?-10.94:-9,dt,Math.PI);
    }
    walk(technician,-2.87,alarm?-1.07:time%18<9?-2:-7.03,dt,alarm?0:-Math.PI/2);
    if(alarm&&!lastAlert){watch=officer.hitbox.position.z>13?2:1;pause=0}
    lastAlert=alarm;
    if(pause>0){pause-=dt;return}
    const [x,z]=route[watch];
    if(walk(officer,x,z,dt,0)){
      if(watch===3 && alarm)return;
      if(watch===3||watch===7)pause=5;
      watch=(watch+1)%route.length;
    }
  });
}

function terminal(bridge: TitanBridge, reactor: boolean, planet: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "oc-council";
  dialog.style.width = "min(96vw,550px)";
  const make = <K extends keyof HTMLElementTagNameMap>(root: HTMLElement, tag: K, text = "") => {
    const item = document.createElement(tag);
    item.textContent = text;
    root.append(item);
    return item;
  };
  const head = make(dialog,"header");
  make(head,"strong",reactor ? engines() : quarters());
  make(head,"button","×").onclick = () => dialog.close();
  const main = make(dialog,"main");
  main.style.minHeight = "0";
  if (reactor) {
    const p: TitanPower = [...bridge.power()];
    const reserve = make(main, "strong");
    make(main,"p",t("Retirez un point puis allouez-le à un autre système. Chaque point modifie le rendement de 10 %.",
      "Remove a point and assign it to another system. Each point changes performance by 10%."));
    const systems = names().map((name,i) => {
      const line = make(main,"article");
      const nameplate = make(line,"div",name);
      nameplate.style.flex = "1";
      const meter = make(nameplate,"div");
      meter.style.color = "#86efda";
      const minus = make(line,"button","−");
      const plus = make(line,"button","+");
      minus.setAttribute("aria-label","− "+name);
      plus.setAttribute("aria-label","+ "+name);
      minus.onclick = () => { if (p[i]>0) p[i]--; refresh(); };
      plus.onclick = () => { if (p[i]<4 && allocated(p)<8) p[i]++; refresh(); };
      return { meter, minus, plus };
    });
    const footer = make(dialog,"article");
    make(footer,"button",t("Équilibrer","Balance")).onclick = () => { p.fill(2); refresh(); };
    const apply = make(footer,"button",t("Appliquer","Apply"));
    apply.className = "active";
    apply.onclick = () => {
      if (!validPower(p)) return;
      bridge.setPower(p);
      playSfx("click");
      dialog.close();
    };
    function refresh(){
      const spare = 8 - allocated(p);
      reserve.textContent = t("Réserve disponible · ","Reserve power · ") + spare + "/8";
      systems.forEach(({ meter, minus, plus },i)=>{
        meter.textContent = "▰".repeat(p[i]) + "▱".repeat(4-p[i]) + "  " + (80 + p[i]*10) + "%";
        minus.disabled = p[i]===0;
        plus.disabled = p[i]===4 || spare===0;
      });
      apply.disabled = !validPower(p);
    }
    refresh();
  } else {
    const data = bridge.snapshot();
    make(main,"strong",data.commander + " · " + t("En orbite de ","Orbiting ") + planet);
    make(main,"article",t("Mondes sous votre bannière · ","Worlds under your banner · ")+data.colonies.length);
    make(main,"p",data.colonies.join("  ·  "));
    make(main,"strong",t("Journal des conquêtes","Conquest log"));
    for (const event of data.history) make(main,"article",tr(event));
    if(!data.history.length) make(main,"p",t("Aucune conquête consignée.","No conquests recorded."));
  }
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

type Box = (x:number,y:number,z:number,w:number,h:number,d:number,m:StandardMaterial)=>Mesh;
type Materials = Record<"light"|"steel"|"ivory"|"gold"|"graphite"|"fabric",StandardMaterial>;

/** Hangar engine bank and private cabin. Geometry named deck is batched by interior. */
export function furnish(scene:Scene, bridge:TitanBridge, box:Box,
    block:(x:number,z:number,w:number,d:number)=>void, mats:Materials) {
  const {light,steel,gold,ivory,graphite,fabric}=mats;
  const data = bridge.snapshot();
  function sign(title:string,x:number,y:number,z:number) {
    const texture = new DynamicTexture("placard",{width:768,height:128},scene,false);
    const ctx=texture.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle="#0a1a2b";ctx.fillRect(0,0,768,128);
    ctx.fillStyle="#8cf9e3";ctx.font="bold 48px sans-serif";ctx.textAlign="center";
    ctx.fillText(title,384,81,718);
    texture.update();
    const panel=MeshBuilder.CreatePlane("placard",{width:3.9,height:.65},scene);
    panel.position.set(x,y,z);
    const face=new StandardMaterial("placard",scene);
    face.emissiveTexture=texture;
    face.disableLighting=true;
    panel.material=face;
  }
  sign(engines(),5,3.51,-13.91);
  sign(quarters(),5,3.35,-3.91);
  sign(data.commander,5,2.82,-3.91);
  // Coolant rods, pipes, rear pylons. Their output follows the saved energy split.
  // Flush against the forward bulkhead, behind the hangar console.
  block(5,-13,5.6,1.75);
  const rods = names().map((name,i)=>{
    const x=3.05+i*1.3;
    box(x,2.1,-13,1.24,4.2,.32,graphite);
    box(x,1.6,-13.26,.6,2.54,.6,steel);
    for(const y of [.29,2.9])box(x,y,-13.24,.94,.25,.9,ivory);
    for(const dx of [-.45,.45])box(x+dx,1.6,-13.3,.08,2.52,.12,gold);
    const core=box(x,.45,-13.69,.41,1,.1,light);
    core.name=name;
    return core;
  });
  // Lacquered display case with one trophy for each milestone.
  block(5,-3.6,5,1);
  box(5,1.95,-3.46,5,3.9,.38,graphite);
  for(const y of [.38,1.12,2.38,3.82])box(5,y,-3.67,5.12,.09,.5,ivory);
  for(const x of [2.6,7.4])box(x,1.93,-3.76,.086,3.72,.12,light);
  for(let i=0;i<3;i++){
    const x=3.52+i*1.48;
    box(x,1.22,-3.75,.82,.14,.33,steel);
    const earned=data.colonies.length>=[1,3,8][i];
    const metal=earned?gold:steel;
    const trophy=MeshBuilder.CreatePolyhedron("trophy",{type:[1,2,3][i],size:.25},scene);
    trophy.position.set(x,2.04,-3.8);
    trophy.material=metal;
    box(x,1.6,-3.75,.15,.66,.18,metal);
    box(x,1.32,-3.75,.53,.085,.28,metal);
  }
  // Bunk, cushion, runner and recessed privacy screen beside the observation bay.
  block(7.05,-9.55,3.2,1.65);
  box(7.05,.29,-9.55,3.2,.58,1.64,steel);
  box(7.05,.68,-9.55,3.14,.22,1.56,ivory);
  box(6.64,.81,-9.55,2.31,.14,1.58,fabric);
  box(8.14,.89,-9.55,.6,.23,1.24,ivory);
  box(5.12,.02,-7.92,4.88,.03,1.35,fabric);
  for(const z of [-8.49,-7.35])box(5.12,.04,z,4.77,.01,.04,gold);
  for(const z of [-4.66,-9.94]){
    block(2.36,z,.23,2.36);
    box(2.36,1.49,z,.21,2.98,2.36,steel);
    for(const dz of [-.92,.92])box(2.23,1.5,z+dz,.05,2.85,.05,light);
  }
  const update=()=>bridge.power().forEach((level,i)=>{
    const h=.14+level*.222;
    rods[i].scaling.y=h;
    rods[i].position.y=1.73+h/2;
  });
  update();
  return update;
}

export function titanLife(scene:Scene, bridge:TitanBridge, planet:string, player:Mesh,
  crew:Character[], mats:Materials, refreshPower:()=>void) {
  let panel: HTMLDialogElement | undefined;
  const bulkheads=[-12,0,12].map(z=>{
    const leaves=[-1,1].map(sign=>{
      const side=MeshBuilder.CreateBox("bulkhead",{width:1.82,height:3.5,depth:.19},scene);
      side.position.set(sign*2.74,1.75,z);
      side.material=mats.steel;
      for(const y of [.36,2.93]){
        const stripe=MeshBuilder.CreateBox("security",{width:1.81,height:.1,depth:.21},scene);
        stripe.parent=side;stripe.position.y=y-1.75;stripe.material=mats.light;
      }
      return side;
    });
    return {z,leaves};
  });
  const beamMat=new StandardMaterial("salvo",scene);
  beamMat.emissiveColor=Color3.FromHexString("#ff8b54");
  const vessels:{node:TransformNode;laser:Mesh; hostile:boolean}[]=[];
  let alarm=false, time=0, nextUpdate=0, nextSound=0;
  const color=mats.light.diffuseColor.clone();
  function observe(){
    const data=bridge.snapshot();
    if(data.alert!==alarm){
      alarm=data.alert;
      nextSound=time;
    }
    const visible=data.contacts.slice(0,12);
    visible.forEach((c,i)=>{
      const at=projectContact(c,i);
      let item=vessels[i];
      if(!item || item.hostile!==c.hostile){
        item?.node.dispose(false,true);
        const node=new TransformNode("patrol",scene);
        buildHull(node,c.hostile?"drone":"interceptor",Color3.FromHexString(c.hostile?"#fe5b3d":"#53deff"),true);
        const laser=MeshBuilder.CreateBox("volley",{width:.07,height:.07,depth:9},scene);
        laser.material = beamMat;
        // Keep beams independent of individual hull disposal.
        item?.laser.dispose();
        for(const mesh of [...node.getChildMeshes(),laser])mesh.layerMask|=HULL_LAYER;
        item=vessels[i]={node,laser,hostile:c.hostile};
      }
      item.node.setEnabled(true);
      item.node.position.copyFromFloats(at.x,at.y,at.z);
      const opponent=visible.findIndex(other=>other.hostile!==c.hostile);
      item.laser.setEnabled(!!c.firing && opponent>=0);
      if(opponent>=0){
        const point=projectContact(visible[opponent],opponent);
        const target=new Vector3(point.x,point.y,point.z);
        item.node.lookAt(target);
        item.laser.lookAt(target);
      }else item.node.rotation.y=c.hostile?-1.2:1.2;
    });
    for(const v of vessels.slice(visible.length)){
      v.node.setEnabled(false);v.laser.setEnabled(false);
    }
  }
  const people=[player,...crew.map(c=>c.hitbox)].map(m=>m.position);
  const red=Color3.FromHexString("#ff3429");
  const alertBanner=document.createElement("strong");
  alertBanner.style.cssText="position:fixed;left:50%;top:12%;transform:translateX(-50%);padding:7px 16px;border-radius:12px;background:#631419ee;color:#ffdbce;font:700 14px system-ui;pointer-events:none;z-index:4";
  alertBanner.textContent=t("ALERTE ROUGE · Aux postes de combat","RED ALERT · Battle stations");
  alertBanner.hidden=true;
  document.body.append(alertBanner);
  scene.onDisposeObservable.add(()=>{panel?.remove();alertBanner.remove()});
  scene.onBeforeRenderObservable.add(()=>{
    const dt=Math.min(.08,scene.getEngine().getDeltaTime()/1000);
    time+=dt;
    if(time>=nextUpdate){ observe(); nextUpdate=time+.5; }
    if(alarm && time>=nextSound && !document.hidden){
      playSfx("raidWarning");
      nextSound=time+8;
    }
    alertBanner.hidden=!alarm;
    Color3.LerpToRef(color,red,alarm?1:0,mats.light.diffuseColor);
    mats.light.diffuseColor.scaleToRef(alarm?.75+.23*Math.sin(time*4):1,mats.light.emissiveColor);
    for(const {z,leaves} of bulkheads){
      const target=closeDoor(alarm,z,people)?.91:2.74;
      leaves.forEach((mesh,i)=>{
        const x=Math.abs(mesh.position.x);
        mesh.position.x=(i?1:-1)*(x+Math.max(-dt*6,Math.min(dt*6,target-x)));
      });
    }
    vessels.forEach(({node,laser},i)=>{
      if(!node.isEnabled())return;
      node.position.y+=.13*Math.sin(time*1.7+i)*dt;
      if(laser.isEnabled()){
        laser.position.copyFrom(node.position);
        laser.rotation.copyFrom(node.rotation);
        laser.translate(Vector3.Forward(),5+((time*2+i*.4)%1)*12);
      }
    });
  });
  const station=()=>{
    const {x,z}=player.position;
    if(x>1.55 && z<-13 && z>-18.5) return engines();
    if(x>2.3 && z>-11 && z<-2) return quarters();
    return "";
  };
  return {
    station,
    alarm:()=>alarm,
    busy:()=>!!panel?.open,
    interact(){
      if(!station())return false;
      panel=terminal(bridge,station()===engines(),planet);
      panel.addEventListener("close",refreshPower,{once:true});
      return true;
    },
  };
}
