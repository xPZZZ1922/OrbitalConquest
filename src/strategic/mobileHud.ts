import { canInstall, offerInstall } from "../core/install";
import { batterySaver, toggleSaver } from "../core/eco";
import { arrangeControls } from "../mission/touchControls";
import { radialMenu, type RadialMap } from "./radial";
import {DIFFICULTIES, EMBLEMS, RULERS, readProfile, type RulerId, type DifficultyId, type Profile} from "./profile";
import { iconSource, type IconName } from "../core/hudTheme";
import { SHIP_DEFS } from "./config";
import { tr, isEnglish } from "../core/language";
import type { BaseActions, BaseState, BaseTab } from "./baseView";
import type { DockItem, createTopBar } from "./hud";
import type { createFleet } from "./fleet";
import { FORMATIONS, STANCES } from "./fleetTactics";
import "./mobile.css";

const label = (fr:string,en:string) => isEnglish()?en:fr;
function node<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,text="",cls=""){
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  parent.append(el);
  return el;
}
function button(parent:HTMLElement,text:string,action:()=>void,icon?:IconName){
  const el=node(parent,"button",tr(text));
  if(icon){
    const img=document.createElement("img");
    img.src=iconSource(icon,"#87f2df");
    img.alt="";
    el.prepend(img);
  }
  el.onclick=action;
  return el;
}
export function createMobileHud(actions:BaseActions, fleet:ReturnType<typeof createFleet>,
  stats:ReturnType<typeof createTopBar>["stats"], dock:DockItem[], controls:{
    radialMap: RadialMap;
    visit:(mode?:"ship"|"armory")=>void;canBoard:()=>boolean;
    close:()=>void; home:()=>void; pause:()=>void; council:()=>void; speed:()=>void; fit:()=>void;
  }){
  const root=node(document.body,"section","","oc-mobile");
  root.hidden=true;
  root.onkeydown=e=>e.stopPropagation();
  const head=node(root,"header");
  const resources=button(head,"",()=>open("stocks"));
  const pause=button(head,"Ⅱ",controls.pause);
  const objective=button(root,"",()=>open("stocks"));
  objective.className="oc-goal";
  const selection=button(root,"",()=>open("fleet"));
  selection.className="oc-order";
  const radar=button(root,"+",()=>{
    hud.large=!hud.large;
    radar.textContent=hud.large?"−":"+";
    radar.style.right=hud.large?"216px":"116px";
  });
  radar.className="oc-enlarge";
  radar.ariaLabel=label("Taille du radar","Radar size");
  const nav=node(root,"nav");
  const veil=node(root,"div","","oc-veil");
  const sheet=node(veil,"article");
  const titlebar=node(sheet,"header");
  const title=node(titlebar,"strong");
  button(titlebar,"×",close).dataset.tip="close";
  const main=node(sheet,"main");
  const foot=node(sheet,"footer");
  const ground=button(foot,"",actions.onMission);
  const space=button(foot,"",()=>{close();actions.onSpaceMission()});
  veil.hidden=true;
  veil.onclick=e=>{if(e.target===veil)close()};
  let previousGoal="",previousCount=-1;
  let page="",tab:BaseTab="buildings",detail="",last="",summary="",goal="",previous="";
  let state:BaseState|undefined;
  function close(){
    controls.close();
    veil.hidden=true;
    page=last=detail="";
    main.replaceChildren();
  }
  function open(next:string){
    close();
    hud.box=false;
    page=next;
    veil.hidden=false;
    foot.hidden=next!=="base"&&next!=="missions";
    main.replaceChildren();
    main.scrollTop=0;
    if(!foot.hidden)controls.home();
    else draw();
  }
  button(nav,"Carte",()=>{close();hud.box=false;fleet.clearSelection();controls.fit()},"planet");
  button(nav,"Base",()=>open("base"),"home").dataset.tip="base";
  button(nav,"Flotte",()=>open("fleet"),"rocket").dataset.tip="fleet";
  button(nav,"Missions",()=>open("missions"),"flag");
  button(nav,label("Plus","More"),()=>open("more"),"settings").dataset.tip="more";
  const wheel=radialMenu(root,controls.radialMap,fleet,()=>open("fleet"));
  function draw(){
    const scroll=main.scrollTop;
    const draft=main.querySelector<HTMLInputElement>("input[placeholder]")?.value;
    main.replaceChildren();
    const row=()=>node(main,"div","","oc-row");
    function order(name:string,fn:()=>void){
      button(main,name,()=>{close();fn()});
    }
    if(page==="more"){
      title.textContent=label("Commandement","Command");
      const eco=button(main,label("Économie de batterie · 30 i/s","Battery saver · 30 FPS")+
        (batterySaver()?" · ON":" · OFF"),()=>{toggleSaver();draw()});
      eco.classList.toggle("active",batterySaver());
      order(label("Conseil","Council"),controls.council);
      if(canInstall()) order(label("Ajouter à l’écran d’accueil","Add to Home Screen"),()=>offerInstall(true));
      order(label("Vitesse ×1 / ×2","Speed ×1 / ×2"),controls.speed);
      const grid=node(main,"div","","oc-grid");
      for(const item of dock)button(grid,item.label,()=>{close();item.onClick()},item.icon).dataset.tip=item.icon;
      node(main,"strong",label("Commandes tactiles","Touch controls"));
      order(label("Déplacer les commandes","Reposition controls"),arrangeControls);
      node(main,"small",label("Appui long sur une planète ou un vaisseau pour les actions rapides.","Hold a planet or ship to open quick actions."));
      const hand=button(main,"",()=>{
        localStorage.setItem("oc.left",String(localStorage.getItem("oc.left")!=="true"));draw()
      });
      hand.textContent=label("Gaucher","Left-handed")+" · "+(localStorage.getItem("oc.left")==="true"?"ON":"OFF");
      for(const [key,name,min,max] of [["aim",label("Sensibilité","Sensitivity"),50,180],["opacity",label("Opacité","Opacity"),45,100],["size",label("Taille","Size"),100,120]] as const){
        const wrap=node(main,"label",name);
        const input=node(wrap,"input"); input.type="range";input.min=String(min);input.max=String(max);
        input.value=localStorage.getItem("oc."+key)??"100";
        input.oninput=()=>localStorage.setItem("oc."+key,input.value);
      }
    }else if(page==="stocks"){
      title.textContent=tr("Base");
      node(main,"p",goal);
      for(const [id,s] of stats){
        const line=row();node(line,"img").src=iconSource(id,"#78efdc");
        node(line,"b",s.value.text);node(line,"span",tr(s.detail.text));
      }
    }else if(page==="fleet"){
      const f=fleet.commandState();
      title.textContent=tr("Flotte")+" · "+f.total;
      node(main,"p",f.shipTypes.join(" · ")+" "+f.orders.map(tr).join(" · "));
      order(label("Sélection par rectangle","Box selection"),()=>hud.box=true);
      const types=row();
      for(const [name,fn] of [["Combat",fleet.selectAllCombats],["Radars",fleet.selectAllRadars],["Soutien",fleet.selectAllSupports]] as const){
        button(types,name,()=>{fleet.clearSelection();fn();draw()});
      }
      const list=node(main,"details");
      node(list,"summary",label("Sélection multiple","Multiple selection")+" · "+fleet.allShips().length);
      const selected=new Set(fleet.selectedShips());
      fleet.allShips().forEach((ship,i)=>{
        const name=SHIP_DEFS.find(d=>d.kind===fleet.shipKind(ship))?.label??fleet.shipKind(ship);
        const entry=button(list,(i+1)+" · "+tr(name),()=>{
          if(selected.has(ship))selected.delete(ship);else selected.add(ship);
          fleet.selectShips(selected,false);
          draw();
          main.querySelector("details")!.open=true;
        });
        if(fleet.shipKind(ship)==="scout"){
          entry.dataset.tip="scout";
          list.open=true;
        }
        entry.classList.toggle("active",selected.has(ship));
      });
      if(f.total){
        order(label("Déplacer · toucher la destination","Move · tap destination"),()=>{});
        order("Stop",fleet.stopSelected);
        if(f.scouts){
          order("Auto-exploration",fleet.toggleExploration);
          order(label("Sonder autour du centre de la carte · 24 u","Survey around map centre · 24 u"),fleet.surveyArea);
        }
        if(f.fleet){
          function options<T extends string>(values:readonly T[],current:T|undefined,names:string[],act:(value:T)=>void){
            const grid=node(main,"div","","oc-grid");
            values.forEach((v,i)=>button(grid,isEnglish()?v:names[i],()=>{act(v);draw()}).classList.toggle("active",v===current));
          }
          options(FORMATIONS,f.formation,["Libre","Ligne","Pointe","Colonne","Cercle","Escorte"],fleet.setFormation);
          options(STANCES,f.stance,["Défensif","Agressif","Passif","Tenir","Patrouille"],fleet.setStance);
        }
        order(label("Désélectionner","Deselect"),fleet.clearSelection);
      }
    }else if(state){
      const s=state;
      title.textContent=s.title;
      node(main,"span",tr(s.subtitle));
      if(page==="missions"){
        const boarding=row();
        button(boarding,"Armurerie",()=>{close();controls.visit("armory")});
        button(boarding,label("Embarquer","Board"),()=>{close();controls.visit("ship")}).disabled=!controls.canBoard();
        node(main,"p",tr(s.mission));
        node(main,"p",label("Au sol · Choix des armes à l’armurerie du Titan.","Ground · Choose weapons in the Titan armoury."));
        if(s.space)node(main,"p",label("En vol · Choisir la sortie avant le décollage.","Flight · Choose a sortie before takeoff."));
      }else{
        const tabs=row();
        for(const [key,name] of [["buildings","Bâtiments"],["fleet","Flotte"],["ships","Soutien"],["defences","Défenses"]] as const)
        {
          const entry=button(tabs,name,()=>{tab=key;detail="";draw();main.scrollTop=0});
          entry.classList.toggle("active",tab===key);
          entry.dataset.tip=key;
        }
        node(main,"span",tr(s.stock));
        node(main,"small",tr(s.production));
        if(s.queue)node(main,"b",tr(s.queue.label));
        if(s.repair){
          button(main,s.repair.hull,actions.onRepairIntegrity).disabled=!s.repair.hullReady;
          button(main,s.repair.all,actions.onRepairAll).disabled=!s.repair.allReady;
        }
        if(tab==="defences")node(main,"p",tr(s.defences));
        for(const c of s.cards[tab]){
          const line=button(main,"",()=>{detail=detail===c.id?"":c.id;draw()});
          line.className="oc-item";
          line.dataset.tip=c.id;
          const img=node(line,"img");img.alt="";img.src=c.image||iconSource(c.icon??"building",c.color??"#86ebda");
          const info=node(line,"div");
          node(info,"b",tr(c.name)+" · "+tr(c.detail));
          node(info,"small",tr(c.effect));
          node(info,"span",tr(c.cost)).className=c.state;
          node(line,"b",detail===c.id?"−":"+");
          if(detail===c.id){
            const buy=button(main,c.action,()=>{detail="";actions.onCard(tab,c.id);draw()});
            buy.disabled=c.state!=="ok";
            buy.dataset.tip="buy-"+c.id;
          }
        }
        button(main,label("Visiter la planète","Visit planet"),()=>{close();controls.visit()});
        if(s.era){
          node(main,"p",tr(s.era.text));
          button(main,s.era.button,actions.onResearch).disabled=!s.era.ready;
        }else{
          const cargo=row();
          button(cargo,s.transferResource,actions.onCycleResource);
          button(cargo,"Faire venir",()=>actions.onTransfer("in"));
          button(cargo,"Envoyer",()=>actions.onTransfer("out"));
          if(s.canRename){
            const rename=row(),input=node(rename,"input");input.placeholder=tr("Nouveau nom");input.value=draft??"";
            button(rename,"Renommer",()=>actions.onRename(input.value));
          }
        }
      }
    }
    main.scrollTop=scroll;
  }
  let refreshed=0;
  const hud={
    box:false,large:false,
    hide(){if(!root.hidden)wheel.close();root.hidden=true;hud.box=false},
    dispose(){wheel.dispose();root.remove()},
    base(s:BaseState){state=s},
    update(base:boolean,paused:boolean,text:string){
      root.hidden=false;
      wheel.update();
      if(base&&(foot.hidden||!page)){page="base";foot.hidden=false;veil.hidden=false;main.scrollTop=0;last=detail=""}
      if(!base&&!foot.hidden&&page)close();
      goal=text;
      const values=[...stats.values()].map(s=>s.value.text+" "+s.detail.text).join("|");
      if(summary!==values){
        summary=values;resources.replaceChildren();
        for(const [id,s] of [...stats].slice(0,3)){
          node(resources,"img").src=iconSource(id,"#90e6de");
          node(resources,"b",Number(s.value.text)>=10000?Math.floor(Number(s.value.text)/1000)+"k":s.value.text);
        }
        node(resources,"span","⌄");
        if(page==="stocks")draw();
      }
      if(pause.textContent!==(paused?"▶":"Ⅱ"))pause.textContent=paused?"▶":"Ⅱ";
      if(goal!==previousGoal||!goal&&!objective.hidden){previousGoal=goal;
      objective.hidden=!goal;objective.textContent=goal.split("\n")[1]??goal;
      }
      const count=fleet.selectedShips().length;
      if(previousCount!==(hud.box?-2:count)){previousCount=hud.box?-2:count;
      selection.hidden=!count&&!hud.box;
      selection.textContent=hud.box?label("Tracer · Annuler","Drag · Cancel"):tr("Flotte")+" · "+count+" ›";
      if(hud.box)selection.onclick=()=>hud.box=false;
      else selection.onclick=()=>open("fleet");
      }
      if(base&&state&&(!last||performance.now()-refreshed>120)){
        refreshed=performance.now();
        if(ground.textContent!==tr(state.mission))ground.textContent=tr(state.mission);ground.disabled=!state.missionReady;
        space.hidden=!state.space;space.disabled=!state.missionReady;if(space.textContent!==tr(state.space??""))space.textContent=tr(state.space??"");
        const key=JSON.stringify([state.title,state.stock,state.subtitle,state.production,state.defences,state.cards[tab].map(c=>[c.state,c.detail,c.action]),state.repair,state.era,state.transferResource,state.queue?.label,state.mission]);
        if(last!==key&&!main.matches(":active")&&!(document.activeElement instanceof HTMLInputElement)){
          last=key;draw();
        }
      }
      if(previous!==page){previous=page;root.dataset.page=page;hud.large=false;radar.textContent="+";radar.style.right="116px";wheel.close()}
    }
  };
  return hud;
}

export function mobileProfile(start:(profile:Profile)=>void){
  const root=node(document.body,"section","","oc-mobile");
  root.onkeydown=e=>e.stopPropagation();
  const veil=node(root,"div","","oc-veil");
  const panel=node(veil,"article");
  const heading=node(panel,"header");
  const main=node(panel,"main");
  const footer=node(panel,"footer");
  let ruler:RulerId="builder",difficulty:DifficultyId="normal",emblem=EMBLEMS[0],systemCount=5,step=0;
  const input=document.createElement("input");
  input.maxLength=28;
  input.value=RULERS[ruler].defaultName;
  function draw(){
    heading.textContent=(step+1)+" / 3  ·  "+tr(["Qui gouvernera ?","Systèmes","Votre nom"][step]);
    main.replaceChildren();
    footer.replaceChildren();
    if(!step){
      for(const id of ["builder","warrior","scholar"] as const){
        button(main,tr(RULERS[id].title)+" · "+tr(RULERS[id].bonus),()=>{
          if(input.value===RULERS[ruler].defaultName)input.value=RULERS[id].defaultName;
          ruler=id;draw();
        }).classList.toggle("active",id===ruler);
      }
      node(main,"strong",tr("Votre nom"));
      main.append(input);
      node(main,"strong",tr("Votre emblème"));
      const icons=node(main,"div","","oc-row");
      for(const icon of EMBLEMS)button(icons,"",()=>{emblem=icon;draw()},icon).classList.toggle("active",icon===emblem);
    }else if(step===1){
      const sizes=node(main,"div","","oc-row");
      for(const size of [5,10,25,50])button(sizes,String(size),()=>{systemCount=size;draw()}).classList.toggle("active",size===systemCount);
      node(main,"strong",tr("Difficulté"));
      for(const id of Object.keys(DIFFICULTIES) as DifficultyId[]){
        const d=DIFFICULTIES[id];
        button(main,tr(d.label)+" · "+tr(d.hint),()=>{difficulty=id;draw()}).classList.toggle("active",difficulty===id);
      }
    }else{
      node(main,"img").src=iconSource(emblem,"#ffcc74");
      node(main,"strong",input.value||RULERS[ruler].defaultName);
      node(main,"p",tr(RULERS[ruler].title)+" · "+tr(RULERS[ruler].bonus));
      node(main,"p",tr("Systèmes")+" · "+systemCount+"  /  "+tr(DIFFICULTIES[difficulty].label));
    }
    if(step)button(footer,"Retour",()=>{step--;draw()});
    button(footer,step===2?"Commencer":label("Suivant","Next"),()=>{
      if(step<2){step++;draw();return}
      root.remove();
      start(readProfile({name:input.value,ruler,difficulty,systemCount,emblem}));
    });
  }
  draw();
  return root;
}
