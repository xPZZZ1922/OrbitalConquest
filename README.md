# Orbital Conquest

Jeu de science-fiction dans le navigateur : une carte galactique vue de dessus (économie, ères,
colonies, flottes) et des missions à pied à la troisième personne. En solo contre l'ordinateur,
sans serveur : la sauvegarde reste dans votre navigateur.

[Guide des commandes tactiles, des expéditions et du Titan](docs/guide-titan.md)

## Conseil galactique

Ouvrez le **Conseil** avec **B** ou son bouton sur la carte. La simulation continue pendant la consultation.

- **Galaxie** permet de rejoindre les étoiles découvertes pour 35 unités d’énergie dès l’âge spatial. Choisissez 5, 10, 25 ou 50 systèmes au début d’une nouvelle campagne. Les anciennes parties gardent leur carte. Sélectionnez un éclaireur puis activez l’exploration automatique. Les trous noirs attirent les vaisseaux, les failles temporelles accélèrent le trajet, les champs IEM le ralentissent et les portails transportent les unités.
- **Commerce** permet de choisir deux ports, le fret aller et retour et la capacité du marchand. Sélectionnez des chasseurs puis cliquez sur **Affecter** pour escorter le convoi. Deux combattants à moins de 7 unités peuvent détruire un repaire pirate. Les pénuries, la guerre et les pirates font monter les cours du marché.
- **Mondes** affiche le bonheur et propose festivals, migrations et secours après une catastrophe. Depuis cet onglet, visitez une colonie ou un vaisseau et explorez une épave. Après la première récupération locale, approchez un combattant à moins de 10 unités de débris de bataille. Dans une épave, rejoignez les balises et interagissez avec **E**.
- **Au sol**, ouvrez la construction avec **B**. Les touches **7, 8, 9, 0** placent respectivement une tourelle, un mur, un extracteur et un générateur. Les tourelles et extracteurs ont besoin d’un générateur à moins de 12 unités. Les installations durent le temps de la sortie.
- **Flottes** permet de construire le Titan pour 800 crédits et 400 alliages à partir de l’ère coloniale. Son hangar déploie des chasseurs avec les ressources de la capitale.
- **Recherche, Société et Marché** permettent de répartir les crédits entre technologies, recrutement et achats. Des impôts élevés risquent de déclencher une révolte. Les gouverneurs de l’onglet **Colonies** utilisent le stock local.
- **Diplomatie** donne accès aux civilisations rencontrées. Les alliances donnent accès aux secours mutuels, aux renseignements et aux frappes conjointes. Trois combattants à moins de 8 unités imposent un blocus. En guerre, approchez les combattants à moins de six unités d’un monde ennemi, bombardez ses défenses puis faites débarquer un transport de troupes.
- **Armée** permet de promouvoir un vaisseau amiral et de lancer un combat tactique sur alerte. Les pertes sont conservées après un retrait. **Identité** regroupe les noms, couleurs, emblèmes et cinématiques.
- **Survie** ajoute définitivement des vagues à la partie en cours. Le classement des cinq meilleurs scores est local au navigateur.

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

**Exploration.** Un éclaireur est disponible au départ. Sélectionnez-le puis cliquez dans l'espace vide pour tracer sa route (Maj-clic pour ajouter des étapes). Au-delà de la région de départ, les astres apparaissent quand un vaisseau passe à portée (4 unités, 7 pour un éclaireur, 11 pour un vaisseau radar). Sur la carte principale, le noir recouvre les secteurs inconnus et le ciel bleu étoilé indique les zones explorées. Sur le radar, les secteurs inconnus sont sombres, les zones explorées turquoise et les vaisseaux blancs. Les découvertes et les zones parcourues restent acquises après sauvegarde. Changer le zoom ou le cadrage ne découvre aucun territoire.

Sur ordinateur, survolez la base ou une colonie pour afficher les raccourcis en arc (centrer, gérer, technologies). Le radar circulaire en bas à droite permet de recentrer la carte par clic.

Les chasseurs et les frégates se sélectionnent avec **C**, les radars avec **R** et les vaisseaux de soutien (tous sauf les combattants) avec **V**. La **barre de flotte**, sur le bord gauche, liste chaque type de vaisseau avec son nombre : un clic sélectionne tous les vaisseaux de ce type. Un clic sur une planète leur donne l'ordre d'y aller ; Maj-clic ajoute un point de passage. Les règles de ces vaisseaux sont dans `src/strategic/fleetRules.ts`.

## Commandement de la carte

- **Maj + glisser** trace un rectangle de sélection. Ajoutez **Ctrl** pour conserver la sélection précédente. **Ctrl + chiffre** mémorise un groupe, le chiffre seul le rappelle.
- La fiche de flotte affiche les types de coques, la vitesse, les armes, les ordres et les points de vie des combattants. Choisissez une formation avant de donner un ordre. Les transports rejoignent la destination exacte pour pouvoir coloniser. Les combattants convergent pour attaquer une base.
- Les postures permettent de défendre, d'intercepter les raids à proximité, de rester passif, de tenir la position ou de patrouiller. Pour créer un circuit, choisissez **Patrouille**, cliquez sur la première destination puis ajoutez des points avec **Maj + clic**.
- **Auto-explorer** envoie les éclaireurs et les radars vers des secteurs inconnus. Un ordre manuel reprend la main. Les cercles matérialisent les capteurs, les pointillés montrent le trajet et le premier vaisseau indique le temps estimé aux étapes.
- Le radar affiche le cadre de la caméra. Faites glisser le bouton gauche pour le déplacer ou utilisez le clic droit pour envoyer les vaisseaux sélectionnés. **M** pose ou retire au centre de la vue un repère orange, dans la limite de 12.
- Les secteurs cartographiés hors de portée s'assombrissent. Les raids disparaissent quand aucun capteur ne les voit. À moins de deux unités, un vaisseau analyse les anomalies. Ruines, épaves et trous noirs fournissent des ressources, les technologies anciennes donnent de l'expérience et réduisent la durée des recherches de 5 % par découverte, jusqu'à 25 %.
- Dans **Réglages**, la voix du commandant utilise la synthèse vocale disponible dans le navigateur. Elle est désactivée par défaut.

## Empire et commerce

Ouvrez **Empire** avec **E**. Le premier bouton change de colonie, le deuxième alterne entre stations et mégastructures. Les constructions sont financées sur place et avancent au rythme du jeu.

À l'ère spatiale, une station commerciale expédie automatiquement les surplus de sa colonie vers la capitale. Les autres stations extraient des minerais, renforcent la défense ou étendent la surveillance. Une station locale débloque les projets en trois phases selon l'ère. La sphère de Dyson fournit de l'énergie. Le chantier orbital produit des alliages et accélère la construction des vaisseaux. Deux portails terminés permettent aux vaisseaux proches d'une entrée de sauter vers une destination proche de la sortie.

Le Consortium d’Hélice, le Synode de Véga et le Dominion de Khar colonisent les mondes selon leurs priorités. Découvrez leurs territoires pour négocier des pactes depuis une capitale équipée d'une station commerciale. Les convois transportent des outils, de l'énergie ou des minerais. L'empire hostile reste responsable des raids militaires.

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
