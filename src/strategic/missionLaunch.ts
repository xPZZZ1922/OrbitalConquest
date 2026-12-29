import type { MissionContext } from "../mission/missions";
import { declareWar, lootFactor, type Diplomacy } from "./diplomacy.ts";

export function createMissionLaunch(
  diplomacy: Diplomacy,
  launch: (context: MissionContext) => Promise<boolean>,
  onStarted: (context: MissionContext) => void,
  onFailure: () => void,
) {
  let pending: { context: MissionContext; baseIndex?: number } | null = null;
  return {
    get defending() {
      return pending?.context.kind === "incursion";
    },
    async start(context: MissionContext, baseIndex?: number) {
      if (pending) return;
      // Preview the war bonus without breaking a truce until scene creation succeeds.
      const projected = { ...diplomacy };
      if (context.kind === "assault" && projected.stance === "truce") declareWar(projected);
      context.lootFactor = (context.kind === "assault" ? lootFactor(projected) : 1) * (context.lootFactor ?? 1);
      pending = { context, baseIndex };
      if (await launch(context)) {
        onStarted(context);
      } else {
        pending = null;
        onFailure();
      }
    },
    finish() {
      const mission = pending;
      pending = null;
      return mission;
    },
  };
}
