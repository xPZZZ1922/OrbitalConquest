import { Color3 } from "@babylonjs/core/Maths/math.color";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { isEnglish } from "../core/language";
import { suitGear } from "./suitGear";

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

/** Equipment is laid out in hitbox coordinates; suitGear hands it to the figure's bones. */
export function flightSuit(body:Mesh) {
  const scene = body.getScene();
  let remove:(()=>void)|undefined;
  let appearance = read();

  function fit(){
    remove?.();
    const color=Color3.FromHexString(appearance.color);
    for(const id of [body.name+"Armor","astronaut-"+body.name+"-suit"]){
      const material=scene.getMaterialByName(id);
      if(material instanceof PBRMaterial) material.albedoColor = color;
    }
    remove=suitGear(body,appearance);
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
