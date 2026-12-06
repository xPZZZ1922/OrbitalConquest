# Orbital Conquest

---

## 1. Vision Générale du Projet

* **Genre :** Conquête spatiale, Grand Strategy / RTS et Action-Aventure / TPS
* **Style Visuel :** Sci-Fi stylisé/PBR, temps réel dans le navigateur (pas de ray tracing matériel requis)
* **Cible :** Joueurs passionnés de jeux de gestion/stratégie spatiale (type *OGame*, *Stellaris*, *Age of Empires*) recherchant une immersion directe à échelle humaine à la 3ème personne.
* **Plateforme Cible :** WebApp (navigateur, WebGL2/WebGPU — aucun moteur natif, aucune installation)
* **Modes de Jeu :**
  * Solo (Singleplayer vs IA avec des niveaux différents de difficultés)

---

## 1bis. Stack Technique

* **Moteur :** [Babylon.js](https://www.babylonjs.com/) (TypeScript) — choisi plutôt qu'Unreal Engine 5 car il tourne nativement dans le navigateur (WebGL2, bascule WebGPU) sans serveur de streaming. Fournit scène/caméras/inputs, un toolkit GUI intégré (HUD, minimap via `RenderTargetTexture` — équivalent du `SceneCaptureComponent2D` d'UE5), et la physique Havok (WASM, gratuite) pour le contrôleur de personnage TPS et les collisions de bâtiments.
* **Build :** Vite + TypeScript, 100% client-side.
* **Réseau :** aucun — mode Solo vs IA uniquement, pas de serveur autoritaire, pas de synchronisation réseau.
* **IA ennemie :** state machine / behavior-tree léger en TypeScript (pas de Behavior Tree asset Unreal), s'exécutant dans le thread principal ou un Web Worker si besoin de perf.

---

## 2. Piliers de Gameplay & Architecture Duale

Le jeu repose sur l'alternance fluide entre deux boucles de gameplay complémentaires, étanches d'un point de vue chargement mais interconnectées par l'économie et la progression.

```
+-----------------------------------------------------------------------+
|                    PHASE STRATÉGIQUE (RTS / OGame)                    |
|  - Vue du dessus / Carte Galactique                                   |
|  - Gestion des ressources (Extraction, Énergie, Population)           |
|  - Construction d'infrastructures planétaires et spatiales            |
|  - Déplacement de flottes et détection d'anomalies / cibles           |
|  - Recherche technologique et diplomatie inter-factions pour débloquer|
|    de meilleurs outils, véhicules et vaisseaux spatiaux               |
+-----------------------------------------------------------------------+
                                  │
                                  │ Déclenchement de Mission
                                  ▼ (transition de scène via un GameState global)
+-----------------------------------------------------------------------+
|                   PHASE D'ACTION & EXPLORATION (TPS)                  |
|  - Vue à la 3ème personne (Caméra Épaule)                             |
|  - Exploration de la surface planétaire, ruines aliens, bases ennemies|
|  - Combat au sol, piratage, résolution d'objectifs coopératifs        |
|  - Récupération de plans technologiques et ressources rares           |
|  - Vaisseau du joueur : point d'extraction, accessible une fois       |
|    les ressources de la mission récoltées                             |
+-----------------------------------------------------------------------+
                                  │
                                  │ Décollage : le joueur rejoint son vaisseau et
                                  │ traverse l'atmosphère (Échec = évacuation d'urgence)
                                  ▼ (Chargement diégétique dans les nuages → Retour à la Carte Galactique)
+-----------------------------------------------------------------------+
|           PROGRESSION : Injection des récompenses dans l'Empire       |
+-----------------------------------------------------------------------+
```
