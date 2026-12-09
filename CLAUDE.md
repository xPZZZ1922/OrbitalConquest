# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Orbital Conquest is a browser-based (WebApp) sci-fi game combining a top-down RTS/grand-strategy galactic map phase (à la OGame/Stellaris) with a third-person on-foot action/exploration phase (TPS), Solo vs AI only (no multiplayer, no backend). Full design spec: `context.md`.

This is an early scaffold — currently just a bootable Babylon.js scene (camera, light, ground, placeholder box) proving the toolchain works. None of the RTS or TPS gameplay systems exist yet.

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
```

Tests cover the pure modules only (`rules.ts`, `save.ts`, `missions.ts`); keep those free of Babylon imports.

## Architecture

The design (`context.md`) calls for two complementary, loading-isolated gameplay loops sharing economy/progression state:

- **Phase Stratégique (RTS)** — top-down galactic map: resource management (extraction, energy, population), planetary/orbital construction, fleet movement, tech research. Triggers a mission → transitions to the TPS phase.
- **Phase d'Action (TPS)** — shoulder-cam third-person exploration/combat on a planetary surface; objective completion returns rewards to the strategic phase's economy.

Neither phase's systems are implemented yet — `src/main.ts` is currently just an engine bootstrap. When building these out, the natural seam is a scene/state manager that owns which of the two phases is active and carries resource/progression state across the transition (no `ServerTravel`/GameInstance equivalent needed since this is a single-process client — a plain global game-state object is enough).

## Tooling conventions for this repo

- **graphify** — before answering any question about this codebase's architecture, file relationships, or content, check whether `graphify-out/graph.json` exists. If it does, treat the question as a graphify query first: run `graphify query "<question>"` rather than manually grepping/reading through files. Run `/graphify` to (re)build the knowledge graph, and `/graphify <path> --update` to refresh it incrementally as files change.
- **rtk** (Rust Token Killer) — a token-optimized CLI proxy installed on this machine (`rtk`) that filters verbose shell output (git, build logs, etc.) down to the signal that matters, cutting token usage substantially. Routine shell commands in this repo should go through `rtk` rather than raw invocations where a filtered equivalent exists (e.g. `rtk git status` instead of `git status`). Use `rtk gain` to check savings and `rtk discover` to find additional commands worth proxying.
