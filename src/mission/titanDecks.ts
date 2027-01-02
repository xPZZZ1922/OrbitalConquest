import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PointerEventTypes } from "@babylonjs/core/Events/pointerEvents";
import { isEnglish } from "../core/language";
import type { Character } from "./characters";
import { deckFurnishings, type Seat } from "./deckFurnishings";
import { deckCrew } from "./deckCrew";
import type { TitanBridge,TitanWorld,TitanOrder } from "./titanBridge";

const t=(fr:string,en:string)=>isEnglish()?en:fr;
/** Back to the starboard wall, aft, on every deck; the cabin door faces port. */
export const liftX=7.35, liftZ=-20.4;
const spacing=8;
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

export function titanDecks(body:Character,bridge:TitanBridge|undefined,leave:()=>void,
  recruit:(index:number)=>Character){
  const player=body.hitbox;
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
  for(const z of [-1.18,1.18])box(platform,0,.06,z,2.6,.03,.06,cyan);
  // Closed cabin. Its shell turns see-through while someone is inside, for the camera.
  const shell=[
    box(platform,1.36,1.3,0,.1,2.6,2.62,steel),
    box(platform,0,1.3,-1.26,2.75,2.6,.1,steel),
    box(platform,0,1.3,1.26,2.75,2.6,.1,steel),
    box(platform,0,2.66,0,2.86,.12,2.72,dark),
    box(platform,-1.37,1.3,-1.11,.16,2.6,.42,ivory),
    box(platform,-1.37,1.3,1.11,.16,2.6,.42,ivory),
    box(platform,-1.37,2.51,0,.16,.2,1.8,ivory),
    box(platform,-1.46,2.51,0,.03,.07,1.7,amber),
  ];
  for(const z of [-.93,.93])shell.push(box(platform,-1.46,1.2,z,.03,2.35,.04,cyan));
  // Two leaves that meet in the middle and retract into the door frame.
  const leaves=[-1,1].map(side=>{
    const leaf=box(platform,-1.36,1.23,side*.45,.08,2.36,.9,steel);
    for(const y of [-.55,.55])box(leaf,-.05,y,0,.02,.07,.72,dark);
    box(leaf,-.05,0,-side*.42,.02,2.3,.035,cyan);
    return {leaf,side};
  });
  placard(platform,t("ASCENSEUR","ELEVATOR"),-1.47,2.94,0,2.5);
  const sign=platform.getChildMeshes().at(-1)!;sign.rotation.y=Math.PI/2;
  let opened=false,door=0;
  const offset=()=>({x:player.position.x-liftX,z:player.position.z-liftZ});
  const inside=()=>{const {x,z}=offset();return Math.abs(x)<1.3&&Math.abs(z)<1.2};
  const atDoor=()=>{const {x,z}=offset();return x<=-1.3&&x>-3.3&&Math.abs(z)<1.6};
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
    const scale=3.2/Math.max(1,right-left,far-near);
    snapshot.forEach((world,index)=>{
      const mesh=MeshBuilder.CreateSphere("holoPlanet",{diameter:.24,segments:10},scene);
      mesh.position.set((world.x-(left+right)/2)*scale,2.2+.3*Math.sin(index*2.4),(world.z-(near+far)/2)*scale);
      mesh.material=world.owner==="player"?cyan:world.owner==="enemy"?red:amber;
      mesh.parent=tableRoot;worlds.set(mesh,world);
    });
  }
  for(let i=1;i<=4;i++){
    const root=new TransformNode("titanDeck"+i,scene);
    root.position.y=i*spacing;decks[i]=root;bounds[i]=[];
    // Floor around the lift shaft.
    const fore=liftZ+1.5,aft=liftZ-1.5,port=liftX-1.5;
    box(root,0,-.15,(fore-4)/2,16,.3,-4-fore,steel);
    box(root,0,-.15,(aft-22)/2,16,.3,aft+22,steel);
    box(root,(port-8)/2,-.15,liftZ,port+8,.3,3,steel);
    box(root,0,1.6,-4,16,3.2,.3,dark);
    placard(root,labels()[i].toLocaleUpperCase(),0,2.9,-4.21,4.7);
    for(const x of [-8,8]){
      // The starboard rail stops where the lift cabin stands.
      const end=x>0?liftZ+1.5:-22,length=-4-end;
      box(root,x,.52,end+length/2,.24,1.04,length,dark);
      for(const z of [-20,-16,-12,-8])if(z>end)box(root,x,1.25,z,.22,2.5,.22,ivory);
      box(root,x,1.35,end+length/2,.14,.08,length,cyan);
    }
    if(i===1){
      box(root,0,2,-4.3,.33,1.6,.1,red);box(root,0,2,-4.32,1.6,.32,.11,red);
    }else if(i===4){
      tableRoot=new TransformNode("holotable",scene);tableRoot.parent=root;tableRoot.position.z=-11;
    }
    root.setEnabled(false);
  }
  // Furniture is only fetched for the decks the player goes to.
  const furnish=deckFurnishings(scene);
  const furnished=new Set<number>();
  const seats:Seat[][]=[[],[],[],[],[]];
  function fit(level:number){
    if(!level||furnished.has(level))return;
    furnished.add(level);
    const fore=liftZ+1.5,aft=liftZ-1.5,port=liftX-1.5;
    furnish(level,{root:decks[level],seats:seats[level],block:(x,z,w,d)=>bounds[level].push({x,z,w,d})},
      [[-8,8,fore,-4],[-8,8,-22,aft],[-8,port,aft,fore]]);
    if(level===4)watch=deckCrew(decks[4],seats[4],player,recruit);
  }
  let watch:ReturnType<typeof deckCrew>|undefined;
  /** Where the figure stood before settling on a seat. */
  let settled:{x:number;y:number;z:number;yaw:number;seat:Seat}|undefined;
  let closed=false;
  const nearSeat=()=>{
    if(travelling||!current)return;
    let best:Seat|undefined,reach=2.1;
    for(const seat of seats[current]){
      if(seat.taken)continue;
      const d=Math.hypot(player.position.x-seat.x,player.position.z-seat.z);
      if(d<reach){best=seat;reach=d}
    }
    return best;
  };
  function settle(seat:Seat){
    const {x,y,z}=player.position;
    settled={x,y,z,yaw:player.rotation.y,seat};
    player.position.set(seat.x,current*spacing+seat.y,seat.z);
    player.rotation.set(seat.pose==="lie"?(seat.recline??0)-Math.PI/2:0,seat.yaw,0);
    body.pose=seat.pose;body.recline=seat.recline;seat.taken=true;
  }
  function standUp(){
    if(!settled)return;
    if(closed){closed=false;settled.seat.lid?.(false)}
    player.position.set(settled.x,settled.y,settled.z);
    player.rotation.set(0,settled.yaw,0);
    body.pose=undefined;body.rest?.();
    settled.seat.taken=false;
    settled=undefined;
  }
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
    /** Whether a step would walk into a crewmate. */
    crowded:(x:number,z:number,nx:number,nz:number)=>current===4&&!!watch?.blocks(x,z,nx,nz),
    seated:()=>!!settled,standUp,view:()=>settled?.seat.view,
    station:()=>settled?(settled.seat.lid?(closed?t("Ouvrir la capsule","Open the pod"):
      t("Fermer la capsule · bougez pour vous relever","Close the pod · move to get up")):t("Se relever","Get up")):inside()?t("Choisir le pont","Choose a deck"):atDoor()&&!opened?t("Ouvrir l’ascenseur","Open the elevator"):
      nearSeat()?(nearSeat()!.pose==="lie"?t("Se coucher","Lie down"):t("S’asseoir","Sit down")):
      atTable()?t("Table holographique","Holographic table"):"",
    /** Cabin walls and door, on top of each deck's own obstacles. */
    passable(x:number,z:number){
      const dx=x-liftX,dz=z-liftZ;
      if(Math.abs(dx)>=1.75||Math.abs(dz)>=1.66)return true;
      if(Math.abs(dx)<=1.12&&Math.abs(dz)<=1)return true;
      return door>.9&&dx<0&&Math.abs(dz)<.65;
    },
    canWalk:(x:number,z:number)=>Math.abs(x)<7.5&&z< -4.55&&z> -21.5&&
      !bounds[current].some(b=>Math.abs(x-b.x)<b.w/2+.35&&Math.abs(z-b.z)<b.d/2+.35),
    interact(){
      if(travelling||modal?.open)return true;
      if(settled){
        // In the pod, the same key works the lid; moving gets out.
        if(settled.seat.lid){closed=!closed;settled.seat.lid(closed)}else standUp();
        return true;
      }
      if(atDoor()&&!opened){opened=true;return true}
      if(inside()){
        const menu=panel(t("Ascenseur du Titan","Titan elevator"));modal=menu.dialog;
        labels().forEach((label,i)=>{
          menu.button(i+" · "+label,()=>{
            menu.dialog.close();destination=i;travelling=true;
            player.position.x=liftX;player.position.z=liftZ;
            fit(i);
            if(i===4)populateMap();
          }).disabled=i===current;
        });
        return true;
      }
      const seat=nearSeat();
      if(seat){settle(seat);return true}
      if(atTable()){table();return true}return false;
    },
    update(dt:number){
      if(current===4||destination===4)watch?.update(dt);
      const away=offset();
      if(Math.hypot(away.x,away.z)>3.4)opened=false;
      const wanted=opened&&!travelling?1:0;
      door+=Math.max(-dt*2.5,Math.min(dt*2.5,wanted-door));
      for(const {leaf,side} of leaves){
        const width=1-.95*door;
        leaf.scaling.z=width;leaf.position.z=side*(.9-.45*width);
      }
      const within=inside();
      for(const mesh of shell)mesh.visibility=within?.16:1;
      sign.visibility=within?0:1; // it would read mirrored from inside
      for(const {leaf} of leaves)for(const mesh of [leaf,...leaf.getChildMeshes()])mesh.visibility=within?.3:1;
      // The car only leaves once the door has shut.
      if(!travelling||door>.001)return;
      const end=destination*spacing+.025;
      const dy=end-platform.position.y;
      platform.position.y+=Math.sign(dy)*Math.min(Math.abs(dy),dt*11);
      player.position.y=platform.position.y+.975;
      for(let i=1;i<=4;i++)decks[i].setEnabled(Math.abs(platform.position.y-i*spacing)<3);
      if(Math.abs(end-platform.position.y)<.001){travelling=false;current=destination;opened=true}
    }
  };
}
