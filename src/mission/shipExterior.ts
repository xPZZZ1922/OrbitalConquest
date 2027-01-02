import { HULL_LAYER } from "./titanHull";
import type { BiomeId } from "../strategic/biomes";
import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";


function surface(scene:Scene,color:string,glow=false){
  const m=new StandardMaterial("airframe",scene);
  m.diffuseColor=Color3.FromHexString(color);
  if(glow){m.disableLighting=true;m.emissiveColor=m.diffuseColor;}
  return m;
}

export function orbitalView(scene:Scene, biome:BiomeId="oceanic", key="home"){
  const sky=new DynamicTexture("milkyWay",{width:4096,height:2048},scene,false);
  const c=sky.getContext();
  c.fillStyle="#020714";c.fillRect(0,0,4096,2048);
  for(let i=0;i<17000;i++){
    c.fillStyle=["#344466","#8898b3","#425878","#c8eeff"][i%4];
    const size=i%21?1:2;
    c.fillRect(Math.random()*4096,Math.random()*2048,size,size);
  }
  sky.update();
  const stars=surface(scene,"#000000",true);stars.emissiveTexture=sky;
  const skyMesh=MeshBuilder.CreateSphere("stars",{diameter:620,segments:48,sideOrientation:Mesh.BACKSIDE},scene);skyMesh.material=stars;skyMesh.layerMask|=HULL_LAYER;
  // Layered noise projected onto a curved ocean world, with a sunlit limb.
  const earth=new DynamicTexture("clouds",1024,scene,false);
  const g=earth.getContext();
  const data=g.getImageData(0,0,1024,1024);
  const [red,green,blue]={
    volcanic:[159,42,19], oceanic:[9,62,129], desert:[174,113,54], glacial:[69,138,169]
  }[biome];
  // A planet keeps its own cloud pattern across successive visits.
  let seed=Array.from(key).reduce((s,ch)=>(Math.imul(31,s)+ch.charCodeAt(0))>>>0,17);
  const grid=Float32Array.from({length:65536},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  });
  function noise(x:number,y:number){
    const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
    const n=(i:number,j:number)=>grid[(i&255)+256*(j&255)];
    return (n(a,b)*(1-u)+n(a+1,b)*u)*(1-v)+(n(a,b+1)*(1-u)+n(a+1,b+1)*u)*v;
  }
  for(let j=0;j<1024;j++)for(let i=0;i<1024;i++){
    const x=(i-512)/500,y=(j-512)/500,r=Math.hypot(x,y);
    if(r>1.02)continue;
    const z=Math.sqrt(Math.max(0,1-r*r)),u=28*Math.atan2(x,z),v=36*Math.asin(Math.max(-1,Math.min(1,y)));
    let f=0;
    for(let k=1;k<=32;k*=2)f+=noise(u*k,v*k)/Math.pow(k,.62);
    const cloud=Math.max(0,(f-1.34)*200),rim=Math.exp(-z*10),sun=Math.max(.045,Math.min(1,.35-.65*x-.83*y));
    const p=(j*1024+i)*4;
    data.data[p]=(red+cloud+160*rim)*sun;
    data.data[p+1]=(green+cloud+195*rim)*sun;
    data.data[p+2]=(blue+cloud+166*rim)*sun;
    data.data[p+3]=255*Math.exp(-Math.max(0,r-1)*205);
  }
  g.putImageData(data,0,0);earth.update();
  const planet=surface(scene,"#000000",true);
  planet.emissiveTexture=earth;planet.opacityTexture=earth;earth.hasAlpha=true;
  const globe=MeshBuilder.CreatePlane("oceanWorld",{size:172},scene);
  globe.position.set(36,-69,116);globe.material=planet;globe.layerMask|=HULL_LAYER;
}
