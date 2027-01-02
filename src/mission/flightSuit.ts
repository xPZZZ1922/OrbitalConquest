import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { isEnglish } from "../core/language";

const t = (fr:string,en:string) => isEnglish()?en:fr;
const key = "orbitalConquest.flightSuit";
const defaults = { helmet:0, suit:0, color:"#b9ceda", trim:"#54dce5", badge:0, gear:0 };
type Appearance = typeof defaults;

function read(): Appearance {
  const result = {...defaults};
  try {
    const values = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const field of ["color","trim"] as const)
      if (/^#[0-9a-f]{6}$/i.test(values[field])) result[field] = values[field];
    for (const field of ["helmet","suit","badge","gear"] as const)
      if ([0,1,2].includes(values[field])) result[field] = values[field];
  } catch { /* Keep the expedition uniform when storage is unavailable. */ }
  return result;
}

export const flightSuitTint = () => Color3.FromHexString(read().color);

/** Equipment uses hitbox coordinates so both the lightweight and skinned figures can wear it. */
export function flightSuit(body:Mesh) {
  const scene = body.getScene();
  const shell = new StandardMaterial("flightSuitShell",scene);
  const trim = new StandardMaterial("flightSuitTrim",scene);
  const glass = new StandardMaterial("flightSuitGlass",scene);
  glass.diffuseColor = Color3.FromHexString("#143547");
  glass.specularColor = Color3.White();
  let pieces:TransformNode;
  let appearance = read();

  function fit(){
    pieces?.dispose();
    pieces = new TransformNode("flightSuitEquipment",scene);
    pieces.parent = body;
    shell.diffuseColor = Color3.FromHexString(appearance.color);
    trim.diffuseColor = Color3.FromHexString(appearance.trim);
    trim.emissiveColor = trim.diffuseColor.scale(.7);
    for(const id of [body.name+"Armor","astronaut-"+body.name+"-suit"]){
      const material=scene.getMaterialByName(id);
      if(material instanceof PBRMaterial) material.albedoColor = shell.diffuseColor;
    }
    function box(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat=shell){
      const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
      mesh.position.set(x,y,z);mesh.parent=pieces;mesh.material=mat;mesh.isPickable=false;
      return mesh;
    }
    const helmet=MeshBuilder.CreateSphere("flightHelmet",{diameter:1,segments:12},scene);
    helmet.parent=pieces;helmet.position.set(0,.73,0);helmet.material=shell;helmet.isPickable=false;
    helmet.scaling.set(.54+appearance.helmet*.04,.51,.51);
    box("visor",0,.75,.228,appearance.helmet===2?.5:.39,appearance.helmet===1?.19:.12,.094,glass);
    if(appearance.helmet===1)box("headlamp",0,.93,.15,.13,.07,.1,trim);
    if(appearance.helmet===2)for(const x of [-.28,.28])box("comms",x,.74,0,.085,.2,.17);
    if(appearance.suit===1)for(const x of [-.32,.32])box("pauldron",x,.44,0,.25,.18,.42);
    if(appearance.suit===2)for(const x of [-.19,.19])box("harness",x,.22,.216,.08,.51,.04,trim);
    for(let i=0;i<=appearance.badge;i++)box("rank",-.16,.32-i*.046,.25,.111,.025,.035,trim).rotation.z=.3;
    if(appearance.gear===1)for(const x of [-.14,.14]){
      const tank=MeshBuilder.CreateCapsule("oxygenTank",{height:.68,radius:.12,tessellation:10},scene);
      tank.parent=pieces;tank.position.set(x,.15,-.34);tank.material=trim;tank.isPickable=false;
    }
    if(appearance.gear===2){
      box("radio",0,.21,-.32,.4,.47,.23);
      box("aerial",-.13,.63,-.34,.035,.43,.035,trim);
    }
  }
  fit();
  return function open(){
    const dialog=document.createElement("dialog");
    dialog.className="oc-council";
    dialog.style.cssText="margin: auto 2vw auto auto;width:min(290px,52vw);max-height:82dvh;overflow:auto";
    const header=document.createElement("header");
    const name=document.createElement("strong");name.textContent=t("Tenue de vol","Flight suit");
    const close=document.createElement("button");close.textContent="×";close.ariaLabel=t("Fermer","Close");
    close.onclick=()=>dialog.close();header.append(name,close);dialog.append(header);
    function save(){
      try { localStorage.setItem(key,JSON.stringify(appearance)); } catch { /* Session appearance still applies. */ }
      fit();
    }
    function row(label:string, control:HTMLElement){
      const line=document.createElement("label");
      line.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;flex-wrap:wrap";
      line.append(label,control);dialog.append(line);
    }
    const options=[
      ["helmet",t("Casque","Helmet"),[t("Orbital","Orbital"),t("Lampe","Headlamp"),t("Transmissions","Comms")]],
      ["suit",t("Combinaison","Suit"),[t("Pilote","Pilot"),t("Blindée","Armored"),t("Éclaireur","Scout")]],
      ["badge",t("Insigne","Insignia"),[t("Aspirant","Cadet"),t("Officier","Officer"),t("Commandant","Commander")]],
      ["gear",t("Équipement","Equipment"),[t("Standard","Standard"),t("Oxygène","Oxygen"),t("Radio","Radio")]],
    ] as const;
    for(const [field,label,values] of options){
      const select=document.createElement("select");
      values.forEach((value,index)=>select.add(new Option(value,String(index))));
      select.selectedIndex=appearance[field];select.onchange=()=>{appearance[field]=select.selectedIndex;save()};
      row(label,select);
    }
    for(const [field,label] of [["color",t("Couleur","Color")],["trim",t("Accents","Trim")]] as const){
      const input=document.createElement("input");input.type="color";input.value=appearance[field];
      input.oninput=()=>{appearance[field]=input.value;save()};row(label,input);
    }
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);dialog.showModal();
    return dialog;
  };
}
