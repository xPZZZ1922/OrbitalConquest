import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { isEnglish } from "../core/language";
import type { TitanBridge,TitanWorld,TitanOrder } from "./titanBridge";

const t=(fr:string,en:string)=>isEnglish()?en:fr;
const liftX=2, liftZ=-20, spacing=8;
const labels=()=>[
  t("Hangar et quartiers","Hangar and quarters"),t("Infirmerie","Infirmary"),t("Laboratoire","Laboratory"),
  t("Cantine","Canteen"),t("Pont de commandement","Command deck")
];

function panel(title:string){
  const dialog=document.createElement("dialog");dialog.className="oc-council";
  dialog.style.cssText="width:min(450px,91vw);max-height:80dvh;overflow:auto";
  const header=document.createElement("header");
  const heading=document.createElement("strong");heading.textContent=title;
  const close=document.createElement("button");close.textContent="×";close.ariaLabel=t("Fermer","Close");
  close.onclick=()=>dialog.close();header.append(heading,close);dialog.append(header);
  const main=document.createElement("main");main.style.minHeight="0";dialog.append(main);
  const button=(label:string,action:()=>void)=>{
    const btn=document.createElement("button");btn.textContent=label;btn.onclick=action;main.append(btn);return btn;
  };
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
  return {dialog,main,button};
}

export function titanDecks(player:Mesh,bridge:TitanBridge|undefined,leave:()=>void){
  const scene=player.getScene();
  let current=0,destination=0,travelling=false;
  let modal:HTMLDialogElement|undefined;
  function material(name:string,hex:string,lit=false){
    const mat=new StandardMaterial(name,scene);mat.diffuseColor=Color3.FromHexString(hex);
    if(lit)mat.emissiveColor=mat.diffuseColor;return mat;
  }
  const steel=material("deckSteel","#394e64"),dark=material("deckGraphite","#17293b"),
    ivory=material("deckIvory","#c6d3d5"),cyan=material("deckLamp","#49eadb",true),
    amber=material("deckAmber","#ffbb6c",true),red=material("deckRed","#ff695d",true);
  function box(root:TransformNode,x:number,y:number,z:number,w:number,h:number,d:number,mat:StandardMaterial){
    const mesh=MeshBuilder.CreateBox("deckFixture",{width:w,height:h,depth:d},scene);
    mesh.parent=root;mesh.position.set(x,y,z);mesh.material=mat;mesh.isPickable=false;return mesh;
  }
  function placard(root:TransformNode,label:string,x:number,y:number,z:number,width:number){
    const texture=new DynamicTexture("deckPlacard",{width:768,height:128},scene,false);
    const ctx=texture.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle="#0c192a";ctx.fillRect(0,0,768,128);ctx.fillStyle="#a2ffed";
    ctx.font="bold 65px sans-serif";ctx.textAlign="center";ctx.fillText(label,384,88,708);texture.update();
    const face=material("deckPlacard","#ffffff");face.disableLighting=true;face.emissiveTexture=texture;
    face.backFaceCulling=false;
    const sign=MeshBuilder.CreatePlane("deckPlacard",{width,height:width/6},scene);
    sign.position.set(x,y,z);sign.parent=root;sign.material=face;sign.isPickable=false;
  }
  const platform=new TransformNode("elevatorCar",scene);
  platform.position.set(liftX,.025,liftZ);
  box(platform,0,0,0,2.75,.10,2.62,dark);
  for(const x of [-1.33,1.33]){
    box(platform,x,1.3,-.99,.12,2.6,.13,steel);
    box(platform,x,.05,0,.07,.05,2.59,cyan);
  }
  box(platform,0,2.65,-.99,2.8,.11,.13,amber);
  placard(platform,t("ASCENSEUR","ELEVATOR"),0,2.95,-1,2.8);
  const decks:TransformNode[]=[];
  const bounds:{x:number;z:number;w:number;d:number}[][]=[[]];
  const worlds=new Map<Mesh,TitanWorld>();
  let tableRoot:TransformNode;
  function populateMap(){
    for(const mesh of worlds.keys())mesh.dispose();
    worlds.clear();
    const snapshot=bridge?.worlds?.()??[];
    if(!snapshot.length)return;
    const xs=snapshot.map(w=>w.x),zs=snapshot.map(w=>w.z);
    const left=Math.min(...xs),right=Math.max(...xs),near=Math.min(...zs),far=Math.max(...zs);
    const scale=5.7/Math.max(1,right-left,far-near);
    snapshot.forEach((world,index)=>{
      const mesh=MeshBuilder.CreateSphere("holoPlanet",{diameter:.24,segments:10},scene);
      mesh.position.set((world.x-(left+right)/2)*scale,1.65+.35*Math.sin(index*2.4),(world.z-(near+far)/2)*scale);
      mesh.material=world.owner==="player"?cyan:world.owner==="enemy"?red:amber;
      mesh.parent=tableRoot;worlds.set(mesh,world);
    });
  }
  for(let i=1;i<=4;i++){
    const root=new TransformNode("titanDeck"+i,scene);
    root.position.y=i*spacing;decks[i]=root;bounds[i]=[];
    box(root,0,-.15,-11.25,16,.3,14.5,steel);
    box(root,0,-.15,-21.75,16,.3,.5,steel);
    box(root,-3.75,-.15,-20,8.5,.3,3,steel);
    box(root,5.75,-.15,-20,4.5,.3,3,steel);
    box(root,0,1.6,-4,16,3.2,.3,dark);
    placard(root,labels()[i].toLocaleUpperCase(),0,2.9,-4.21,4.7);
    for(const x of [-8,8]){
      box(root,x,.52,-13,.24,1.04,18,dark);
      for(const z of [-20,-16,-12,-8])box(root,x,1.25,z,.22,2.5,.22,ivory);
      box(root,x,1.35,-13,.14,.08,18,cyan);
    }
    for(const x of [-6,-3,0,3,6])box(root,x,1.7,-4.22,1.9,.08,.1,i===1?red:cyan);
    const block=(x:number,z:number,w:number,d:number)=>bounds[i].push({x,z,w,d});
    if(i===1){
      for(const x of [-4.7,4.7])for(const z of [-9,-15]){
        block(x,z,2,3.3);box(root,x,.44,z,.78,.88,2,steel);
        box(root,x,1,z,2,.24,3.3,ivory);box(root,x,1.22,z+1,1.57,.22,.77,cyan);
      }
      box(root,0,2,-4.3,.33,1.6,.1,red);box(root,0,2,-4.32,1.6,.32,.11,red);
    }else if(i===2){
      for(const x of [-4.5,4.5])for(const z of [-9,-15]){
        block(x,z,2.8,2.1);box(root,x,.55,z,2.8,1.1,2.1,ivory);
        const specimen=MeshBuilder.CreatePolyhedron("specimen",{type:1,size:.52},scene);
        specimen.parent=root;specimen.position.set(x,1.8,z);specimen.material=x<0?amber:cyan;
        const jar=MeshBuilder.CreateCylinder("specimenGlass",{diameter:1.48,height:1.63,tessellation:16},scene);
        jar.parent=root;jar.position.set(x,1.92,z);jar.material=glass();jar.isPickable=false;
      }
    }else if(i===3){
      for(const x of [-4.1,4.1])for(const z of [-9,-15]){
        block(x,z,3,3.2);box(root,x,.5,z,.51,1,.51,steel);box(root,x,1,z,3,.18,1.57,ivory);
        for(const dz of [-1.37,1.37])box(root,x,.39,z+dz,2.9,.77,.56,dark);
      }
    }else{
      tableRoot=new TransformNode("holotable",scene);tableRoot.parent=root;tableRoot.position.z=-11;
      block(0,-11,6.6,6.6);
      const table=MeshBuilder.CreateCylinder("galaxyTable",{diameter:7,height:.97,tessellation:48},scene);
      table.parent=tableRoot;table.position.y=.49;table.material=dark;
      for(const diameter of [2.1,4.2,6.45]){
        const ring=MeshBuilder.CreateTorus("mapGrid",{diameter,thickness:.025,tessellation:60},scene);
        ring.parent=tableRoot;ring.position.y=.99;ring.material=cyan;ring.isPickable=false;
      }
    }
    root.setEnabled(false);
  }
  function glass(){
    // Resolve lazily per scene.
    const existing=scene.getMaterialByName("specimenCover");
    if(existing instanceof StandardMaterial)return existing;
    const mat=material("specimenCover","#8ad2e5");mat.alpha=.17;return mat;
  }
  const atLift=()=>Math.hypot(player.position.x-liftX,player.position.z-liftZ)<2.25;
  const atTable=()=>current===4&&Math.hypot(player.position.x,player.position.z+11)<6.3;
  function table(world?:TitanWorld){
    if(modal?.open)return;
    const menu=panel(t("Table holographique","Holographic table"));modal=menu.dialog;
    const targets=Array.from(worlds.values());
    if(!targets.length){menu.main.textContent=t("Aucun monde cartographié.","No charted worlds.");return}
    const select=document.createElement("select");select.ariaLabel=t("Monde","World");
    for(const planet of targets)select.add(new Option(planet.name,planet.id));
    if(world)select.value=world.id;menu.main.append(select);
    const buttons=new Map<TitanOrder,HTMLButtonElement>();
    for(const [order,label] of [["fleet",t("Commander la flotte","Command fleet")],["colony",t("Gérer la colonie","Manage colony")],["attack",t("Préparer une attaque","Prepare attack")]] as const){
      buttons.set(order,menu.button(label,()=>{
        const id=select.value;
        if(!bridge?.command)return;
        menu.dialog.close();leave();bridge.command(order,id);
      }));
    }
    function refresh(){
      const owner=targets.find(planet=>planet.id===select.value)?.owner;
      buttons.forEach((button,order)=>button.disabled=!bridge?.command||(order==="colony"&&owner!=="player")||(order==="attack"&&owner==="player"));
    }
    select.onchange=refresh;refresh();
  }
  scene.onPointerObservable.add(event=>{
    const world=worlds.get(event.pickInfo?.pickedMesh as Mesh);
    if(event.type===PointerEventTypes.POINTERPICK&&world&&atTable())table(world);
  });
  scene.onDisposeObservable.add(()=>modal?.remove());
  return {
    upper:()=>current>0||travelling, busy:()=>travelling||!!modal?.open,
    title:()=>labels()[current],
    station:()=>atLift()?t("Ascenseur","Elevator"):atTable()?t("Table holographique","Holographic table"):"",
    canWalk:(x:number,z:number)=>Math.abs(x)<7.5&&z< -4.55&&z> -21.5&&
      !bounds[current].some(b=>Math.abs(x-b.x)<b.w/2+.35&&Math.abs(z-b.z)<b.d/2+.35),
    interact(){
      if(travelling||modal?.open)return true;
      if(atLift()){
        const menu=panel(t("Ascenseur du Titan","Titan elevator"));modal=menu.dialog;
        labels().forEach((label,i)=>{
          menu.button(i+" · "+label,()=>{
            menu.dialog.close();destination=i;travelling=true;
            player.position.x=liftX;player.position.z=liftZ;
            if(i===4)populateMap();
          }).disabled=i===current;
        });
        return true;
      }
      if(atTable()){table();return true}return false;
    },
    update(dt:number){
      if(!travelling)return;
      const end=destination*spacing+.025;
      const dy=end-platform.position.y;
      platform.position.y+=Math.sign(dy)*Math.min(Math.abs(dy),dt*11);
      player.position.y=platform.position.y+.975;
      for(let i=1;i<=4;i++)decks[i].setEnabled(Math.abs(platform.position.y-i*spacing)<3);
      if(Math.abs(end-platform.position.y)<.001){travelling=false;current=destination}
    }
  };
}
