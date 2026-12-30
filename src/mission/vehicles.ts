import type {Scene} from "@babylonjs/core/scene";
import type {Mesh} from "@babylonjs/core/Meshes/mesh";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import {Color3} from "@babylonjs/core/Maths/math.color";

export function machine(scene:Scene,parent:Mesh,kind:number){
  const material=(hex:string,light=false)=>{
    const mat=new StandardMaterial(hex,scene);mat.diffuseColor=Color3.FromHexString(hex);
    if(light)mat.emissiveColor=mat.diffuseColor;
    return mat;
  };
  const white=material("#cad9df"),steel=material("#243346"),light=material("#24d7ef",true);
  function part(x:number,y:number,z:number,w:number,h:number,d:number,mat=white){
    const box=MeshBuilder.CreateBox("chassis",{width:w,height:h,depth:d},scene);
    box.parent=parent;box.position.set(x,y,z);box.material=mat;box.isPickable=false;return box;
  }
  const wheels:Mesh[]=[];
  if(kind){
    if(kind===3){
      for(const side of [-1,1]){
        part(.57*side,.38,0,.42,.64,.72);
        part(.58*side,.38,-.37,.27,.12,.02,light);
        part(.32*side,-.53,-.17,.33,.78,.34,steel);
      }
      part(0,.26,-.37,.7,1,.3,steel);
    }else{
      part(0,-.38,0,1.6,.55,2.65);
      part(0,-.13,.99,1.36,.54,.54,steel);
      part(0,-.07,1.27,1.3,.17,.05,light);
      if(kind===2){
        part(0,.12,.85,1.34,.48,1,steel);
        part(0,.24,1.97,.26,.26,1.64);
      }
      for(const side of [-1,1]){
        if(kind===2)part(side*.94,-.58,0,.48,.64,2.91,steel);
        part(side*.57,-.42,-1.34,.29,.12,.04,light);
        for(const z of [-.91,0,.91]){
          const wheel=MeshBuilder.CreateCylinder("wheel",{height:.46,diameter:.78,tessellation:12},scene);
          wheel.parent=parent;wheel.position.set(side*.93,-.59,z);
          wheel.rotation.z=Math.PI/2;wheel.material=steel;wheel.isPickable=false;wheels.push(wheel);
          const cap=part(side*1.17,-.59,z,.04,.36,.36);
          wheels.push(cap);
        }
      }
    }
  }
  return (meters:number)=>{for(const wheel of wheels)wheel.rotation.x+=meters/.39};
}