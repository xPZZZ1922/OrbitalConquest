import type {Engine} from "@babylonjs/core/Engines/engine";
import {Scene} from "@babylonjs/core/scene";
import {ArcRotateCamera} from "@babylonjs/core/Cameras/arcRotateCamera";
import {HemisphericLight} from "@babylonjs/core/Lights/hemisphericLight";
import {DirectionalLight} from "@babylonjs/core/Lights/directionalLight";
import {Color3,Color4} from "@babylonjs/core/Maths/math.color";
import {Vector3} from "@babylonjs/core/Maths/math.vector";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {createCharacter,createLook} from "./characters";
import {machine} from "./vehicles";
import type {DevelopTarget} from "../strategic/types";
import {tr} from "../core/language";
import {outposts} from "./outposts";

export function tour(engine:Engine,world:DevelopTarget,vehicle:number,cinema:boolean,exit:()=>void){
 const scene=new Scene(engine);
 const tint=Color3.FromHexString(({oceanic:"#234b60",desert:"#865c47",volcanic:"#552632",glacial:"#688593"})[world.biome?.id??"oceanic"]);
 scene.clearColor=Color4.FromColor3(tint,1);scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.009;scene.fogColor=tint;
 const sky=new HemisphericLight("sky",new Vector3(.24,1,.4),scene);sky.intensity=.78;
 const sun=new DirectionalLight("sun",new Vector3(-1,-1,.5),scene);sun.diffuse=new Color3(1,.79,.56);
 const cam=new ArcRotateCamera("landing",-Math.PI/2,1.18,9,new Vector3(0,1,0),scene);
 cam.attachControl(engine.getRenderingCanvas(),true);cam.lowerRadiusLimit=4;cam.upperRadiusLimit=110;
 cam.lowerBetaLimit=.1;cam.upperBetaLimit=1.49;cam.panningSensibility=0;cam.keysDown=[];cam.keysUp=[];cam.keysLeft=[];cam.keysRight=[];
 const mat=(color:string,lit=false)=>{
  const m=new StandardMaterial(color,scene);m.diffuseColor=Color3.FromHexString(color);
  if(lit)m.emissiveColor=m.diffuseColor;return m;
 };
 const deck=mat("#263648"),metal=mat("#afbec6"),glass=mat("#2b607d"),gold=mat("#ffb645",true),aqua=mat("#4be4ff",true),green=mat("#5fc78c"),red=mat("#ff6458",true);
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m=metal)=>{
  const mesh=MeshBuilder.CreateBox("module",{width:w,height:h,depth:d},scene);
  mesh.position.set(x,y,z);mesh.material=m;return mesh;
 };
 const tower=(x:number,y:number,z:number,d:number,h:number,m=metal,top=d)=>{
  const mesh=MeshBuilder.CreateCylinder("column",{height:h,diameterBottom:d,diameterTop:top,tessellation:16},scene);
  mesh.position.set(x,y,z);mesh.material=m;return mesh;
 };
 const terrain=mat("#304051");terrain.diffuseColor=tint.scale(.75);
 box(0,-.22,0,300,.35,300,terrain);
 for(let i=0;i<48;i++){
  const a=i*2.4,r=55+25*Math.sin(i*7);
  tower(Math.cos(a)*r,0,Math.sin(a)*r,17,12+Math.sin(i)*9,terrain,3);
 }
 tower(0,0,0,52,.08,deck);
 for(const radius of [5,13,23]){
  const line=MeshBuilder.CreateTorus("guide",{diameter:radius*2,thickness:.075,tessellation:100},scene);line.position.y=.06;line.material=aqua;
 }
 const plots=world.buildings.flatMap((b,i)=>{
  if(!b.level)return [];
  const a=i*2*Math.PI/world.buildings.length,x=Math.sin(a)*18,z=Math.cos(a)*18,h=2+b.level*.68;
  const lamp=b.damaged?red:b.id==="farm"?green:i%2?gold:aqua;
  tower(x,.2,z,7.6,.45,metal);tower(x,.46,z,7.2,.1,lamp);tower(x,.65,z,7.1,.32,deck);
  for(const side of [-1,1]){
    const road=box(Math.sin(a)*9+side*Math.cos(a)*1.65,.06,Math.cos(a)*9-side*Math.sin(a)*1.65,.08,.03,10,lamp);
    road.rotation.y=a;
  }
  if(b.id==="shield"||b.id==="farm"){
    for(let j=0;j<3;j++)tower(x+Math.cos(j*2)*1.3,h/3+.8,z+Math.sin(j*2)*1.3,1.6,h*.66,green);
    const dome=MeshBuilder.CreateSphere("dome",{diameter:6.8,slice:.5},scene);
    const cover=mat(b.id==="farm"?"#80ffa2":"#62d7ff");cover.alpha=.45;dome.material=cover;dome.position.set(x,.8,z);dome.scaling.y=1+h*.13;
  }else if(["factory","warehouse","missileBattery","minefield"].includes(b.id)){
    for(let j=-1;j<=1;j++){
     tower(x+j*1.8,.8+h/2,z,1.6,h,metal);
     tower(x+j*1.8,h+.8,z,1.7,.45,lamp);
     tower(x+j*1.8,h+1.6,z,1.6,1.25,deck,b.id==="missileBattery"?0:1.3);
    }
  }else{
    for(let j=0;j<b.level;j++){
      const width=4.4-j*.18;
      box(x,1.15+j*.68,z,width,.6,width,glass);
      box(x,1.46+j*.68,z,width+.14,.11,width+.14,lamp);
    }
    tower(x,h,z,1.6,2,metal,.25);
    if(b.id==="generator"||b.id==="satellite")box(x,h+.7,z,6,.22,3,glass).rotation.x=.45;
    if(b.id==="flak"||b.id==="extractor")tower(x,h+1,z,.68,4.5,deck).rotation.z=.94;
  }
  return [{x,z,b}];
 });
 const body=createCharacter(scene,"visitor",createLook(scene,"visitor",Color3.White(),Color3.Teal()),false);
 const p=body.hitbox;p.position.set(0,1,0);
 outposts(scene,{position:()=>p.position,active:()=>!document.hidden,extract:()=>{world.storage.minerals+=1}});
 const wheels=machine(scene,p,vehicle);
 const bar=document.createElement("section");bar.className="oc-battle";
 const title=document.createElement("b");bar.append(title);
 const keys=new Set<string>();
 const down=(e:KeyboardEvent)=>{if(e.key==="Escape")leave();else keys.add(e.key.toLowerCase())};
 const up=(e:KeyboardEvent)=>keys.delete(e.key.toLowerCase());
 const clear=()=>keys.clear();
 window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",clear);
 function leave(){
  window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",clear);
  bar.remove();scene.dispose();exit();
 }
 for(const [text,key] of [["←","a"],["↑","w"],["↓","s"],["→","d"],[tr("Retour en orbite"),""]]){
  const b=document.createElement("button");b.textContent=text;
  if(key){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(key)};b.onlostpointercapture=()=>keys.delete(key);}
  else b.onclick=leave;
  bar.append(b);
 }
 document.body.append(bar);
 let elapsed=cinema?0:3;
 scene.onBeforeRenderObservable.add(()=>{
   if(document.hidden)return;
   const dt=Math.min(.05,engine.getDeltaTime()/1000);
   if(elapsed<3){
     elapsed+=dt;const t=Math.max(0,1-elapsed/3);
     cam.beta=1.18-t;cam.radius=9+90*t*t;
     title.textContent=world.getName();return;
   }
   const held=(...k:string[])=>Number(k.some(x=>keys.has(x)));
   const f=held("z","w","arrowup")-held("s","arrowdown"),r=held("d","arrowright")-held("a","q","arrowleft");
   const move=new Vector3(-Math.cos(cam.alpha)*f-Math.sin(cam.alpha)*r,0,-Math.sin(cam.alpha)*f+Math.cos(cam.alpha)*r);
   const step=dt*[5,10,6,5][vehicle];
   if(f||r){
    move.normalize().scaleInPlace(step);
    const next=p.position.add(move);
    if(next.length()<26&&!plots.some(v=>Math.hypot(v.x-next.x,v.z-next.z)<4.3)){p.position.copyFrom(next);wheels(step)}
    p.rotation.y=Math.atan2(move.x,move.z);
   }
   body.animate(dt,!!(r||f)&&vehicle!==1&&vehicle!==2);
   cam.target.copyFrom(p.position);cam.target.y=1.6;
   const near=plots.find(v=>Math.hypot(v.x-p.position.x,v.z-p.position.z)<8);
   title.textContent=near?tr(near.b.name)+" · "+near.b.level:world.getName()+" · ZQSD / WASD";
 });
 return scene;
}
