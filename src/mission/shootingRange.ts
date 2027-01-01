import { orbitalView, wings } from "./shipExterior";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import "@babylonjs/core/Culling/ray";
import { playSfx } from "../core/AudioManager";
import { isEnglish, tr } from "../core/language";
import { barrel, weaponModel, type WeaponId } from "./weaponModel";
import { PRIMARIES, SECONDARIES, rangeHits, stations } from "./weapons";

const guns = {...PRIMARIES, ...SECONDARIES};
const ids = Object.keys(guns) as WeaponId[];

export function buildRange(scene: Scene) {
  wings(scene);
  const origin = new Vector3(7, 1.65, 6);
  const material = (hex: string) => {
    const m = new StandardMaterial("range",scene);
    m.emissiveColor = Color3.FromHexString(hex);
    m.disableLighting = true;
    return m;
  };
  const frame = material("#203650"), neon = material("#70edff"), amber = material("#ff9740");
  function rail(y:number,z:number,h:number,w:number,m=frame,x=8.85) {
    const mesh=MeshBuilder.CreateBox("rangeFrame",{width:.24,height:h,depth:w},scene);
    mesh.position.set(x,y,z);
    mesh.material=m;
    return mesh;
  }
  rail(.31,6,.62,9);
  rail(5.28,6,1.44,9);
  for (const z of [1.62,10.38]) rail(2.6,z,4,.28);
  for (const y of [.65,4.52]) rail(y,6,.045,8.56,neon);
  for (const z of [1.83,10.17]) rail(2.6,z,3.86,.055,amber);
  // Reinforced central firing port, flanked by two observation panes.
  for (const sign of [-1,1]) {
    const z=6+sign*1.24;
    rail(2.6,z,3.84,.135);
    rail(2.6,z-sign*.058,3.84,.015,neon,8.72).scaling.x=.06;
    for(let j=0;j<4;j++) rail(1.2+j*.07,z,.032,.093,amber,8.825);
  }
  for(const y of [1,2.3]){
    rail(y,6,.088,2.43);
    rail(y+(y===1 ? .044 : -.044),6,.012,2.36,neon,8.72).scaling.x=.06;
  }
  const glass = material("#61c9ff");
  glass.alpha=.075;
  rail(2.58,6,3.86,8.5,glass).isPickable=false;
  rail(.012,6,.02,7,amber,7);
  for (const z of [3,4,5,6,7,8,9]) rail(.016,z,.024,.32,neon,6.72);

  const targets=stations.map(({x,z,distance},i)=>{
    const radius=.53+distance*.021;
    const disc=MeshBuilder.CreateDisc("range-"+distance,{radius,tessellation:64},scene);
    disc.position.copyFrom(origin.add(new Vector3(x,0,z)));
    disc.rotation.y=Math.PI/2;
    const paint=new DynamicTexture("bullseye",512,scene,false);
    const c=paint.getContext();
    for(const [r,color] of [[256,"#83eaff"],[244,"#101e36"],[215,"#527697"],[210,"#112640"],[162,"#ffb14c"],[149,"#361c26"],[92,"#ff6938"],[65,"#741e14"],[34,"#fffacd"]] as const){
      c.fillStyle=color;c.beginPath();c.arc(256,256,r,0,Math.PI*2);c.fill();
    }
    for(let j=0;j<32;j++){
      c.save();c.translate(256,256);c.rotate(j*Math.PI/16);c.fillStyle="#beffff";c.fillRect(-2,218,4,j%4?9:24);c.restore();
    }
    paint.update();
    const face=material("#000000");face.emissiveTexture=paint;disc.material=face;
    const label=MeshBuilder.CreatePlane("distance",{width:radius*2.2,height:radius*.74},scene);
    label.parent=disc;label.position.y=radius*1.52;
    const map=new DynamicTexture("metres",{width:384,height:128},scene,false);
    map.drawText(distance+" m",null,96,"bold 92px sans-serif","#adffff","#091627",true);
    const ink=material("#000000");ink.emissiveTexture=map;label.material=ink;
    return {disc,face,i,flash:0};
  });
  scene.onBeforeRenderObservable.add(()=>{
    const now=performance.now();
    for(const t of targets){
      t.disc.position.y=origin.y+.12*Math.sin(now*.0014+t.i*2);
      t.face.emissiveColor.setAll(now < t.flash ? .68 : 0);
    }
  });
  return function start(initial: WeaponId, done:()=>void){
    const canvas=scene.getEngine().getRenderingCanvas()!;
    const previous=scene.activeCamera;
    const camera=new FreeCamera("firingLine",origin.clone(),scene);
    camera.minZ=.03;camera.rotation.y=Math.PI/2;
    scene.activeCamera=camera;
    const hud=document.createElement("section");
    hud.className="oc-battle oc-range";
    const status=document.createElement("b");
    hud.append(status);
    document.body.append(hud);
    const english=isEnglish();
    function button(label:string,action:()=>void){
      const b=document.createElement("button");b.textContent=label;b.onclick=action;hud.append(b);
    }
    let id=initial;
    let gun=weaponModel(scene,id);
    const ready=new Map<WeaponId,number>();
    let result="",kick=0;
    function equip(next:WeaponId){
      if(next!==id){gun.dispose();id=next;gun=weaponModel(scene,id);}
      gun.parent=camera;
      gun.scaling.setAll(.65);
      gun.position.set(.19,-.25,.48);
      gun.rotation.y=-.21;
      result="";
    }
    equip(id);
    function cycle(step:number){equip(ids[(ids.indexOf(id)+ids.length+step)%ids.length]);}
    function fire(e:PointerEvent){
      if(e.button!==0)return;
      const now=performance.now();
      if(now<(ready.get(id)??0))return;
      const rect=canvas.getBoundingClientRect();
      const ray=scene.createPickingRay(e.clientX-rect.left,e.clientY-rect.top,null,camera);
      const pick=scene.pickWithRay(ray,m=>targets.some(t=>t.disc===m));
      const index=targets.findIndex(t=>t.disc===pick?.pickedMesh);
      const end=pick?.pickedPoint??ray.direction.scale(32).add(origin);
      const beam=MeshBuilder.CreateLines("shot",{points:[Vector3.TransformCoordinates(new Vector3(0,.134,barrel[id]),gun.computeWorldMatrix(true)),end]},scene);
      beam.color=id==="plasma"?Color3.Green():new Color3(1,.7,.22);
      setTimeout(()=>beam.dispose(),100);
      kick=now+150;
      ready.set(id,now+guns[id].cooldownMs);
      playSfx(id==="grenade"?"explosion":id==="plasma"||id==="shotgun"?"plasma":"shot");
      if(index<0){result=english?"Miss":"Manqué";return;}
      const hits=rangeHits(id,index);
      hits.forEach((damage,i)=>{if(damage)targets[i].flash=now+190;});
      const total=hits.reduce((a,b)=>a+b,0);
      result=stations[index].distance+" m · "+(total?tr("Dégâts totaux")+" "+total:tr("Hors de portée"));
    }
    const tick=scene.onBeforeRenderObservable.add(()=>{
      const now=performance.now();
      camera.fov=2*Math.atan(.64/scene.getEngine().getAspectRatio(camera));
      gun.position.y=-.25-(id==="marksman" ? .11 : 0);
      gun.position.z=.48-Math.max(0,kick-now)*.00055;
      const ms=(ready.get(id)??0)-now;
      status.textContent=tr(guns[id].name)+" · "+(result||(english?"Click a target":"Clique sur une cible"))+(ms>0?" · "+(ms/1000).toFixed(1)+" s":"");
    });
    function aim(e:PointerEvent){
      const rect=canvas.getBoundingClientRect();
      gun.rotation.y=-.21+((e.clientX-rect.left)/rect.width-.5)*.82;
    }
    canvas.addEventListener("pointermove",aim);
    const cursor=canvas.style.cursor;
    canvas.style.cursor="crosshair";
    canvas.addEventListener("pointerdown",fire);
    function key(e:KeyboardEvent){
      if(e.key==="Escape"||e.code==="KeyE"||e.code==="ArrowRight"||e.code==="ArrowLeft"){
        e.stopImmediatePropagation();
        if(e.repeat)return;
        if(e.key==="Escape")finish();else cycle(e.code==="ArrowLeft"?-1:1);
      }
    }
    window.addEventListener("keydown",key,true);
    function close(){
      window.removeEventListener("keydown",key,true);
      canvas.removeEventListener("pointerdown",fire);
      canvas.removeEventListener("pointermove",aim);
      canvas.style.cursor=cursor;
      scene.onBeforeRenderObservable.remove(tick);
      hud.remove();gun.dispose();scene.activeCamera=previous;camera.dispose();
    }
    function finish(){close();done();}
    button("←",()=>cycle(-1));
    button(english?"Weapon [E]":"Arme [E]",()=>cycle(1));
    button(tr("Retour à l’armurerie"),finish);
    return {close};
  };
}

export function briefingRange(parent:Scene, initial:WeaponId, done:()=>void){
  const scene=new Scene(parent.getEngine());
  new HemisphericLight("range",Vector3.Up(),scene);
  const render=parent.onAfterRenderObservable.add(()=>scene.render());
  function dispose(){parent.onAfterRenderObservable.remove(render);scene.dispose();}
  orbitalView(scene);
  const range=buildRange(scene)(initial,()=>{dispose();done();});
  return {close(){range.close();dispose();}};
}
