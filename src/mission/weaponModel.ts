import {TransformNode} from "@babylonjs/core/Meshes/transformNode";
import {MeshBuilder} from "@babylonjs/core/Meshes/meshBuilder";
import {Color3} from "@babylonjs/core/Maths/math.color";
import {StandardMaterial} from "@babylonjs/core/Materials/standardMaterial";
import type {Scene} from "@babylonjs/core/scene";
import type {PrimaryId,SecondaryId} from "./weapons";
export type WeaponId=PrimaryId|SecondaryId;
export const barrel={rifle:.68,shotgun:.56,marksman:.96,plasma:.65,grenade:.08};

// Local origin is the grip. The muzzle points along +Z.
export function weaponModel(scene:Scene,id:WeaponId){
 const root=new TransformNode(id,scene);
 const tint={rifle:"#ffad42",shotgun:"#ff6239",marksman:"#64e6ff",plasma:"#74ffaf",grenade:"#b5ed62"}[id];
 const dark="#162435",metal="#80919d",shell="#e6ebed";
 function part(z:number,y:number,d:number,h:number,w:number,color:string,x=0,round=false){
   const key="armory-"+color;
   let mat=scene.getMaterialByName(key);
   if(!mat){
     const surface=new StandardMaterial(key,scene);
     surface.diffuseColor=Color3.FromHexString(color);
     if(color===tint)surface.emissiveColor=surface.diffuseColor.scale(.8);
     mat=surface;
   }
   const mesh=round?MeshBuilder.CreateCylinder("barrel",{diameter:h,height:d,tessellation:16},scene):MeshBuilder.CreateBox("component",{width:w,height:h,depth:d},scene);
   if(round)mesh.rotation.x=Math.PI/2;
   mesh.parent=root;mesh.position.set(x,y,z);mesh.material=mat;mesh.isPickable=false;
   return mesh;
 }
 if(id==="grenade"){
   part(0,0,.16,.135,.135,dark,0,true).rotation.x=0;
   for(const y of [-.06,0,.06])part(0,y,.017,.145,.145,y?tint:metal,0,true).rotation.x=0;
   part(0,.105,.085,.056,.07,metal);part(.04,.135,.13,.025,.04,tint);
   return root;
 }
 const long=id==="marksman", pump=id==="shotgun", plasma=id==="plasma";
 part(0,.01,.073,.2,.065,dark).rotation.x=.24;
 part(.1,.137,.39,.14,.103,dark);
 part(.085,.17,.32,.08,.115,shell);
 part(.055,.158,.18,.022,.12,tint);
 part(-.16,.115,.16,.058,.055,metal);
 part(-.26,.105,.15,.127,.094,dark);
 part(-.335,.1,.025,.16,.105,metal);
 part(.15,.025,.084,.16,.077,metal).rotation.x=-.17;
 const end=barrel[id];
 part((end+.21)/2,.134,end-.21,.056,.056,metal,0,true);
 part(end-.046,.134,.092,.086,.086,dark,0,true);
 part(end,.134,.012,.067,.067,tint,0,true);
 if(plasma){
   for(let i=0;i<7;i++)part(.295+i*.044,.135,.036,i%2?.157:.196,.16,i%2?tint:shell,0,true);
 }else{
   part(.335,.12,.232,.11,.121,pump?dark:metal);
   for(let i=0;i<5;i++)part(.25+i*.04,.116,.016,.086,.13,pump?tint:dark);
   if(pump)part(.441,.074,.24,.05,.05,metal,0,true);
   if(long){
     part(.1,.246,.14,.082,.055,dark);
     part(.1,.299,.35,.08,.08,dark,0,true);
     for(const z of [-.065,.265])part(z,.299,.063,.115,.115,metal,0,true);
     part(.3,.299,.01,.088,.088,tint,0,true);
   }else part(.04,.24,.095,.063,.052,dark);
 }
 return root;
}