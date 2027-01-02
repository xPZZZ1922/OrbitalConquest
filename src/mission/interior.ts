import {walkingPad} from "./touchControls";
import { liftX, liftZ, titanDecks } from "./titanDecks";
import { flightSuit } from "./flightSuit";
import type { TitanBridge } from "./titanBridge";
import { furnish, titanLife, crewRoutine } from "./titanLife";
import { HULL_LAYER, titanHull } from "./titanHull";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { AdvancedDynamicTexture } from "@babylonjs/gui/2D/advancedDynamicTexture";
import { formatMs } from "../strategic/rules";
import { orbitalView } from "./shipExterior";
import { buildRange, TARGET_LAYER } from "./shootingRange";
import { createArsenal, equipment, savedLoadout } from "./arsenal";
import { weaponModel } from "./weaponModel";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/loaders/glTF/2.0";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { createWardrobe, SUITS } from "./astronaut";
import { loadModel } from "./loading";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { createCharacter, createLook } from "./characters";
import { isEnglish } from "../core/language";
import type { DevelopTarget } from "../strategic/types";

/** Compact, explorable ship deck. Wreck objectives must be performed in order. */
export function interior(
  engine: Engine,
  world: DevelopTarget | undefined,
  mode: "ship" | "wreck" | "armory",
  exit: (completed: boolean) => void,
  level: number,
  pilot?: {
    bridge?: TitanBridge;
    excursion?: (kind:"landing"|"eva"|"mining")=>void;
    expedition?: "ancient" | "boarding";
    liveMap?: (enabled:boolean)=>boolean;
    available(): boolean;
    remaining(): number;
    choose(display: AdvancedDynamicTexture, depart: () => void, cancel: () => void): void;
  },
) {
  const scene = new Scene(engine),
    wreck = mode === "wreck";
  const bridge = wreck ? undefined : pilot?.bridge;
  const expedition = wreck ? pilot?.expedition : undefined;
  const tactile=matchMedia("(pointer: coarse)").matches;
  const text = (fr: string, en: string) => {
    const value=isEnglish()?en:fr;
    return tactile?value.replace(/ \[(V|Esc|Échap)\]/g,""):value;
  };
  scene.clearColor = new Color4(0.015, 0.025, 0.045, 1);
  const ambient=new HemisphericLight("interiorLight", new Vector3(0, 1, 0), scene);
  ambient.intensity=wreck ? .45 : .85;
  const cam = new ArcRotateCamera(
    "deckCamera",
    -Math.PI / 2,
    1.30,
    6.2,
    new Vector3(0, 1, 0),
    scene,
  );
  cam.attachControl(engine.getRenderingCanvas(), true);
  cam.lowerRadiusLimit = 3;
  cam.upperRadiusLimit = 10;
  cam.upperBetaLimit = 1.48;cam.lowerBetaLimit=1.02;cam.minZ=.08;
  cam.panningSensibility = 0;
  cam.keysDown = [];
  cam.keysUp = [];
  cam.keysLeft = [];
  cam.keysRight = [];
  const material = (hex: string, glow = false) => {
    const m = new StandardMaterial(hex, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    if (glow) m.emissiveColor = m.diffuseColor;
    return m;
  };
  const steel = material("#26394b"),
    wall = material("#43596b"),
    light = material(expedition==="boarding"?"#ff2924":expedition==="ancient"?"#49ffe0":wreck?"#ff8855":"#62e6ff",true);
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m = wall,
  ) => {
    const b = MeshBuilder.CreateBox(
      "deck",
      { width: w, height: h, depth: d },
      scene,
    );
    b.position.set(x, y, z);
    b.material = m;
    return b;
  };
  const key = new DirectionalLight("bay", new Vector3(.42,-1,.35),scene);
  key.position.set(-5,12,-20);
  key.intensity=1.1;
  const shadows=new ShadowGenerator(1024,key);
  shadows.usePercentageCloserFiltering=true;
  // Quick exits can dispose the texture before Babylon's async HDR filter finishes.
  const dress=createWardrobe(scene,shadows,false);
  const graphite=material("#101d2b"), ivory=material("#a6b7be"), gold=material("#f39835"),
    white=material(expedition==="boarding"?"#ff4d32":expedition==="ancient"?"#9d61ff":"#e5ffff",true);
  if(expedition==="boarding"){
    ambient.diffuse=Color3.FromHexString("#ff5747");
    key.diffuse=Color3.FromHexString("#ff9580");
    scene.onBeforeRenderObservable.add(()=>{
      ambient.intensity=.74+.29*Math.sin(performance.now()*.004);
    });
  }else if(expedition==="ancient"){
    ambient.diffuse=Color3.FromHexString("#ae7dff");
    key.diffuse=Color3.FromHexString("#89edff");
    // Suspended archive cores with counter-rotating armillary rings.
    for(const z of [-6,18]){
      const core=MeshBuilder.CreatePolyhedron("archive",{type:1,size:.48},scene);
      core.material=light;
      const rings=[1.36,1.79].map((diameter,index)=>{
        const ring=MeshBuilder.CreateTorus("archiveRing",{diameter,thickness:.04,tessellation:40},scene);
        ring.material=index?white:light;
        ring.parent=core;
        return ring;
      });
      scene.onBeforeRenderObservable.add(()=>{
        const time=performance.now()*.001;
        core.position.set(5,3.08+Math.sin(time*1.5)*.14,z);
        core.rotation.y=time*.46;
        rings[0].rotation.x=time;
        rings[1].rotation.z=-time*.8;
      });
    }
  }
  const deck=box(0,-.2,0,18,.4,46,steel);
  deck.receiveShadows=true;
  const tiles=new DynamicTexture("titanium",512,scene,true);
  const c=tiles.getContext();
  c.fillStyle="#172330";c.fillRect(0,0,512,512);
  for(let x=0;x<512;x+=256)for(let y=0;y<512;y+=256){
    c.fillStyle="#435366";c.fillRect(x+2,y+2,252,252);
    c.fillStyle="#344456";c.fillRect(x+4,y+4,250,250);
    for(const u of [16,236])for(const v of [16,236]){
      c.fillStyle="#192532";c.fillRect(x+u,y+v,6,6);
    }
    for(let n=0;n<9;n++)c.fillRect(x+84+n*10,y+221,5,13);
  }
  tiles.update();tiles.uScale=4;tiles.vScale=10;
  const floor=material("#cedae3");floor.diffuseTexture=tiles;floor.specularColor=new Color3(.16,.22,.26);deck.material=floor;
  for(let j=0;j<23;j++){
    const z=-22+j*2;
    box(0,.004,z,3.05,.006,1.96,j%2?wall:steel);
    for(const side of [-1,1]){
      box(side*1.35,.012,z,.04,.01,1.92,graphite);
      box(side*1.12,.012,z+.77,.25,.01,.05,ivory);
      for(let n=0;n<5;n++)box(side*1.13,.012,z-.8+.095*n,.27,.01,.044,graphite);
    }
  }
  const solids:ReturnType<typeof box>[]=[];
  function plate(x:number,y:number,z:number,w:number,h:number,d:number,m=wall){
    const b=box(x,y,z,w,h,d,m);solids.push(b);return b;
  }
  for(const side of [-1,1]){
    if(wreck)plate(side*9,3,0,.28,6,46,graphite);
    else {
      if(side===1){
        if (bridge) {
          plate(9,3,-12,.28,6,3,graphite);
          plate(9,3,-1.5,.28,6,6,graphite);
          for(const y of [.47,5.5])plate(9,y,-7.5,.28,1,6,steel);
          for(const z of [-10.5,-7.5,-4.5])plate(9,3,z,.23,4,.12,steel);
          for(const y of [1,5])plate(8.82,y,-7.5,.09,.06,6,light);
        } else plate(9,3,-6,.28,6,15,graphite);
        plate(9,3,12,.28,6,3,graphite);
      }else plate(-9,3,0,.28,6,27,graphite);
      const windowGlass=material("#416e87");windowGlass.alpha=.09;
      for(const center of [-18,18]){
        plate(side*9,2.85,center,.04,4.56,9,windowGlass);
        for(const y of [.32,5.54]) {
          plate(side*9,y,center,.36,y<1?.64:.92,9,graphite);
          plate(side*8.81,y<1?.64:5.09,center,.09,.048,9,light);
        }
        for(const dz of [-4.4,-2.48,2.48,4.4]){
          const post=plate(side*8.91,2.87,center+dz,.32,4.52,.19,steel);
          post.rotation.x=dz*.035;
          plate(side*8.72,.88,center+dz*.93,.15,.49,.34,graphite);
        }
      }
    }
    for(let z=-21;z<=21;z+=3){
      if(!wreck && (Math.abs(z)>=15 || (side===1 && z>=3 && z<=9) ||
         (bridge && side===1 && (z===-9 || z===-6))))continue;
      plate(side*8.8,2.7,z,.22,5.2,2.86,wall);
      plate(side*8.58,2.6,z,.25,5.2,.18,steel);
      plate(side*8.55,1,z+.8,.18,.1,1.2,light);
      plate(side*8.5,4.5,z,.4,.12,2.6,white);
      box(side*1.65,.008,z,.085,.012,2.85,gold);
      box(side*1.83,.009,z,.035,.012,2.85,ivory);
      box(side*2.4,.012,z,.22,.015,1.25,graphite);
      box(side*2.4,.022,z,.08,.01,.9,light);
    }
  }
  // Aft launch aperture aligned with the interceptor.
  plate(3.75,3,-23,10.5,6,.3,steel);
  plate(-8.84,3,-23,.32,6,.3,steel);
  plate(-5.1,5.71,-23,7.2,.58,.4,graphite);
  plate(-5.1,.12,-23,7.2,.24,.4,steel);
  const ion=material("#2db8ff",true);
  const field=material("#219fff",true);
  field.alpha=.13;
  const veil=plate(-5.1,2.8,-23,7.2,5.2,.022,field);
  for(const x of [-8.49,-1.71]){
    plate(x,2.8,-22.88,.4,5.4,.54,graphite);
    plate(x,2.8,-22.58,.072,5.25,.05,ion);
    for(let i=0;i<10;i++){
      const y=.48+i*.52;
      plate(x,y,-22.85,.54,.32,.48,wall);
      plate(x,y,-22.59,.28,.09,.05,white);
    }
  }
  for(let i=0;i<10;i++){
    const y=.48+i*.52;
    plate(-5.1,y,-22.85,6.45,.022,.03,white);
    for(const h of [.075,.17]){
      const aura=plate(-5.1,y,-22.85,6.45,h,h,field);
      aura.isPickable=false;
    }
  }
  for(const x of [-8.12,-2.08]){
    box(x,.016,-21.95,.16,.025,1.8,gold);
    for(let i=0;i<4;i++)box(x,.036,-22.6+i*.43,.19,.018,.13,graphite);
  }
  const sweep=plate(-5.1,.3,-22.83,6.45,.04,.045,ion);
  scene.onBeforeRenderObservable.add(()=>{
    const t=performance.now()*.002;
    sweep.position.y=2.8+2.47*Math.sin(t);
    field.alpha=.12+.025*Math.sin(t*4);
    veil.visibility=.76;
  });
  for(const [i,z] of [-12,0,12].entries()){
    for(const side of [-1,1]){
      plate(side*5.5,3,z,7,6,.4,graphite);
      for(let j=0;j<4;j++){
        const x=side*(3.1+j*1.6);
        plate(x,2.9,z,1.52,5.35,.52,j===1?steel:wall);
        plate(x,.55,z,1.49,.85,.62,graphite);
        plate(x,3.95,z,1.49,.12,.63,gold);
      }
      plate(side*2,1.85,z,.44,3.7,.86,ivory);
      plate(side*2,1.85,z,.48,3.6,.92,graphite);
      plate(side*2,1.9,z,.09,2.9,.97,light);
      plate(side*2.5,1.44,z,.43,.72,.74,steel);
      plate(side*2.5,1.53,z,.28,.26,.76,light);
      for(let n=0;n<6;n++)plate(side*(3+n*.48),1.85,z,.24,.64,.61,graphite).rotation.z=.4;
    }
    plate(0,4.72,z,4.3,2.56,.75,graphite);
    plate(0,3.52,z,3.52,.11,.83,white);
    const sign=new DynamicTexture("sign",{width:1024,height:192},scene,true);
    const ctx=sign.getContext();ctx.fillStyle="#101c2a";ctx.fillRect(0,0,1024,192);
    ctx.font="bold 86px sans-serif";ctx.fillStyle="#ffb250";ctx.fillText("0"+(i+2),42,126);
    ctx.fillStyle="#c2faff";ctx.fillText([text("ÉQUIPAGE","CREW"),text("ARMURERIE","ARMORY"),"COCKPIT"][i],240,126);
    sign.update();const face=material("#ffffff");face.emissiveTexture=sign;face.diffuseTexture=sign;
    const label=MeshBuilder.CreatePlane("sign",{width:3.8,height:.71},scene);
    label.position.set(0,4.18,z-.39);label.material=face;solids.push(label);
  }
  // Cut a shaft directly above the hangar lift.
  const ceilings=wreck?[plate(0,6,0,18,.2,46,graphite)]:[
    plate(0,6,(liftZ+1.5+23)/2,18,.2,23-liftZ-1.5,graphite),
    plate(0,6,(liftZ-1.5-23)/2,18,.2,liftZ-1.5+23,graphite),
    plate((liftX-1.5-9)/2,6,liftZ,liftX-1.5+9,.2,3,graphite),
    plate((liftX+1.5+9)/2,6,liftZ,9-liftX-1.5,.2,3,graphite),
  ];
  for(let z=-21;z<23;z+=3){
    if(!wreck&&Math.abs(z+20)<1.5)continue;
    plate(0,5.86,z,18,.2,.24,steel);
    for(const x of [-3,3])plate(x,5.72,z,3.8,.06,.21,white);
  }
  scene.onBeforeRenderObservable.add(()=>{
    for(const b of solids){
      if(scene.activeCamera!==cam){b.isVisible=true;continue;}
      const v=b.position.subtract(cam.target), eye=cam.position.subtract(cam.target);
      b.isVisible=ceilings.includes(b)?cam.position.y<5.9:
        !(Math.abs(b.position.x)>8.4?cam.position.x*b.position.x>72:
          b.position.y<5.8 && v.z*eye.z>0 && Math.abs(v.z)<Math.abs(eye.z)+.32);
    }
  });
  void loadModel("assets/realistic/ships/spaceship.glb",scene).then(asset=>{
    if(scene.isDisposed)return;
    const frame=new TransformNode("interceptor",scene);
    asset.addAllToScene();
    for(const node of asset.rootNodes)node.parent=frame;
    frame.rotation.y=Math.PI/2;
    frame.computeWorldMatrix(true);
    const {min,max}=frame.getHierarchyBoundingVectors();
    const k=6/Math.max(...max.subtract(min).asArray());
    frame.scaling.setAll(k);frame.position.set(-5.3-(min.x+max.x)*k/2,.32-min.y*k,-17.7-(min.z+max.z)*k/2);
    frame.getChildMeshes().forEach(m=>shadows.addShadowCaster(m));
  }).catch(console.warn);
  for(const x of [-6.9,-3.7])box(x,.09,-17.7,.18,.16,6.5,gold);
  const obstacles:{x:number;z:number;w:number;d:number}[]=[];
  const block=(x:number,z:number,w:number,d:number)=>obstacles.push({x,z,w,d});
  block(-5.3,-17.7,6.1,6.5);
  const fabric=material("#21677a"), leather=material("#182539");
  function cushion(x:number,y:number,z:number,w:number,h:number,d:number,m:StandardMaterial){
    const pad=MeshBuilder.CreateCapsule("padding",{radius:h/2,height:w,tessellation:16},scene);
    pad.rotation.z=Math.PI/2;pad.scaling.z=d/h;pad.position.set(x,y,z);pad.material=m;
  }
  for(const z of [-9,-6,-3]){
    block(-5.85,z,3.7,1.65);
    for(const x of [-7.45,-4.25])for(const side of [-.68,.68])
      box(x,.29,z+side,.15,.58,.15,graphite);
    box(-5.85,.42,z,3.65,.23,1.62,steel);
    box(-7.62,.81,z,.16,1.23,1.62,ivory);
    box(-5.85,.67,z,3.44,.31,1.49,ivory);
    box(-5.34,.85,z,2.43,.14,1.51,fabric);
    for(const side of [-.76,.76])box(-5.34,.69,z+side,2.43,.4,.045,fabric);
    box(-6.43,.93,z,.28,.09,1.52,white);
    for(const x of [-4.55,-4.7])box(x,.928,z,.063,.02,1.52,gold);
    cushion(-7.04,.92,z,.8,.29,1.23,ivory);
    box(-7.51,1.29,z,.09,.055,1.08,light);
  }
  const positions=wreck?[]:[[-2.86,-9.45,.52],[-2.5,-5.1,-2.5],[1.29,-4.65,1.94]];
  const team=positions.map(([x,z,yaw],j)=>{
    const crew=createCharacter(scene,"crew"+j,createLook(scene,"crew"+j,Color3.Gray(),Color3.Teal()),false);
    crew.hitbox.position.set(x,1,z);crew.hitbox.rotation.y=yaw;
    dress(crew,{tint:[new Color3(.38,.7,.93),new Color3(.8,.55,.34),new Color3(.48,.8,.72)][j],ring:Color3.Teal()},false);
    return crew;
  });
  const racks = [[3.2, "rifle", "plasma"], [6, "shotgun", "grenade"], [8.8, "marksman"]] as const;
  for(const [z,...weapons] of racks){
    block(-5.5,z,1.18,2.75);
    box(-5.8,1.46,z,.22,2.92,2.7,steel);
    box(-5.58,2.84,z,.32,.08,2.45,light);
    box(-5.5,.28,z,1.14,.56,2.7,graphite);
    weapons.forEach((id,index)=>{
      const model=weaponModel(scene,id);
      model.position.set(-5.35,weapons.length===1?1.55:1.1+index*.96,z-.26);
      model.scaling.setAll(1.55);
    });
  }
  // Flight deck with panoramic orbital view.
  orbitalView(scene,world?.biome?.id,world?.key);
  // Raked laminated windshield with dark seals and reflected instrument lighting.
  const glass=material("#467996");glass.alpha=.09;
  glass.specularColor=new Color3(.72,.9,1);
  const echo=material("#58c4e8",true);echo.alpha=.105;
  const slope=-.22;
  function pane(x:number,y:number,w:number,h:number,d:number,m:StandardMaterial,offset=0){
    const b=plate(x,y,22.64+(y-3.4)*Math.tan(slope)+offset,w,h,d,m);
    b.rotation.x=slope;
    return b;
  }
  pane(0,3.42,17.8,5.08,.04,glass);
  plate(0,.55,23,18,1.1,.72,graphite);
  plate(0,5.88,22.48,18,.32,1.1,graphite);
  for(const y of [1.11,5.66]){
    pane(0,y,18,.27,.29,steel);
    pane(0,y,18,.038,.32,ivory);
  }
  for(const x of [-8.65,-5.7,-2.95,2.95,5.7,8.65]){
    pane(x,3.39,.23,4.92,.31,graphite);
    pane(x,3.39,.095,4.92,.34,steel);
    for(const y of [1.54,5.26])pane(x,y,.32,.47,.39,wall);
  }
  for(let i=-4;i<=4;i++){
    pane(1.75*i,2.06,1.35,.025,.01,echo,-.042);
    for(let j=0;j<6;j++)pane(i*1.75-.55+j*.13,2.24,.07,.07+.14*Math.sin(j*2)**2,.01,echo,-.04);
  }
  block(0,21.58,16.6,1.94);
  box(0,.58,21.6,16.6,1.16,1.92,graphite);
  for(let j=-4;j<=4;j++){
    const x=j*1.75;
    box(x,1.39,21.22,1.7,.86,.2,steel).rotation.x=.43;
    box(x,1.42,21.1,1.53,.71,.04,leather).rotation.x=.43;
    for(let k=0;k<11;k++){
      const h=.12+.29*Math.abs(Math.sin(k*1.24+j));
      box(x-.62+k*.123,1.2+h/2,20.94,.071,h,.045,k===7?gold:light);
    }
    for(let k=0;k<6;k++)box(x-.6+k*.21,1.18,20.72,.14,.045,.12,k%3?ivory:gold);
  }
  for(const x of [-2.25,0,2.25]){
    block(x,19,1.58,1.62);
    box(x,.36,19,.61,.72,.65,steel);
    box(x,.77,19,1.16,.27,1.18,leather);
    box(x,1.36,18.51,1.13,1.45,.28,graphite).rotation.x=-.15;
    box(x,1.93,18.39,.81,.45,.34,fabric);
    box(x,1.52,18.31,.66,.07,.04,light);
    for(const side of [-.68,.68]){
      box(x+side,.95,19,.16,.46,.83,steel);
      box(x+side,1.24,19,.22,.13,1.02,leather);
      box(x+side,1.43,19.36,.09,.36,.12,graphite);
      box(x+side,1.63,19.36,.1,.05,.12,gold);
    }
  }
  const canWalk=(x:number,z:number)=>Math.abs(x)<8 && Math.abs(z)<22 &&
    !team.some(({hitbox})=>Math.hypot(x-hitbox.position.x,z-hitbox.position.z)<.9) &&
    ![-12,0,12].some(wall=>Math.abs(z-wall)<.87&&Math.abs(x)>1.31) &&
    !obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.39&&Math.abs(z-o.z)<o.d/2+.39);
  const rooms = [
    text("Hangar", "Hangar"),
    text("Équipage", "Crew quarters"),
    text("Armurerie", "Armory"),
    text("Cockpit", "Cockpit"),
  ];
  for (let i = 0; i < 4; i++) {
    // Aboard the Titan, the hangar console stands against the forward bulkhead, clear of the lift.
    const z = i===0 && !wreck ? -14.75 : -18 + i * 12;
    if(i===2 && !wreck)continue;
    block(5,z,3.1,1.88);
    box(5,.52,z,2.9,1.03,1.65,graphite);
    box(5,1.06,z,3.1,.16,1.85,ivory);
    for(const x of [3.72,5,6.28]){
      box(x,.51,z-.84,.08,.85,.08,steel);
      box(x,1.55,z+.42,1.22,.86,.12,graphite);
      box(x,1.56,z+.35,1.1,.68,.025,steel);
      for(let n=0;n<6;n++)box(x-.43+n*.168,1.35,z+.32,.095,.1+.35*Math.sin(n*3.8+i)**2,.025,n===4?gold:light);
      box(x,1.81,z+.31,.94,.031,.02,light);
      box(x,1.16,z-.35,.94,.05,.48,graphite);
      for(let n=0;n<4;n++)box(x,1.19,z-.5+n*.1,.78,.01,.04,n===3?light:wall);
    }
    for(let n=0;n<5;n++)box(4.36,.38+n*.1,z-.84,.92,.045,.04,steel);
    box(5.65,.69,z-.84,.87,.13,.04,gold);
    box(5.65,.45,z-.84,.87,.035,.04,light);
  }
  const decor={steel,ivory,light,fabric,graphite,gold};
  const refreshPower=bridge && furnish(scene,bridge,box,block,decor);
  // Batch static deck details by material. Cutaway walls stay independent.
  for (const mat of [wall,steel,graphite,ivory,gold,light,white,fabric,leather]) {
    const parts=scene.meshes.filter((m):m is Mesh=>m instanceof Mesh && m.name==="deck" && m.material===mat && !solids.includes(m));
    if(parts.length>1){
      const combined=Mesh.MergeMeshes(parts,true,true);
      if(combined)combined.receiveShadows=true;
    }
  }
  const body = createCharacter(
      scene,
      "boarder",
      createLook(scene, "boarder", Color3.White(), Color3.Teal()),
      false,
    ),
    p = body.hitbox;
  const loadout = savedLoadout(level);
  dress(body,SUITS.player,!wreck,()=>loadout.primary);
  const editSuit=flightSuit(p);
  let locker:HTMLDialogElement|undefined;
  const decks=wreck?undefined:titanDecks(body,bridge,leave,(index)=>{
    const mate=createCharacter(scene,"watch"+index,createLook(scene,"watch"+index,Color3.Gray(),Color3.Teal()),false);
    dress(mate,{tint:[new Color3(.38,.7,.93),new Color3(.8,.55,.34),new Color3(.48,.8,.72),new Color3(.62,.6,.9)][index],ring:Color3.Teal()},false);
    mate.typing=true;
    return mate;
  });
  if(mode==="armory"){
    p.position.set(-3,1,6);
    p.rotation.y=-Math.PI/2;
    cam.alpha=0;
  } else p.position.set(0,1,-20);
  const life=bridge && refreshPower && titanLife(scene,bridge,world?.getName()??"",p,team,decor,refreshPower);
  if(!wreck) crewRoutine(scene,p,team,()=>life?.alarm()??false);
  const hullCenter = wreck ? undefined : titanHull(scene);
  const range = wreck ? undefined : buildRange(scene);
  const nearRange=()=>!decks?.upper() && range && p.position.x>2 && Math.abs(p.position.z-6)<4.5;
  let firing=false;
  function test(back:()=>void){
    firing=true;
    p.setEnabled(false);
    keys.clear();
    bar.style.display="none";
    cam.detachControl();
    return range!(loadout.primary,()=>{
      firing=false;
      p.setEnabled(true);
      cam.attachControl(engine.getRenderingCanvas(),true);
      bar.style.display="";
      back();
    });
  }
  const nearRack=()=>!wreck && p.position.x < -2 && Math.abs(p.position.z-6)<4.5;
  let rackMenu: ReturnType<typeof createArsenal> | undefined;
  const bar = document.createElement("section");
  bar.className = "oc-battle oc-deck";
  const title = document.createElement("b"),
    status = document.createElement("span");
  bar.append(title, status);
  if(!wreck){
    const suit=document.createElement("button");suit.textContent=text("Tenue de vol","Flight suit");
    suit.onclick=()=>{keys.clear();p.rotation.y=Math.PI/2-cam.alpha;locker=editSuit()};
    bar.append(suit);
  }
  if(pilot?.liveMap){
    const live=document.createElement("button");
    const setLive=(enabled:boolean)=>{
      const active=pilot.liveMap!(enabled);
      live.classList.toggle("active",active);
      live.textContent=active ? text("Direct · Suspendre","Live · Pause") :
        enabled ? text("Partie en pause","Game paused") : text("Activer la carte en direct","Resume live map");
    };
    setLive(false);
    live.onclick=()=>setLive(!live.classList.contains("active"));
    bar.append(live);
  }
  document.body.append(bar);
  const pad=walkingPad(engine.getRenderingCanvas()!);
  bar.classList.toggle("oc-walk",!!pad);
  scene.onDisposeObservable.add(()=>pad?.dispose());
  scene.onBeforeRenderObservable.add(()=>pad?.visible(!life?.busy()&&!decks?.busy()&&!locker?.open&&!rackMenu&&!seat&&!firing&&bar.style.display!=="none"&&!document.querySelector(".oc-range")));
  const keys = new Set<string>();
  let stage = 0,
    finished = false;
  const points = [
    new Vector3(5, 1, -6),
    new Vector3(5, 1, 18),
    new Vector3(0, 1, -20),
  ];
  const objective = () =>
    expedition==="ancient" ? [
      text("Alimenter le décodeur · équipage","Power the decoder · crew quarters"),
      text("Récupérer les archives · cockpit","Retrieve archives · cockpit"),
      text("Extraire les archives · hangar","Extract archives · hangar"),
    ][stage] : expedition==="boarding" ? [
      text("Neutraliser les moteurs · équipage","Disable engines · crew quarters"),
      text("Sécuriser le pont · cockpit","Secure the bridge · cockpit"),
      text("Capturer le vaisseau · hangar","Capture the ship · hangar"),
    ][stage] :
    [
      text("Rétablir le courant · équipage", "Restore power · crew quarters"),
      text("Récupérer les données · cockpit", "Recover data · cockpit"),
      text("Évacuer · hangar", "Evacuate · hangar"),
    ][stage];
  function leave() {
    if (finished) return;
    finished = true;
    scene.dispose();
    exit(stage === 3);
  }
  scene.onDisposeObservable.add(() => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", clear);
    controls.remove();
    rackMenu?.close();
    locker?.remove();
    bar.remove();
  });
  const nearPilot = () => pilot && !wreck && !decks?.upper() && Math.hypot(p.position.x,p.position.z-19) < 2.55;
  const nearShuttle = () => pilot && !wreck && !decks?.upper() && p.position.x<.65 && p.position.z < -14 && p.position.z > -22;
  let hangar=false;
  let seat: FreeCamera | undefined;
  let sortie: AdvancedDynamicTexture | undefined;
  const controls=document.createElement("section");
  controls.className="oc-battle";
  const info=document.createElement("b");
  const launch=document.createElement("button");
  const stand=document.createElement("button");
  launch.textContent=pad?text("Mission spatiale","Space mission"):text("Mission spatiale [E]","Space mission [E]");
  stand.textContent=text("Se lever [Échap]","Stand up [Esc]");
  const views=document.createElement("span");
  for(const [label,sign] of [[text("Bâbord","Port"),-1],[text("Axe","Center"),0],[text("Tribord","Starboard"),1],[text("Poupe","Stern"),2]] as const){
    const button=document.createElement("button");
    button.textContent=label;
    button.onclick=()=>look(sign);
    views.append(button);
  }
  function look(sign:number){
    if(!seat)return;
    seat.layerMask=0x0fffffff;
    seat.rotation.set(0,0,0);
    if(sign===2){
      seat.layerMask=HULL_LAYER;
      seat.position.set(-16,10,-60);
      seat.setTarget(new Vector3(0,-4,-12));
    }else if(sign){
      seat.position.set(sign*7.95,3.52,hangar?-17.7:17.7);
      seat.setTarget(new Vector3(sign*18,-.96,hangar?-14:11));
    }else{
      seat.position.set(hangar?-4.85:0,hangar?2.18:2.15,hangar?-20.9:19.13);
      seat.rotation.y=hangar?Math.PI:0;
      seat.rotation.x=hangar ? .14 : .025;
    }
  }
  controls.append(info,views,launch,stand);
  const excursions=document.createElement("span");
  if(pilot?.excursion){
    for(const [kind,label] of [["landing",text("Atterrissage","Landing")],["eva",text("Sortie EVA","Spacewalk")],["mining",text("Minage orbital","Orbital mining")]] as const){
      const button=document.createElement("button");button.textContent=label;
      button.onclick=()=>{leave();pilot.excursion?.(kind)};
      excursions.append(button);
    }
    controls.insertBefore(excursions,stand);
  }
  function updatePilot(){
    if (!pilot) return;
    const left=pilot.remaining();
    launch.disabled=!pilot.available() || left>0;
    info.textContent=!pilot.available()?text("Âge spatial requis","Space age required"):
      left>0?text("Recharge en pause · ","Cooldown paused · ")+formatMs(left):
      hangar ? text("Hangar · Prêt au décollage","Hangar · Ready for launch") :
      text("Siège pilote · Prêt au décollage","Pilot seat · Ready for takeoff");
  }
  function sit(fromHangar=false){
    hangar=fromHangar;
    excursions.hidden=!hangar;
    stand.textContent=hangar?text("Retour au hangar [Échap]","Back to hangar [Esc]"):text("Se lever [Échap]","Stand up [Esc]");
    keys.clear();
    cam.detachControl();
    p.setEnabled(false);
    seat=new FreeCamera("pilot",hangar ? new Vector3(-4.85,2.18,-20.9) : new Vector3(0,2.15,19.13),scene);
    seat.minZ=.04;seat.fov=1.08;
    look(0);
    scene.activeCamera=seat;
    bar.style.display="none";
    document.body.append(controls);
    updatePilot();
  }
  function standUp(){
    scene.activeCamera=cam;
    seat?.dispose();
    seat=undefined;
    controls.remove();
    bar.style.display="";
    p.setEnabled(true);
    cam.attachControl(engine.getRenderingCanvas(),true);
  }
  function cancelSortie(){
    const overlay=sortie;
    sortie=undefined;
    controls.style.display="";
    queueMicrotask(()=>overlay?.dispose());
  }
  function selectSortie(){
    if(!pilot || !seat || sortie || !pilot.available() || pilot.remaining()>0)return;
    controls.style.display="none";
    sortie=AdvancedDynamicTexture.CreateFullscreenUI("pilotSorties",true,scene);
    pilot.choose(sortie,leave,cancelSortie);
  }
  stand.onclick=standUp;
  launch.onclick=selectSortie;
  const interact = () => {
    if(seat){ selectSortie(); return; }
    if(nearPilot()){ sit(); return; }
    if(nearShuttle()){ sit(true); return; }
    if (rackMenu || firing) return;
    if(decks?.interact()){keys.clear();return;}
    if(decks?.upper())return;
    if (life?.interact()) { keys.clear(); return; }
    if (nearRange()) { test(()=>{}); return; }
    if (nearRack()) {
      keys.clear();
      rackMenu=createArsenal(loadout,level,()=>{rackMenu=undefined},test);
      return;
    }
    if (!wreck) {
      status.textContent = text(
        "Systèmes opérationnels. Équipage prêt au départ.",
        "Systems operational. Crew ready for departure.",
      );
      return;
    }
    if (Vector3.Distance(p.position, points[stage]) > 3) {
      status.textContent = text(
        "Approchez le terminal indiqué.",
        "Move closer to the marked terminal.",
      );
      return;
    }
    stage++;
    if (stage === 3 && expedition) { leave(); return; }
    if (stage === 3 && world) {
      world.storage.minerals = Math.min(
        world.capacity,
        world.storage.minerals + 60,
      );
      world.storage.tools = Math.min(world.capacity, world.storage.tools + 15);
      leave();
    }
  };
  let orbit: ArcRotateCamera | undefined;
  const exteriorBar=document.createElement("section");
  exteriorBar.className="oc-battle oc-deck";
  const returnButton=document.createElement("button");
  returnButton.textContent=text("Retour à bord [V]","Back aboard [V]");
  exteriorBar.append(text("Titan · Glisser pour tourner · Molette pour zoomer","Titan · Drag to orbit · Scroll to zoom"),returnButton);
  function toggleView(){
    if(scene.activeCamera===orbit && orbit){
      orbit.detachControl();
      scene.activeCamera=cam;
      cam.attachControl(engine.getRenderingCanvas(),true);
      bar.style.display="";
      exteriorBar.remove();
      return;
    }
    if(scene.activeCamera!==cam || firing || rackMenu)return;
    keys.clear();
    cam.detachControl();
    if(!orbit){
      if(!hullCenter)return;
      orbit=new ArcRotateCamera("Titan orbit",1.03,.77,101,hullCenter,scene);
      orbit.layerMask=HULL_LAYER;
      orbit.lowerRadiusLimit=48;
      orbit.upperRadiusLimit=110;
      orbit.panningSensibility=0;
      orbit.wheelPrecision=2;
    }
    scene.activeCamera=orbit;
    orbit.attachControl(engine.getRenderingCanvas(),true);
    bar.style.display="none";
    document.body.append(exteriorBar);
  }
  returnButton.onclick=toggleView;
  scene.onDisposeObservable.add(()=>exteriorBar.remove());
  if(!wreck){
    const view=document.createElement("button");
    view.textContent=text("Vue extérieure [V]","Exterior view [V]");
    view.onclick=toggleView;
    bar.append(view);
  }
  const down = (e: KeyboardEvent) => {
    if(life?.busy()||decks?.busy()||locker?.open)return;
    if(!wreck && !e.repeat && (e.code==="KeyV" || (orbit && scene.activeCamera===orbit && e.key==="Escape"))){toggleView();return;}
    if(orbit && scene.activeCamera===orbit)return;
    if (firing) return;
    if (seat) {
      if(e.repeat)return;
      if(e.key==="Escape") { if(sortie)cancelSortie();else standUp(); }
      else if(e.code==="KeyE")selectSortie();
      else if(!sortie && e.code==="ArrowLeft")look(hangar?1:-1);
      else if(!sortie && e.code==="ArrowRight")look(hangar?-1:1);
      else if(!sortie && e.code==="ArrowUp")look(0);
      else if(!sortie && e.code==="ArrowDown")look(2);
      return;
    }
    if (rackMenu) { if (e.key === "Escape") rackMenu.finish(); return; }
    if (e.key === "Escape") leave();
    else if (e.key.toLowerCase() === "e" && !e.repeat) interact();
    else keys.add(e.key.toLowerCase());
  };
  const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()),
    clear = () => keys.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", clear);
  for (const [caption, key] of [
    ["←", "a"],
    ["↑", "w"],
    ["↓", "s"],
    ["→", "d"],
    [text("Interagir [E]", "Interact [E]"), "e"],
    [world ? text("Retour en orbite", "Return to orbit") : text("Retour au briefing", "Back to briefing"), ""],
  ]) {
    if(pad&&key&&key!=="e")continue;
    const b = document.createElement("button");
    b.textContent = pad?caption.replace(" [E]",""):caption;
    bar.append(b);
    if (key === "e") b.onclick = interact;
    else if (!key) b.onclick = leave;
    else {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        keys.add(key);
      };
      b.onlostpointercapture = () => keys.delete(key);
    }
  }
  let before:{alpha:number;beta:number}|undefined;
  const marker = MeshBuilder.CreateTorus(
    "objective",
    { diameter: 2, thickness: 0.1 },
    scene,
  );
  marker.material = light;
  marker.isVisible = wreck;
  scene.onBeforeRenderObservable.add(() => {
    if (document.hidden || finished || firing || life?.busy() || (orbit && scene.activeCamera===orbit)) return;
    if (seat) { updatePilot(); return; }
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000),
      held = (...k: string[]) => Number(k.some((x) => keys.has(x)));
    decks?.update(dt);
    cam.target.copyFrom(p.position);cam.target.y+=.48;
    if(decks?.busy()||locker?.open)return;
    const f = held("w", "z", "arrowup") - held("s", "arrowdown")+(pad?.stick.y??0),
      r = held("d", "arrowright") - held("a", "q", "arrowleft")+(pad?.stick.x??0);
    const move = new Vector3(
      -Math.cos(cam.alpha) * f - Math.sin(cam.alpha) * r,
      0,
      -Math.sin(cam.alpha) * f + Math.cos(cam.alpha) * r,
    );
    // Some seats turn the camera; it goes back once the figure is up.
    const view=decks?.view();
    if(view!==undefined&&!before){
      before={alpha:cam.alpha,beta:cam.beta};cam.alpha=view;cam.beta=Math.min(cam.beta,.95);
    }else if(view===undefined&&before){
      cam.alpha=before.alpha;cam.beta=before.beta;before=undefined;
    }
    // Seated or lying: any move gets up first.
    if(decks?.seated()){
      if(f||r)decks.standUp();
      else{cam.target.copyFrom(p.position);cam.target.y+=.48;status.textContent=pad?decks.station():"[E] "+decks.station();return;}
    }
    const {x: oldX, z: oldZ} = p.position;
    if (f || r) {
      move.normalize().scaleInPlace(5 * dt);
      const n = p.position.add(move);
      const walk=decks?.upper()?decks.canWalk:canWalk;
      const clear=(x:number,z:number)=>walk(x,z)&&(decks?.passable(x,z)??true)&&!decks?.crowded(p.position.x,p.position.z,x,z);
      if(clear(n.x,p.position.z))p.position.x=n.x;
      if(clear(p.position.x,n.z))p.position.z=n.z;
      p.rotation.y = Math.atan2(move.x, move.z);
    }
    body.animate(dt, p.position.x !== oldX || p.position.z !== oldZ);
    cam.layerMask=0x0fffffff | (p.position.z>0 && p.position.z<12 ? TARGET_LAYER : 0);
    cam.target.copyFrom(p.position);cam.target.y+=.48;
    title.textContent =
      (decks?.upper()?decks.title():rooms[Math.min(3, Math.max(0, Math.floor((p.position.z + 24) / 12)))]) +
      (pad?"":" · WASD / ZQSD");
    if (nearPilot()) status.textContent=text("Siège pilote · [E] S’asseoir","Pilot seat · [E] Sit down");
    else if (nearShuttle()) status.textContent=text("Navette · [E] Préparer la mission spatiale","Shuttle · [E] Prepare space mission");
    else if(decks?.station()) status.textContent="[E] "+decks.station();
    else if(decks?.upper())status.textContent=text("Ascenseur à la poupe","Elevator aft");
    else if (nearRange()) status.textContent=text("Stand de tir · [E] Tirer","Shooting range · [E] Shoot");
    else if (nearRack()) status.textContent = equipment(loadout) + text(" · [E] Choisir les armes"," · [E] Choose weapons");
    else if(life?.station()) status.textContent="[E] "+life.station();
    else if(life && p.position.z<0) status.textContent=p.position.z<-12?
      text("Machines à tribord →","Engine room to starboard →"):text("Quartiers privés à tribord →","Captain’s quarters to starboard →");
    else if (!wreck && (pad||status.textContent?.includes("[E]"))) status.textContent="";
    if(pad&&status.textContent)status.textContent=status.textContent.replace("[E] ","");
    if (wreck) {
      marker.position.copyFrom(points[stage]);
      if(stage<2)marker.position.z-=2;
      marker.position.y = 0.1;
      status.textContent =
        objective() +
        " · " +
        (expedition==="ancient" ? text("Durée des recherches −5 % par épave (4 max.)","Research time −5% per wreck (max. 4)") :
         expedition==="boarding" ? text("Chasseur récupéré","Captured fighter") :
         text("60 minerais + 15 outils", "60 minerals + 15 tools"));
    }
  });
  return scene;
}
