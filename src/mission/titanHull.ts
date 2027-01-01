import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

export const HULL_LAYER = 0x10000000;

// Stations along the keel: longitudinal coordinate, half-beam, half-height, elevation.
type Section = [number,number,number,number];
export function titanHull(scene: Scene) {
  const batches = new Map<StandardMaterial,Mesh[]>();
  function finish(hex:string, emission=0){
    const m=new StandardMaterial("Titan "+hex,scene);
    m.diffuseColor=Color3.FromHexString(hex).scale(emission ? .58 : .51);
    m.emissiveColor=Color3.FromHexString(hex).scale(emission);
    m.specularColor=new Color3(.23,.27,.33);
    m.specularPower=42;
    m.backFaceCulling=false;m.twoSidedLighting=true;
    batches.set(m,[]);
    return m;
  }
  const pearl=finish("#adbfd1"), edge=finish("#637e99"), navy=finish("#122840"), joint=finish("#081524"),
    gold=finish("#db952e"), amber=finish("#ffbc4d",.64), ice=finish("#63efff",1.4),
    glass=finish("#073e62",.32), teal=finish("#079ebf",.65);
  const shared = new Set<Mesh>();
  let visibleInside = false;
  function add(part:Mesh,m:StandardMaterial){
    if(visibleInside)shared.add(part);
    part.material=m;
    batches.get(m)!.push(part);
    return part;
  }
  function skin(rows:Vector3[][],m:StandardMaterial){
    return add(MeshBuilder.CreateRibbon("armour",{pathArray:rows},scene),m);
  }
  function loft(x:number,sections:Section[],m:StandardMaterial, exponent=.66){
    const curve=(v:number)=>Math.sign(v)*Math.abs(v)**exponent;
    skin(sections.map(([z,w,h,y])=>Array.from({length:41},(_,i)=>{
      const a=i*Math.PI/20;
      return new Vector3(x+w*curve(Math.cos(a)),y+h*curve(Math.sin(a)),z);
    })),m);
  }
  function tube(path:Vector3[],radius:number,m:StandardMaterial){
    add(MeshBuilder.CreateTube("piping",{path,radius,tessellation:10,cap:Mesh.CAP_ALL},scene),m);
  }
  function ring(x:number,y:number,z:number,r:number,width:number,m:StandardMaterial,vertical=false){
    const part=add(MeshBuilder.CreateTorus("collar",{diameter:r*2,thickness:width,tessellation:40},scene),m);
    part.position.set(x,y,z);
    if(vertical)part.rotation.x=Math.PI/2;
    return part;
  }
  function pod(x:number,y:number,z:number,w:number,h:number,d:number,m:StandardMaterial){
    const p=add(MeshBuilder.CreateSphere("cowl",{diameterX:w,diameterY:h,diameterZ:d,segments:16},scene),m);
    p.position.set(x,y,z);
  }
  function thruster(x:number,y:number,z:number,r:number){
    for(const [a,b,m] of [[0,1.03,joint],[.22,1,edge],[.36,.98,navy],[.59,1,gold],[.68,.97,joint],[.86,.94,edge],[.98,.87,navy]] as const){
      const part=add(MeshBuilder.CreateCylinder("turbine",{diameter:r*b*2,height:r*.38,tessellation:40},scene),m);
      part.rotation.x=Math.PI/2;part.position.set(x,y,z-a*r);
    }
    for(const k of [.36,.62,.79])ring(x,y,z-1.19*r,r*k,.09*r,ice,true);
    pod(x,y,z-1.18*r,r*.8,r*.8,r*.33,teal);
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8;
      const point=(t:number)=>new Vector3(x+Math.cos(a)*r*t,y+Math.sin(a)*r*t,z-1.18*r);
      tube([point(.41),point(.74)],.035*r,teal);
    }
  }

  loft(0,[[-26,0,0,2],[-25,8,3.2,2],[-20,11,4,2],[-10,13,4.8,2],[7,12,4.4,2],[19,9.6,3.3,2],[29,5,1.95,2],[37,0,0,2]],navy);
  loft(0,[[-25,0,0,3],[-23,8,2.9,3],[-15,11.8,4,3],[4,12,4.3,3],[17,9.6,3.6,3],[27,5.7,2.2,3],[36.7,.1,.1,2.2]],pearl);
  loft(0,[[-24,0,0,4],[-21,5.2,2.75,4],[-6,6.1,4.2,4],[14,6.5,3.4,4],[23,5.2,2.32,4],[34,1.4,.75,3.1],[37,0,0,2.2]],gold);
  loft(0,[[-5,0,0,7],[-2,4.85,1.7,7],[8,5.7,2.9,7],[15,4.1,2,7],[21,0,0,6.5]],joint);
  loft(0,[[-3,0,0,7.5],[0,4.1,1.62,7.5],[8,5.25,2.7,7.5],[14,3.95,1.9,7.5],[19,0,0,7]],glass);
  for(const z of [2,7,12]){
    const w=z===12?4.6:z===7?5.25:4.65;
    loft(0,[[z-.18,w,2.9,7.35],[z+.18,w,2.9,7.35]],edge);
  }
  for(const side of [-1,1]){
    tube([new Vector3(side*3.5,6.25,22),new Vector3(side*1.5,4.54,30),new Vector3(side*.1,2.5,36.8)],.105,amber);
    for(let j=0;j<10;j++){
      const z=-17+1.65*j;
      tube([new Vector3(side*6.8,7.1,z),new Vector3(side*9.25,6.77,z-.8)],.37,joint);
      tube([new Vector3(side*6.9,7.41,z),new Vector3(side*8.8,7.19,z-.68)],.07,j%3?edge:ice);
    }
    for(const z of [-14,-6,2,10]){
      const x=side*10;
      loft(x,[[z-4,0,0,4],[z-3.3,2.8,2.3,4],[z+2.4,2.4,2.5,4],[z+5,0,0,4]],edge);
    }
    visibleInside=true;
    thruster(side*5.3,2,-24,2.55);
    visibleInside=false;
  }
  // Keel plating and service lights.
  loft(0,[[-24,0,0,-.6],[-21,6,1.6,-.6],[-9,8,2.9,-.6],[8,7,2.6,-.6],[25,2,1.2,.1],[29,0,0,1]],edge);
  loft(0,[[-22,0,0,-1.1],[-17,4,1.9,-1.1],[3,4.5,2.8,-1.1],[20,1.5,1.25,-1.1],[26,0,0,-.5]],navy);
  for(const s of [-1,1]){
    tube([new Vector3(s*5,-2.5,-15),new Vector3(s*5.6,-2.93,-7),new Vector3(s*5,-2.83,4),new Vector3(s*3.4,-2.36,12)],.21,gold);
    for(let i=0;i<12;i++){
      const z=-14+i*1.9;
      tube([new Vector3(s*10.5,4.1,z),new Vector3(s*12.9,4.1,z-.2)],.095,ice);
      tube([new Vector3(s*2.9,-3.41,z),new Vector3(s*4,-3.26,z+.45)],.11,i%4?joint:teal);
    }
  }
  visibleInside=true;
  thruster(0,2,-25,2.2);
  // The launch apron bridges the three engines below the aft pressure curtain.
  loft(0,[[-30,7.4,.09,5.4],[-27,9,.5,5.4],[-23,9.4,.69,5.4],[-22.9,9.2,.2,5.4]],edge);
  // Transverse deck joints and illuminated approach marks.
  for(let i=0;i<8;i++){
    const z=-23.42-i*.86;
    const y=z < -27 ? 5.51+(z+30)*.144 : 5.94+(z+27)*.054;
    tube([new Vector3(-6.75,y,z),new Vector3(6.75,y,z)],.037,joint);
    for(let j=0;j<4;j++){
      tube([new Vector3(2+j,y+.025,z+.16),new Vector3(2.67+j,y+.025,z+.16)],.061,navy);
    }
    if(i%2===0)tube([new Vector3(-5.04,y+.03,z+.25),new Vector3(-4.7,y+.03,z),new Vector3(-4.36,y+.03,z+.25)],.05,ice);
  }
  for(const sign of [-1,1]){
    const x=sign*8.2;
    loft(x,[[-30,.23,.17,5.55],[-28,1.14,.9,5.6],[-24,1.68,1.12,5.6],[-22.95,1.65,.57,5.35],[-22.8,0,0,5.35]],pearl);
    tube([new Vector3(x,6.03,-23.15),new Vector3(x,6.8,-24),new Vector3(x,6.58,-28),new Vector3(x,5.78,-30)],.115,gold);
    for(let i=0;i<6;i++){
      const z=-23.7-i*.85;
      tube([new Vector3(sign*7.66,6.78-.058*i,z),new Vector3(sign*8.72,6.78-.058*i,z)],.078,navy);
    }
    const lane=-4.7+sign*2.36;
    tube([new Vector3(lane,6.32,-22.9),new Vector3(lane,6.13,-26),new Vector3(lane,5.58,-30)],.09,amber);
    for(let i=0;i<7;i++){
      const z=-23.5-i*.92,y=6.37-.059*i-.012*i*i;
      tube([new Vector3(lane-sign*.55,y,z),new Vector3(lane-sign*.18,y,z+.25)],.065,ice);
    }
    // Forward gunwales follow the gold ridge down to the bow.
    tube([new Vector3(sign*5,6.23,22),new Vector3(sign*3.5,5.44,26),new Vector3(sign*1.3,3.48,34)],.19,edge);
  }
  loft(0,[[22,6,.6,5.6],[26,4.65,.48,5],[32,2.3,.4,3.64],[37,0,0,2.2]],gold);
  visibleInside=false;
  pod(0,7.7,-10,8.6,1.9,8.6,joint);
  for(const [r,m] of [[4,gold],[3.43,edge],[2.85,ice],[2.4,joint]] as const)ring(0,8.46,-10,r,.36,m);
  pod(0,8.5,-10,4.3,1.52,4.3,teal);
  ring(0,9.14,-10,1.2,.15,ice);
  for(let i=0;i<6;i++)tube([new Vector3(-3.2,7.35,-16-i*.93),new Vector3(3.2,7.35,-16-i*.93)],.24,i===0?amber:navy);


  // Swept lifting surfaces with inset cooling panels and raised leading edges.
  for(const side of [-1,1]){
    visibleInside = true;
    const foil=(u:number,v:number,h:number)=>{
      const sweep=u*u*4+u*9;
      const chord=29-11*u*u;
      return new Vector3(side*(8+24*u),1.1+1.1*Math.sin(u*3)+Math.sin(Math.PI*v)*(2.6-1.8*u)+h,15-sweep-chord*v);
    };
    function panel(a:number,b:number,c:number,d:number,h:number,m:StandardMaterial){
      skin(Array.from({length:10},(_,i)=>Array.from({length:14},(_,j)=>foil(a+i*(b-a)/9,c+j*(d-c)/13,h))),m);
    }
    panel(0,1,0,1,0,joint);
    panel(0,1,0,1,-1.55,edge);
    for(const v of [0,1]){
      const path=Array.from({length:28},(_,i)=>foil(i/27,v,-.77));
      tube(path,.82,edge);
      tube(path.map(p=>p.add(new Vector3(0,.54,v ? .55 : -.55))),.12,v?ice:gold);
    }
    for(let j=0;j<6;j++){
      const a=j/6,b=a+.16;
      panel(a,b,.01,.245,.08,pearl);
      panel(a,b,.26,.315,.08,gold);
      panel(a,b,.32,.885,.08,navy);
      panel(a,b,.89,.99,.08,pearl);
      for(const v of [.48,.64]){
        panel(a+.014,b-.014,v,v+.024,.15,amber);
        panel(a+.014,b-.014,v+.029,v+.046,.15,edge);
      }
    }
    const x=side*17.4;
    loft(x,[[-19,0,0,3],[-17,3.9,2.8,3],[0,3.6,3,3],[11,2.7,2.4,3],[18,1.5,1.6,3],[21,0,0,3]],pearl);
    loft(x,[[-16,0,0,4],[-13,2,2.15,4],[5,1.75,2.3,4],[14,0,0,4]],navy);
    for(let j=0;j<9;j++){
      const z=-11+j*1.5;
      const ribs=Array.from({length:17},(_,k)=>{
        const t=(k-8)/8;
        const height=2.15+.15*(z+13)/18;
        return new Vector3(x+t*1.86,4+height*Math.pow(1-Math.abs(t)**3,.33)+.035,z+.27*(1-t*t));
      });
      tube(ribs,.125,j%4?edge:gold);
      if(j%4===0)tube(ribs.slice(3,14).map(p=>p.add(new Vector3(0,.114,0))),.032,amber);
    }
    for(const s of [-1,1]){
      // Riveted trim where the dorsal cooling insert meets the nacelle.
      tube([new Vector3(x+s*2.01,5.38,-13),new Vector3(x+s*1.94,5.58,0),new Vector3(x+s*1.8,5.5,6)],.078,edge);
      for(let j=0;j<14;j++){
        const z=-12.5+j*1.32;
        pod(x+s*1.96,5.53+.012*z,z,.19,.13,.19,j%4?joint:gold);
      }
      tube([new Vector3(x+s*2.1,4.38,13),new Vector3(x+s*1.36,4.05,17),new Vector3(x+s*.87,3.86,19)],.16,gold);
      for(let j=0;j<5;j++){
        const z=6+j*1.18;
        tube([new Vector3(x+s*1.9,5.39,z),new Vector3(x+s*2.7,4.72,z-.35)],.14,joint);
      }
    }
    thruster(x,2.8,-17,2.92);
    for(const [z,r,len,m] of [[18,1.42,6,edge],[20,1.5,.65,gold],[23,1,5.6,joint],[25,1.15,1.4,pearl],[25.78,.86,.2,navy],[25.9,.5,.15,ice]] as const){
      const barrel=add(MeshBuilder.CreateCylinder("emitter",{diameter:2*r,height:len,tessellation:32},scene),m);
      barrel.rotation.x=Math.PI/2;barrel.position.set(x,3,z);
    }
    const tip=side*31.8;
    loft(tip,[[-19,0,0,1],[-17,1.2,1.6,1],[-6,1.65,2,1],[1,1.04,1.2,1],[3,0,0,1]],pearl);
    tube([new Vector3(tip,2.7,-15),new Vector3(tip,3.12,-6),new Vector3(tip,2.31,1)],.19,gold);
    thruster(tip,1,-17,1.31);
    // The observation deck sees the inboard engine fairings below the firing line.
  }

  // Render the same wings, bow and stern from the deck and orbit.
  const center=new Vector3(0,-6.34,0);
  for(const parts of batches.values()){
    for(const visibleFromDeck of [false,true]){
      const group=parts.filter(part=>shared.has(part)===visibleFromDeck);
      if(!group.length)continue;
      const combined=Mesh.MergeMeshes(group,true,true)!;
      combined.name=visibleFromDeck?"Titan deck exterior":"Titan hull";
      combined.position.copyFrom(center);
      combined.isPickable=false;
      combined.layerMask=HULL_LAYER | (visibleFromDeck ? 0x0fffffff : 0);
    }
  }
  return center.add(new Vector3(0,2,2));
}
