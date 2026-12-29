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

## Flotte

Le chantier d'une planète construit seize vaisseaux, répartis en deux onglets : **Flotte** (transport, combat) et **Soutien**. Chacun coûte un citoyen d'équipage et se débloque avec une ère.

| Vaisseau | Rôle |
| --- | --- |
| Transporteur | Colonise une planète |
| Cargo | Transporte les ressources entre les planètes |
| Chasseur | Défend les planètes et attaque les bases |
| Éclaireur radar | Prévient dès le départ d'un raid |
| **Frégate** | Chasseur lourd : 75 points de coque au lieu de 30, vaut trois chasseurs en défense comme en attaque, plus lente |
| **Réparateur** | Soigne de 6 points, à chaque cycle de production, le chasseur le plus blessé dans un rayon de 2,5 |
| **Foreuse** | Posée près d'un gisement découvert, elle rapporte 5 unités de sa ressource à la capitale à chaque cycle |
| **Saboteur** | Atteint une base ennemie : elle perd 10 de puissance, son prochain raid est retardé de 60 secondes, et le saboteur est perdu. Rompt la trêve |
| **Éclaireur** | Très rapide : dévoile la carte autour de lui (rayon 7) et garde en surveillance toute base ennemie à moins de 6, sans augmenter son alerte |
| **Porte-chasseurs** | Vaut cinq chasseurs, 110 points de coque, très lent. Soigne de 3 points par cycle tous les autres vaisseaux de combat à moins de 3 |
| **Intercepteur** | Rapide. Posé à moins de 4 d'une planète visée, il retire 25 % des dégâts d'un raid (50 % au plus avec plusieurs) |
| **Brouilleur** | Posé à moins de 5 d'une planète, il donne 35 % de chances par appareil (60 % au plus) que le raid perde sa cible |
| **Diplomate** | Atteint une base ennemie : prolonge de 2 minutes une trêve en cours, sinon allège le prochain tribut. N'est perdu que si les pourparlers aboutissent |
| **Poseur de mines** | Trois charges : chaque raid sur une planète à moins de 3 est amorti de 40 % et consomme une mine |
| **Chantier mobile** | Posé à moins de 3 d'une planète, il réduit de 40 % la durée de ses constructions de bâtiments (60 % au plus avec plusieurs) |
| **Troupes d'assaut** | Posées à moins de 3 de la base visée au lancement d'un assaut au sol : 30 % de dégâts en moins en mission et 25 % de butin en plus |

Les chasseurs et les frégates se sélectionnent avec **C**, les radars avec **R** et les vaisseaux de soutien (tous sauf les combattants) avec **V**. La **barre de flotte**, en bas à gauche au-dessus de la mini-carte, liste chaque type de vaisseau avec son nombre : un clic sélectionne tous les vaisseaux de ce type. Un clic sur une planète leur donne l'ordre d'y aller ; Maj-clic ajoute un point de passage. Les règles de ces vaisseaux sont dans `src/strategic/fleetRules.ts`.

## Combats spatiaux

Une sortie spatiale (chasse, escorte, assaut du vaisseau-mère, extraction) se joue en vagues. La première n'envoie que des chasseurs. Les suivantes ajoutent d'autres ennemis, reconnaissables à leur silhouette et à la forme de leur repère de cible.

| Ennemi | Comportement |
| --- | --- |
| Chasseur, bombardier, intercepteur | Les trois ennemis de base, du plus lent et résistant au plus rapide |
| **Faucheur** | Tireur d'élite : reste à 52-72 m. Son repère clignote en blanc, avec un signal sonore, une seconde avant un tir rapide |
| **Drone** | Arrive par groupes de cinq (une vague sur deux) et fonce sur vous pour exploser au contact |
| **Corvette** | Grosse coque lente qui tire en rafales de trois |
| **Brouilleur** | Un anneau violet de 26 m ralentit votre visée et coupe l'aide au tir ; la barre d'état indique « Brouillage actif » |
| **Poseur de mines** | Dépose des mines qui s'arment après 1,2 s et disparaissent au bout de 32 s ; un tir les détruit |
| **Porte-drones** | Gros vaisseau lent qui garde ses distances et lance un drone toutes les 5,5 s (trois au plus) |
| **Sangsue** | Petite et rapide : elle s'accroche à votre coque, la ronge et vous ralentit. Esquivez (Espace) pour la décrocher, ou tirez dessus |
| **Vaisseau-miroir** | Son bouclier réfléchissant absorbe les tirs reçus de face : frappez-le par le flanc ou par l'arrière |
| **Dreadnought** | En tête de la dernière vague des sorties longues. Ses deux tourelles encaissent d'abord les tirs : tant qu'elles tiennent, la coque ne subit que 25 % des dégâts |

Avant chaque sortie, vous choisissez votre **coque** : équilibrée, lourde (+40 % de coque, plus lente) ou éclaireuse (rapide mais fragile). Le choix est mémorisé.

## Commandes

Appuyez sur **F3** pour afficher ou masquer le diagnostic de performances sur la carte et en mission.

| Carte | Missions |
| --- | --- |
| Glisser ou flèches : déplacer la vue | ZQSD / WASD : se déplacer, souris : viser |
| Molette : zoomer | Clic : tirer, E : changer d'arme |
| P : pause, Échap : fermer | Espace : esquiver, Échap : pause |
| T technologies, J journal, G réglages | Sur écran tactile : manette et boutons |
| C chasseurs, R radars, V soutien | |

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

Raccourcis réservés au serveur de développement (absents de la version publiée) :

| Adresse | Effet |
| --- | --- |
| `?mission=space` | Lance une sortie spatiale (`&goal=escort`, `mothership` ou `mining`) |
| `?mission=space&foes=sniper,drone` | Envoie ces ennemis à chaque vague (`bomber`, `interceptor`, `corvette`, `jammer`, `minelayer`, `dreadnought`…) |
| `?hull=heavy` | Choisit la coque du joueur en mission (`balanced`, `heavy`, `scout`) |
| `?ships=frigate,repair,scout` | Démarre la carte avec ces vaisseaux à la capitale |
| `?ships=troop@base` | Pose des troupes d'assaut à côté de la base ennemie visée |
| `?era=4` | Démarre une nouvelle partie à l'âge spatial (sans effet si une sauvegarde existe) |
| `/qa-hangar.html` | Affiche les dix coques 3D côte à côte (`?view=side` pour une vue de trois quarts) |
| `/qa-fleet.html` | Mission de contrôle des silhouettes de la carte et du texte des bandeaux |

Conçu avec Babylon.js, TypeScript et Vite. Spécification d'origine : [context.md](context.md).
