# Orbital Conquest

Jeu de science-fiction dans le navigateur : une carte galactique vue de dessus (économie, ères,
colonies, flottes) et des missions à pied à la troisième personne. En solo contre l'ordinateur,
sans serveur : la sauvegarde reste dans votre navigateur.

| ![La carte](docs/carte.png) | ![La base](docs/base.png) |
| --- | --- |
| ![L'arbre des technologies](docs/technologies.png) | ![Un assaut au sol](docs/assaut.png) |

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) 22.18 ou plus récent.

```bash
npm install
npm run dev        # puis ouvrir http://localhost:5173
```

Pour publier une version jouable en ligne (GitHub Pages) : `npm run deploy`. La première fois,
activer Pages dans les réglages du dépôt : « Deploy from a branch », branche `gh-pages`.

Pour jouer depuis un téléphone sur le même réseau Wi-Fi : `npm run dev -- --host`, puis ouvrir sur
le téléphone l'adresse « Network » affichée.

## Principe

1. Construisez un extracteur, revendiquez des gisements, agrandissez votre base.
2. Passez les ères de l'âge de pierre à l'empire intergalactique.
3. À l'âge spatial, un chef ennemi se manifeste : repoussez ses raids, payez une trêve ou
   déclarez la guerre.
4. Détruisez ses bases, par la flotte ou par des assauts au sol.

L'interface est en français ; l'anglais se choisit dans les réglages.

## Commandes

| Carte | Missions |
| --- | --- |
| Glisser ou flèches : déplacer la vue | ZQSD / WASD : se déplacer, souris : viser |
| Molette : zoomer | Clic : tirer, E : changer d'arme |
| P : pause, Échap : fermer | Espace : esquiver, Échap : pause |
| T technologies, J journal, G réglages | Sur écran tactile : manette et boutons |
| C chasseurs, R radars | |

## Sauvegarde et installation

La partie est enregistrée dans le navigateur. **Partie → Exporter** en garde une copie dans un fichier,
à relire avec **Importer**. Une version publiée en HTTPS peut être installée sur l'écran d'accueil du
téléphone et rouvre sans réseau ce qui a déjà été chargé.

## Développement

```bash
npm test           # règles du jeu (node --test)
npm run build      # vérification des types et version de production dans dist/
npm run balance    # rythme de progression calculé à partir des valeurs du jeu
```

Conçu avec Babylon.js, TypeScript et Vite. Spécification d'origine : [context.md](context.md).
