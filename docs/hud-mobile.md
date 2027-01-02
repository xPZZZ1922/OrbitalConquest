# Orbital Conquest sur téléphone

[Ouvrir la maquette autonome](hud-mobile.html) · [Voir les trois écrans](hud-mobile.png)

## Diagnostic

Analyse des interfaces Babylon et HTML, avec captures de Chrome en émulation tactile. Les observations portent sur l’ergonomie et les commandes. Les performances, la chauffe, les encoches et le confort prolongé restent à vérifier sur de vrais téléphones.

- La fiche de base mesure 660 × 736 px. À 390 px de large, la réduction uniforme de fitToScreen donne un facteur de 0,58. Un titre de bâtiment de 12 px passe à 6,9 px et la pastille d’action de 26 px à 15 px. La carte entière peut rester cliquable, mais le libellé est difficile à lire. En 844 × 390, la hauteur limite le facteur à 0,52.
- Le bandeau de 752 px affiche sept statistiques. Le menu inférieur de huit entrées mesure 606 px. Son texte de 11 px tombe à environ 7 px en portrait. Le Conseil ajoute quatorze rubriques.
- La minicarte est masquée sous 720 px de large et en dessous de 590 ou 530 px de haut selon la largeur. Les deux orientations de référence perdent donc ce repère.
- La carte gère déjà le pincement et le déplacement. La sélection par rectangle demande Maj et certaines actions passent par le clic droit. Les commandes de formation mesurent 78 × 30 px.
- En 844 × 390, la barre Construction occupe environ 786 × 66 px pour une seule commande. Le tir se déclenche à l’appui, tandis que la visée se fait sur une autre zone. Un joueur en déplacement doit lâcher la visée pour tirer. En vol le bouton Esquive correspond à un tonneau.
- La visite du vaisseau et les colonies utilisent des flèches et des indications clavier. Le combat tactique juxtapose six actions. Ces dispositions rendent la rotation et la manipulation à deux pouces difficiles.

## Proposition par parcours

| Parcours | Interaction proposée |
|---|---|
| Nouvelle partie, profil et sauvegardes | Trois étapes courtes pour choisir le dirigeant, le monde puis confirmer. Laisser Reprendre en première position et séparer les actions d’effacement. |
| Carte et exploration | Garder Carte, Base, Flotte, Missions, Plus. Montrer trois stocks prioritaires et ouvrir les taux, capacités, citoyens et intégrité au toucher. Un objectif repliable et un radar qui s’agrandit. Aucun déplacement de caméra ne découvre de terrain. |
| Sélection et ordres | Toucher pour sélectionner. Bouton Sélection multiple pour ajouter des unités sans clavier. Choisir Déplacer puis toucher la destination. Annuler avec Retour. Afficher une confirmation pour une attaque, un abandon ou une dépense rare. Résoudre les unités superposées par une liste locale. |
| Bases, défenses et production | Fiche basse extensible en portrait, panneau latéral en paysage. Une ligne par bâtiment avec niveau, effet et coût. Détails avant validation, file de production visible, raccourci pour réparer. Conserver la position de défilement après achat. |
| Conseil, recherche, économie et diplomatie | Réunir colonies, commerce et marché dans Empire. Recherche, société et accords dans Conseil. Armées, opérations, campagne et journal dans Opérations. Archives, identité, statistiques et réglages dans Partie. Chaque fiche de colonie propose un accès direct à ses routes et transferts. |
| Flottes et bataille tactique | Filtrer par rôle et état. Trois ordres favoris, autres ordres dans une fiche. En bataille, distinguer avancer, flancs et repli du changement de cible. Isoler Quitter pour éviter une sortie accidentelle. |
| Briefing, armurerie, stand et bilan | Objectif, récompense, équipement et une action principale fixe. Conserver le retour au briefing. Au stand, tap sur la cible et boutons d’arme. Au bilan, bouton Retour à la carte toujours visible. |
| Sol, assaut, infiltration et construction | Joystick gauche, visée au glissement, maintien du bouton de tir avec correction de visée au même pouce. Respecter la cadence de chaque arme. Tir au coup par coup pour les grenades. Remplacer la barre de construction par un bouton qui ouvre les choix et permet d’annuler le placement. |
| Vol, incursion, escorte et extraction | Direction et vitesse à gauche, viser et tirer à droite. Bouton Tonneau avec recharge. Le centre haut affiche le convoi, le minerai ou le boss selon la sortie. Les menaces hors champ sont signalées en bordure. |
| Titan, hangar, cockpit, épave et visites | Même joystick et caméra. Une action contextuelle selon la proximité, par exemple Piloter, Embarquer ou Réparer. Regrouper les vues du Titan dans un seul sélecteur. Montrer la recharge commune au lancement, y compris si elle est suspendue. |
| Alertes et accessibilité | Une alerte prioritaire à la fois. Historique dans Journal. Boutons de 48 px minimum, texte courant de 14 à 16 px, libellés secondaires courts. Inversion gaucher, taille et opacité des commandes, sensibilité de visée et marges de sécurité. |

## Ordre de réalisation

1. Traiter la navigation, la sélection des flottes, la base et la minicarte. Vérifier que construire, réparer, coloniser et ordonner un déplacement fonctionnent sans clavier.
2. Unifier les commandes tactiles du sol, du vol et du Titan. Vérifier le maintien de deux contacts, leur annulation, la perte de focus, la pause et la rotation. Éviter tout tir lors de la fermeture d’une fenêtre.
3. Adapter le Conseil, les sauvegardes, le combat tactique et les écrans secondaires. Conserver le HUD actuel pour les joueurs à la souris. Sur tablette hybride, ne pas déduire la méthode de saisie de la seule largeur.
4. Tester sur Android et iOS en 360 × 800, 390 × 844, 412 × 915 et leurs orientations inverses. Mesurer la fluidité séparément en basse qualité et avec les modèles détaillés. Vérifier les textes anglais, les très grands stocks et les notifications multiples.

## Essayer la maquette

Dans Base, ouvrir l’extracteur puis Améliorer. Dans Flotte, choisir une destination. Dans Missions, tester le joystick, le tir glissé et la pause. Le mode gaucher est accessible sous Plus. En paysage, les fiches glissent sur le côté. Les montants, la progression et les ordres sont fictifs. Les scènes utilisent des captures illustratives du jeu avec des commandes superposées. La maquette ne contient ni moteur de combat ni sauvegarde. Les autres rubriques montrent l’organisation proposée.

Sources internes consultées : src/core/fitToScreen.ts, src/strategic/{hud,StrategicScene,baseView,fleetCommandHud,minimap,council,tactical}.ts, src/strategic/council.css et src/mission/{touchControls,MissionScene,SpaceMissionScene,interior,arsenal,shootingRange,tour,outposts}.ts.
