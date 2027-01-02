# Aujourd’hui · Akasia Desktop 0.9.9 alpha

## Personnaliser le robot

Ouvre **Réglages → Mon compagnon**. Choisis Mini, Compact ou Grand et une couleur parmi Glacier, Lavande, Corail et Océan. Akasia conserve tes choix sur cet appareil. **Réinitialiser** rétablit Compact et Glacier et autorise les animations si le système le permet.

Le visage sourit pendant cinq secondes, puis le mini-terminal affiche progressivement `>akasia_` avec un curseur clignotant. Il revient ensuite au sourire. Active **Robot immobile** pour couper les animations et garder le visage souriant. Si le système demande déjà de réduire les mouvements, ce réglage reste coché. Si la 3D est indisponible, le robot s’affiche en dessin dans la couleur choisie.

Survole le robot puis descends vers les boutons pour écrire ou dicter. Au clavier, utilise Tab pour atteindre les commandes. Sur un écran tactile sans survol, elles restent accessibles directement.

## Protéger la mémoire

Dans **Réglages → Sauvegarde et restauration**, crée un fichier .akasia chiffré, vérifie-le puis conserve-le hors de ton ordinateur. La restauration remplace les données après confirmation.

## Reprendre le travail

**Aujourd’hui** est le nouvel accueil. Il affiche les retards, les échéances du jour, le nombre de tâches ouvertes et les projets. Les dates suivent l’heure locale. Les compteurs portent sur tous les projets.

- **À traiter** affiche jusqu’à huit tâches ouvertes, classées par échéance. Clique sur une ligne pour ouvrir le projet correspondant.
- **Mes projets** présente les quatre derniers projets créés et leur progression. **Tout voir** ouvre la liste complète.
- **Notes à retrouver** présente six notes au maximum. Les notes épinglées passent en premier, suivies des dernières modifications. Clique sur un titre pour l’ouvrir ou sur **+ Note** pour commencer une note.

Le tableau se rafraîchit au retour sur la page, au retour du focus et toutes les minutes. Les autres rubriques restent disponibles dans la barre du haut.

## Explorer les liens

Dans **Graphe**, choisis le projet central. Filtre les titres et sélectionne un point avec la souris ou avec Tab puis Entrée. Les notes sont en vert, les documents en violet et les échanges en orange. La fiche affiche les projets qui partagent cet élément. Clique sur le nom d’un projet pour le placer au centre.

**Ouvrir la note** mène à l’éditeur. Pour un échange ou un document, **Voir les liens du projet** ouvre la liste correspondante. Les associations sont celles créées dans **Projets**. La vue présente dix éléments par page, dans la limite de 3 000 liens au total.

## Comparer les notes

**Doublons** compare localement les 300 notes modifiées le plus récemment. Deux textes identiques après normalisation de la casse et des espaces sont signalés. Pour les autres, Akasia compare les ensembles de mots distincts, à partir de quatre mots par note. Un score de 70 % ou plus indique une ressemblance à examiner. La liste est limitée aux 60 premières paires.

Ouvre chaque note pour comparer son contenu. Les suggestions ne modifient aucune note. Vérifie aussi les projets associés avant de supprimer une copie.

## Régler Akasia

Dans **Réglages**, choisis la page qui doit s’ouvrir au prochain lancement ou active le démarrage automatique si ton système le permet. Tu peux consulter les fournisseurs dont la clé est détectée. Les modèles se configurent dans Chat IA, les shells et les agents dans Terminal, les bilans et connecteurs dans Routines.

La recherche par sens utilise toujours Ollama avec embeddinggemma. À chaque recherche, Akasia enregistre les vecteurs manquants des extraits candidats dans sa base locale, par projet, puis les réutilise. La question est recalculée à chaque recherche. Les changements apportés aux sources invalident les entrées concernées. Après une mise à jour du modèle, utilise **Vider l’index** puis **Confirmer**. Cette action conserve les notes, les fichiers et leurs liens. L’index se reconstruit au fil des recherches.

## Importer et exporter les notes

Dans **Réglages → Mémoire locale**, clique sur **Importer** et choisis un ou plusieurs fichiers Markdown UTF-8 avec extension .md ou .markdown. La limite est de 150 000 octets par fichier et de 32 000 caractères par texte. Un titre initial de niveau 1 sert de titre de note. Sinon, le nom du fichier est utilisé. Les notes ayant exactement le même titre et le même texte sont ignorées, même si leurs étiquettes diffèrent. Les autres sont ajoutées sans écraser les notes existantes. Vérifie le récapitulatif pour les fichiers refusés.

**Exporter les notes** puis **Confirmer** ouvre le choix du dossier parent. Akasia y crée un nouveau sous-dossier daté contenant un fichier par note. Le titre et le texte sont lisibles directement. Un commentaire Markdown conserve les étiquettes et l’épingle pour une réimportation dans Akasia.

La base, les vecteurs et les exports sont en clair. Protège ces données. L’export Markdown couvre les notes uniquement. Pour sauvegarder également les liens, tâches, échanges et routines, quitte complètement Akasia et copie son dossier de données contenant akasia.sqlite3. Conserve séparément les documents originaux.
