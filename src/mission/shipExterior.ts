import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

function surface(scene:Scene,color:string,glow=false){
  const m=new StandardMaterial("airframe",scene);
  m.diffuseColor=Color3.FromHexString(color);
  if(glow){m.disableLighting=true;m.emissiveColor=m.diffuseColor;}
  return m;
}

// Two swept foils with tapered armour, engine nacelles and navigation strips.
export function wings(scene:Scene){
  const metal=surface(scene,"#8796a9"), trim=surface(scene,"#233447"), orange=surface(scene,"#ed7325");
  const lamp=surface(scene,"#6aefff",true);
  for(const side of [-1,1]){
    const point=(u:number,v:number,h:number)=>new Vector3(8.8+u*12,-.65+.65*u+h,6+side*(.65+u*3.1+v*(5-3*u)));
    function panel(u:number,U:number,v:number,V:number,h:number,m:StandardMaterial){
      const sheet=MeshBuilder.CreateRibbon("wing",{pathArray:[[point(u,v,h),point(u,V,h)],[point(U,v,h),point(U,V,h)]],sideOrientation:Mesh.DOUBLESIDE},scene);
      sheet.material=m;
    }
    panel(0,1,0,1,0,trim);
    for(let i=0;i<6;i++){
      const u=i/6,U=(i+1)/6-.004;
      panel(u,U,.035,.66,.02,metal);
      panel(u,U,.69,.92,.02,metal);
      panel(u,U,.09,.14,.034,orange);
      panel(u,U,.94,.98,.028,lamp);
    }
    for(const [r,len,dx,m] of [[.44,4.9,0,trim],[.46,2.7,.2,metal],[.47,.18,1.46,orange],[.41,.1,2.45,lamp], [.33,.13,2.48,trim]] as const){
      const pod=MeshBuilder.CreateCylinder("wingPod",{diameter:2*r,height:len,tessellation:24},scene);
      pod.rotation.z=Math.PI/2;pod.position.copyFrom(point(.66,.42,.03));pod.position.x+=dx;pod.material=m;
    }
    const fin=MeshBuilder.CreateBox("wingtip",{width:.18,height:.95,depth:2.1},scene);
    fin.position.copyFrom(point(1,.5,.37));fin.material=trim;fin.rotation.z=-.28;
    const beacon=MeshBuilder.CreateBox("beacon",{width:.19,height:.08,depth:2.12},scene);
    beacon.position.copyFrom(fin.position).addInPlaceFromFloats(.105,.38,0);beacon.material=lamp;
  }
}

export function orbitalView(scene:Scene){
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
  MeshBuilder.CreateSphere("stars",{diameter:620,segments:48,sideOrientation:Mesh.BACKSIDE},scene).material=stars;
  // Layered noise projected onto a curved ocean world, with a sunlit limb.
  const earth=new DynamicTexture("clouds",1024,scene,false);
  const g=earth.getContext();
  const data=g.getImageData(0,0,1024,1024);
  const grid=Float32Array.from({length:65536},()=>Math.random());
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
    data.data[p]=(9+cloud+160*rim)*sun;
    data.data[p+1]=(62+cloud+195*rim)*sun;
    data.data[p+2]=(129+cloud+166*rim)*sun;
    data.data[p+3]=255*Math.exp(-Math.max(0,r-1)*205);
  }
  g.putImageData(data,0,0);earth.update();
  const planet=surface(scene,"#000000",true);
  planet.emissiveTexture=earth;planet.opacityTexture=earth;earth.hasAlpha=true;
  const globe=MeshBuilder.CreatePlane("oceanWorld",{size:172},scene);
  globe.position.set(36,-69,116);globe.material=planet;
}
