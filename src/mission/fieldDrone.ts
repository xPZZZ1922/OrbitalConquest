import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { isEnglish } from "../core/language";

export function fieldDrone(player:Mesh){
  const scene=player.getScene();
  const drone=new TransformNode("fieldDrone",scene);
  drone.position.copyFrom(player.position);drone.position.y+=1;
  const hull=new StandardMaterial("droneHull",scene);
  hull.diffuseColor=Color3.FromHexString("#8194a1");
  const glow=new StandardMaterial("droneBeacon",scene);
  glow.emissiveColor=Color3.FromHexString("#67f6d2");
  const body=MeshBuilder.CreateSphere("droneBody",{diameter:.48,segments:10},scene);
  body.scaling.set(1,.63,1.32);body.parent=drone;body.material=hull;body.isPickable=false;
  for(const x of [-.28,.28]){
    const hoop=MeshBuilder.CreateTorus("droneRotor",{diameter:.28,thickness:.045,tessellation:14},scene);
    hoop.position.x=x;hoop.parent=drone;hoop.material=glow;hoop.isPickable=false;
  }
  const lens=MeshBuilder.CreateSphere("scannerLens",{diameter:.16,segments:8},scene);
  lens.position.z=.27;lens.parent=drone;lens.material=glow;lens.isPickable=false;
  const indicator=MeshBuilder.CreateTorus("droneContact",{diameter:1.65,thickness:.07,tessellation:32},scene);
  indicator.material=glow;indicator.isPickable=false;indicator.isVisible=false;
  const goal=new Vector3();
  let seconds=0, nextHeal=6, nextScan=2, markUntil=0, messageUntil=0;
  let marked:Mesh|undefined;
  let message="";
  function report(fr:string,en:string){message=isEnglish()?en:fr;messageUntil=seconds+2.8}
  function nearest(meshes:readonly Mesh[], reach:number){
    let best:Mesh|undefined;
    for(const mesh of meshes){
      if(mesh.isDisposed())continue;
      const distance=Vector3.Distance(player.position,mesh.position);
      if(distance<reach){reach=distance;best=mesh}
    }
    return best;
  }
  return {
    position:drone.position,
    status:()=>seconds<messageUntil?message:"",
    update(dt:number, drops:readonly Mesh[], objectives:readonly Mesh[], threats:readonly Mesh[], injured:boolean){
      seconds+=dt;
      const drop=nearest(drops,7);
      const yaw=player.rotation.y;
      goal.set(player.position.x-1.4*Math.cos(yaw),player.position.y+.91+.13*Math.sin(seconds*3),player.position.z+1.4*Math.sin(yaw));
      if(drop)goal.copyFrom(drop.position);
      Vector3.LerpToRef(drone.position,goal,1-Math.exp(-dt*3),drone.position);
      drone.rotation.y=drop?Math.atan2(goal.x-drone.position.x,goal.z-drone.position.z):yaw;
      if(drop && Vector3.Distance(drop.position,drone.position)<1)report("Drone · ravitaillement","Drone · supply recovered");
      if(seconds>=nextScan){
        nextScan=seconds+7;
        marked=nearest(objectives,19)??nearest(threats,15);
        if(marked){markUntil=seconds+4;report("Drone · contact localisé","Drone · contact located")}
      }
      indicator.isVisible=Boolean(marked&&!marked.isDisposed()&&seconds<markUntil);
      if(indicator.isVisible&&marked){
        indicator.position.copyFrom(marked.position);indicator.position.y-=.5;
        indicator.scaling.setAll(1+.19*Math.sin(seconds*4));
      }
      if(injured&&seconds>=nextHeal){
        nextHeal=seconds+12;report("Drone · soin +6","Drone · repair +6");return 6;
      }
      return 0;
    }
  };
}
