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

## Raids et sabotage

Le panneau Diplomatie indique la priorité du dirigeant adverse. Vharok vise la capitale, Ilyra Sen préfère la colonie la plus riche et l’Oracle Nul cherche la cible qui subirait le plus de dégâts. Un raid sur quatre en moyenne choisit sa cible au hasard parmi les planètes éligibles.

Une fois le programme spatial débloqué, **Saboter** cible la base ennemie vivante la plus proche de la capitale. Le départ en mission rompt une éventuelle trêve. Restez trois secondes consécutives près de chacun des trois relais rouges. La première explosion alerte les gardes.

Une réussite retarde de 90 secondes le prochain raid de cette base. Les vaisseaux déjà en vol poursuivent leur route. Le délai est conservé dans la sauvegarde. En développement, ouvrez `?mission=sabotage` pour essayer la mission seule, sans conséquence sur la carte.

## Biomes et expéditions

La liste des planètes indique le biome avant la colonisation. La capitale conserve ses rendements habituels. Sur les colonies, les modificateurs du biome s’appliquent après la spécialisation.

En expédition, le vent, la lumière et la brume évoluent avec les cendres, la pluie, la neige ou le sable. La pause suspend la météo. Le relief entoure la zone jouable sans modifier les collisions. Le mode basse qualité réduit la géométrie du paysage et limite les particules à 100 au lieu de 400.

| Biome | +25 % | −25 % | Échantillon | Effet en expédition |
| --- | --- | --- | --- | --- |
| Volcanique | Minerais | Énergie | Obsidienne | Délai entre les tirs augmenté de 15 % |
| Océanique | Énergie | Alliages | Perle abyssale | Marche ralentie de 15 % |
| Glaciaire | Alliages | Outils | Cryocristal | Esquive 25 % plus longue |
| Désertique | Outils | Minerais | Verre solaire | Projectiles ennemis ralentis de 25 % |

Chaque expédition réussie rapporte un échantillon permanent à sa colonie, jusqu’à trois. Chacun ajoute 30 unités par minute de la ressource favorisée si sa production est active. Le panneau de la colonie indique le nombre d’échantillons et les rendements effectifs.

En développement, lancez une expédition isolée avec `?mission=expedition&biome=volcanic`. Les autres valeurs sont `oceanic`, `glacial` et `desert`.

## Espionnage

Après le déblocage du programme spatial, ouvrez **Diplomatie → Renseignements**. Cliquez sur la cible pour passer à la base suivante. Une sonde gratuite peut voler à la fois. À son arrivée, elle révèle la base et affiche sa puissance et le délai avant son prochain raid pendant 15 à 60 secondes de jeu. Chaque départ surveillé déclenche une alerte, même sans vaisseau radar.

Chaque interception augmente la vigilance de la base jusqu’au niveau 3. Elle baisse d’un niveau toutes les deux minutes de jeu. Chaque niveau retire 15 secondes aux prochaines sondes. Dans **Renseignements**, dépensez des minerais et de l’énergie pour améliorer la furtivité. Chaque niveau neutralise un niveau de vigilance et réduit de 10 % le rayon de détection des gardes en infiltration.

Dans **Base → Défenses**, construisez un satellite de défense pour renforcer la planète de 8 points de tir par niveau contre les raids. Un satellite endommagé doit être réparé pour tirer.

**Infiltrer le réseau** rompt la trêve. Évitez les zones rouges, récupérez les données jaunes puis revenez au cercle vert. Tirer ou se faire repérer déclenche la poursuite. Une réussite surveille toutes les bases existantes pendant trois minutes. La sauvegarde conserve les surveillances actives. Une sonde encore en vol doit être relancée après chargement. En développement, essayez la mission seule avec `?mission=infiltration`.

## Commandes

Appuyez sur **F3** pour afficher ou masquer le diagnostic de performances sur la carte et en mission.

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
