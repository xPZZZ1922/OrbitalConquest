# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Orbital Conquest is a browser-based (WebApp) sci-fi game combining a top-down RTS/grand-strategy galactic map phase (à la OGame/Stellaris) with a third-person on-foot action/exploration phase (TPS), Solo vs AI only (no multiplayer, no backend). Full design spec: `context.md`.

The game is playable: a galactic map (economy, eras, colonies, fleets, enemy raids, objectives) and on-foot missions (expeditions, incursions, base assaults). The in-game interface is in French; code and comments are in English.

## Stack

- **Engine:** Babylon.js (`@babylonjs/core`, `@babylonjs/gui`, `@babylonjs/havok`), TypeScript, 100% client-side — no server, no network sync.
- **Build:** Vite.

## Commands

```bash
npm install          # install dependencies
npm run dev           # start Vite dev server (http://localhost:5173)
npm run build          # typecheck (tsc -b) + production build to dist/
npm run preview         # serve the production build locally
npm run typecheck        # tsc -b --noEmit only
npm test                 # node --test on tests/ (Node 22.18+, no extra dependency)
npm run balance          # pacing report from the real game values (scripts/balance.ts)
```

Tests cover the pure modules only (see Architecture); keep those free of Babylon imports.

## Architecture

- `src/main.ts` — render loop. The strategic scene is created once and lives as long as the page; a mission scene is created on top of it and disposed afterwards. While a mission is on screen the map is suspended (no input) but `update()` and its timers keep running, so nothing in progress is lost.
- `src/strategic/StrategicScene.ts` — map, develop panel, save/load wiring; `fleet.ts` holds the player ships and `enemy.ts` the AI empire, both receiving what they need from the scene. The main windows each have a `*View.ts` module that only draws a snapshot the scene hands it; `ui.ts` holds the remaining dialogs, `config.ts` the constants, `core/hudTheme.ts` the shared colours, icons and layout helpers.
- Pure modules (`rules.ts`, `fleetRules.ts`, `save.ts`, `incursions.ts`, `objectives.ts`, `profile.ts`, `diplomacy.ts`, `achievements.ts`, `campaign.ts`, `repairs.ts`, `planetFrame.ts`, `mission/spaceRules.ts`, `core/translate.ts`, `mission/missions.ts`) hold the testable game rules.
- `src/mission/SpaceMissionScene.ts` — asteroid-field dogfight (mission kinds "space" and "incursion"; the escort, mothership and mining sorties are in `spaceGoals.ts`); `realistic.ts` gives the ground missions their photographic scenery, `loading.ts` holds the mission progress bar (load models through `loadModel`), `astronaut.ts` dresses the figures of every ground mission (not on touch screens; assets in `public/assets/realistic`).
- Ships: the map sprites are SVG built in `strategic/shipArt.ts`; the mission hulls are lofted in `mission/shipHulls.ts` (every hull spans z = −2.1…2.1 with its nozzles at z = −1.6, and tests enforce it); `mission/spaceEffects.ts` dresses them. Foe kinds and their wave lineup live in `mission/missions.ts` (`spaceWaves`), their behaviour table (`FOES`) in `SpaceMissionScene.ts`. Map support ships (repair, drill, saboteur, scout, troop, interceptor, jammer, diplomat, minelayer, builder) share `SupportShip` in `fleet.ts`, with their rules in `fleetRules.ts`; the carrier is a `CombatShip` with a `carrier` flag, and the shipyard lists the ships over two tabs (`FLEET_KINDS` in `config.ts` is the first). The player's selectable hulls (balanced, heavy, scout) are in `mission/playerHulls.ts`.
- Dev-only URL hooks (stripped from production): `?mission=space&foes=…`, `?ships=…`, and the pages `qa-hangar.html` / `qa-fleet.html` for looking at hulls and HUD text. Keep the CSS of those pages scoped: Babylon GUI measures fonts with a `<span>`, so a global `span {}` rule pushes all text out of its box.
- `src/mission/MissionScene.ts` — third-person phase, loaded lazily; `characters.ts` builds the articulated low-poly figures.
- The map can be paused (P, or automatically while the tab is hidden): any new map timer must check `isPaused()`.
- Phones: `core/fitToScreen.ts` shrinks wide windows, and missions add `mission/touchControls.ts`.
- The game is written in French; English is applied at display time by `core/language.ts`. A new or reworded GUI text needs its entry in `core/english.ts` (`{}` stands for a value).
- Saves live in `localStorage` (version 1). New fields must be optional with a fallback so older saves keep loading. The production queue is stored as data (`ProductionOrder`), never as callbacks.

Import Babylon from deep paths (`@babylonjs/core/Meshes/meshBuilder`), not the package root, which would pull the whole engine into the bundle. Some features also need a side-effect import; a missing one only fails at runtime, so play the screen you changed.

## Tooling conventions for this repo

- **graphify** — before answering any question about this codebase's architecture, file relationships, or content, check whether `graphify-out/graph.json` exists. If it does, treat the question as a graphify query first: run `graphify query "<question>"` rather than manually grepping/reading through files. Run `/graphify` to (re)build the knowledge graph, and `/graphify <path> --update` to refresh it incrementally as files change.
- **rtk** (Rust Token Killer) — a token-optimized CLI proxy installed on this machine (`rtk`) that filters verbose shell output (git, build logs, etc.) down to the signal that matters, cutting token usage substantially. Routine shell commands in this repo should go through `rtk` rather than raw invocations where a filtered equivalent exists (e.g. `rtk git status` instead of `git status`). Use `rtk gain` to check savings and `rtk discover` to find additional commands worth proxying.
