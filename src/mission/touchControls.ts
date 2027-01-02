import { tr } from "../core/language";
import { touchLayout } from "./touchLayout";
/** On-screen stick and buttons for touch screens, as plain HTML over the canvas. */

interface TouchActions {
  look: (dx: number, dy: number) => void;
  fire: () => void;
  dash: () => void;
  /** Left out when there is only one weapon. */
  switchWeapon?: () => void;
  navigation?: boolean;
  flight?: boolean;
  preview?: boolean;
  pause?: () => void;
}

const STICK_RADIUS = 56;

function element(parent: HTMLElement, style: string, text = ""): HTMLDivElement {
  const div = document.createElement("div");
  div.style.cssText = style;
  div.textContent = tr(text);
  parent.appendChild(div);
  return div;
}

const ROUND =
  "position:absolute;border-radius:50%;border:1px solid #5aa8d8;background:rgba(16,26,46,0.7);color:#e8eef7;" +
  "display:flex;align-items:center;justify-content:center;font:13px sans-serif;pointer-events:auto;touch-action:none;user-select:none;";

export function createTouchControls(canvas: HTMLCanvasElement, actions: TouchActions) {
  const root = element(document.body, "position:fixed;inset:0;pointer-events:none;z-index:5;");

  root.classList.add(actions.navigation?"oc-stick":"oc-touch-controls");
  const left=localStorage.getItem("oc.left")==="true";
  const sensitivity=Number(localStorage.getItem("oc.aim")??100)/100;
  const size=Number(localStorage.getItem("oc.size")??100)/100;
  root.style.opacity=String(Number(localStorage.getItem("oc.opacity")??100)/100);
  const side=left?"right":"left", other=left?"left":"right";
  const scale=()=>Math.min(size,Math.max(1,innerWidth/340));
  const edge=(edge:string,px:number)=>edge+":calc(env(safe-area-inset-"+edge+") + "+px+"px);";
  const padStyle=()=>edge(side,14)+edge("bottom",22);

  /** x to the right, y forward, each within -1..1. */
  const stick = { x: 0, y: 0 };

  const base = element(root, `${ROUND}${padStyle()}width:${STICK_RADIUS * 2}px;height:${STICK_RADIUS * 2}px;`);
  const knob = element(base, `${ROUND}width:48px;height:48px;pointer-events:none;background:#24406a;`);
  const moveKnob = (e: PointerEvent) => {
    const box = base.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width/2);
    const dy = e.clientY - (box.top + box.height/2);
    const reach = Math.max(box.width/2, Math.hypot(dx, dy));
    stick.x = dx / reach;
    stick.y = -dy / reach;
    knob.style.transform = `translate(${stick.x * 40}px, ${-stick.y * 40}px)`;
  };
  const release = () => {
    stick.x = stick.y = 0;
    knob.style.transform = "";
  };
  base.addEventListener("pointerdown", (e) => {
    base.setPointerCapture(e.pointerId);
    moveKnob(e);
  });
  base.addEventListener("pointermove", (e) => {
    if (base.hasPointerCapture(e.pointerId)) moveKnob(e);
  });
  base.addEventListener("pointerup", release);
  base.addEventListener("pointercancel", release);


  base.addEventListener("lostpointercapture",release);
  let trigger:number|undefined;
  let lastShot=0;
  const stop=()=>{trigger=undefined;release();fingers.clear()};
  const cluster=element(root,"position:absolute;width:177px;height:183px;"+edge(other,4)+edge("bottom",6));
  cluster.style.transformOrigin=other+" bottom";
  base.style.transformOrigin=side+" bottom";
  const button=(name:string,x:number,y:number,d:number)=>{
    const el=element(cluster,ROUND+other+":"+x+"px;bottom:"+y+"px;width:"+d+"px;height:"+d+"px;",name);
    el.style.textAlign="center";
    return el;
  };
  const fire=button("Tir",14,30,80);
  fire.style.background="#116658d9";
  const dodge=button(actions.flight?"Tonneau":"Esquive",102,18,66);
  const caption=dodge.textContent;
  dodge.onpointerdown=actions.dash;
  const weapon=actions.switchWeapon ? button("Arme",22,122,56) : undefined;
  if(weapon)weapon.onpointerdown=()=>{trigger=undefined;actions.switchWeapon?.()};
  const pause=actions.pause ? element(root,ROUND+edge("left",8)+edge("top",8)+"width:48px;height:48px;","Ⅱ") : undefined;
  if(pause)pause.onpointerdown=()=>{stop();actions.pause?.()};
  cluster.hidden=!!actions.navigation;
  if(actions.navigation)cluster.remove();
  const layout=touchLayout(actions.navigation?{stick:base}:{stick:base,fire,dash:dodge,weapon,pause});
  const resize=()=>{
    base.style.transform=cluster.style.transform="scale("+scale()+")";
    layout.apply();
    stop();
  };
  // Dragging anywhere else on the view turns the camera.
  const fingers = new Map<number, { x: number; y: number }>();
  const down = (e: PointerEvent) => fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const move = (e: PointerEvent) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    actions.look((e.clientX - last.x)*sensitivity, (e.clientY - last.y)*sensitivity);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent) => fingers.delete(e.pointerId);
  fire.onpointerdown=e=>{
    if(trigger!==undefined)return;
    trigger=e.pointerId;
    fire.setPointerCapture(trigger);
    down(e);
    lastShot=performance.now();
    actions.fire();
  };
  fire.onpointermove=move;
  fire.onpointerup=fire.onpointercancel=fire.onlostpointercapture=e=>{
    if(trigger===e.pointerId)trigger=undefined;
    up(e);
  };
  resize();
  window.addEventListener("blur",stop);
  window.addEventListener("resize",resize);
  document.addEventListener("visibilitychange",stop);
  if(!actions.navigation&&!actions.preview){
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  }
  const pad={
    stick,
    visible(show:boolean){const wasHidden=root.hidden;root.hidden=!show;if(!show)stop();else if(wasHidden)resize()},
    tick(active:boolean,delay:number,repeat:boolean){
      if(!active){stop();return}
      dodge.textContent=delay>0?(delay/1000).toFixed(1)+" s":caption;
      if(trigger!==undefined&&repeat&&performance.now()-lastShot>=(actions.flight?0:140)){
        lastShot=performance.now();
        actions.fire();
      }
    },
    dispose() {
      window.removeEventListener("blur",stop);
      window.removeEventListener("resize",resize);
      document.removeEventListener("visibilitychange",stop);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      root.remove();
    },
  };
  if(actions.preview)layout.edit(root,pad.dispose);
  return pad;
}

export function arrangeControls(){
  const noop=()=>{};
  createTouchControls(document.querySelector<HTMLCanvasElement>("#renderCanvas")!,{
    preview:true, look:noop, fire:noop, dash:noop, switchWeapon:noop, pause:noop
  });
}

export function walkingPad(canvas:HTMLCanvasElement){
  if(!matchMedia("(pointer: coarse)").matches)return;
  return createTouchControls(canvas,{navigation:true,look(){},fire(){},dash(){}});
}
