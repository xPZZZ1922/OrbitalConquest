import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { isEnglish } from "../core/language";
import { FlightDeck } from "./flightDeck";
import { buildHull } from "./shipHulls";

interface Contact { node: TransformNode; health: number }

export function escortWing<T extends Contact>(player: TransformNode, tint: Color3, touch: boolean,
  fire: (origin: Vector3, target: T) => void) {
  const deck = new FlightDeck();
  const scene = player.getScene();
  const carrier = new TransformNode("alliedCarrier",scene);
  buildHull(carrier, "carrier", tint, touch);
  carrier.scaling.setAll(1.6);
  carrier.position.set(12,2,22);
  const wing = [-1,1].map(side => {
    const node = new TransformNode("wingman",scene);
    buildHull(node,"interceptor",tint,true);
    node.scaling.setAll(.42);
    node.setEnabled(false);
    return {node,side,cooldown:side<0 ? 0 : .5};
  });
  const button = document.createElement("button");
  button.style.cssText = "position:fixed;z-index:5;right:calc(8px + env(safe-area-inset-right));top:calc(8px + env(safe-area-inset-top));width:57px;min-height:49px;white-space:pre-line;font:12px system-ui;background:#092333e8;color:#9fffe2;border:1px solid #71cdba;border-radius:12px;touch-action:manipulation;";
  if (!touch) {
    button.style.width = "132px";
    button.style.top = "auto";
    button.style.bottom = "24px";
  }
  document.body.append(button);
  button.onclick = () => deck.toggle();
  const english = isEnglish();
  const label = (fr: string, en: string) => english ? en : fr;
  button.title = label("Escadron du porte-chasseurs","Carrier squadron");
  function update(dt: number, yaw: number, pitch: number, enemies: T[]) {
    deck.step(dt);
    const orientation = Matrix.RotationYawPitchRoll(yaw,pitch,0);
    const station = (x: number,y:number,z:number) =>
      player.position.add(Vector3.TransformNormal(new Vector3(x,y,z),orientation));
    const port = station(12,2,22);
    const delta = port.subtract(carrier.position);
    const distance = delta.length();
    if (distance > .01) {
      carrier.position.addInPlace(delta.scale(Math.min(1,dt*3,dt*44/distance)));
      carrier.lookAt(port.add(Vector3.TransformNormal(new Vector3(0,0,15),orientation)));
    }
    carrier.computeWorldMatrix(true);
    const order = deck.phase === "docked" ? label("Déployer","Launch") :
      deck.phase === "recall" ? label("Retour","Docking") : label("Rappel","Recall");
    const text = (touch ? "" : "[F] ") + order + "\n✦ " + Math.ceil(deck.fuel) + " s";
    if (button.textContent !== text) button.textContent = text;
    button.disabled = deck.phase === "recall" || (deck.phase === "docked" && deck.fuel < 6);
    for (const fighter of wing) {
      const {node,side} = fighter;
      node.setEnabled(deck.distance>0);
      if (!deck.distance) continue;
      const berth = Vector3.TransformCoordinates(new Vector3(side*.34,.85,.2),carrier.getWorldMatrix());
      const t = deck.distance;
      const pos = Vector3.Lerp(berth,station(side*4.5,.6,4),t*t*(3-2*t));
      pos.y += Math.sin(t*Math.PI)*5;
      if (deck.phase !== "escort") {
        if (node.position.lengthSquared() > 0) node.lookAt(pos);
        node.position.copyFrom(pos);
        continue;
      }
      node.position.copyFrom(pos);
      let closest: T | undefined, reach = 60*60;
      for (const enemy of enemies) {
        if (enemy.health <= 0) continue;
        const d = Vector3.DistanceSquared(pos,enemy.node.position);
        if (d < reach) { closest=enemy; reach=d; }
      }
      fighter.cooldown -= dt;
      node.lookAt(closest?.node.position ?? station(side*4.5,.6,20));
      if (closest && fighter.cooldown <= 0 && reach > .01) {
        fire(pos,closest);
        fighter.cooldown = 1.1;
      }
    }
  }
  return {
    update,
    toggle: () => deck.toggle(),
    visible: (value:boolean) => button.hidden = !value,
    dispose: () => button.remove()
  };
}
