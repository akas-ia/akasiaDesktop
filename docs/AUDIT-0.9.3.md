# Akasia Desktop 0.9.3 alpha · Revue de stabilisation

**Décision du 2 janvier 2027** — conserver le statut alpha. La revue porte sur le code et sur des scénarios fonctionnels locaux. Elle ne constitue ni une certification de sécurité ni un test en conditions réelles sur les trois systèmes.

## Correctifs et contrôles

| Zone | Constat en 0.9.2 | Modification vérifiable |
| --- | --- | --- |
| Fenêtres | Les commandes d’historique, de configuration et d’arrêt de réponse acceptaient les appels sans vérifier la fenêtre. | Les gestionnaires Rust de ces commandes exigent le panneau principal. Le robot conserve sa saisie rapide. |
| Restauration | Un redémarrage pouvait interrompre une réponse ou un terminal. | Exclusion mutuelle avec les réponses IA et les lancements de terminaux. Si une session intégrée existe, le remplacement est refusé. |
| Copie de secours | La fin de l’écriture était contrôlée sans relecture. | Après synchronisation, comparaison octet par octet du fichier chiffré et contrôle de sa longueur avant remplacement. |
| Recherche locale | La réponse du service de vecteurs était lue entièrement avant contrôle. | Limite de 8 Mio cumulés avant décodage JSON et de 8 192 composantes par vecteur. |
| Démarrage | Le panneau chargeait le moteur 3D et le terminal dès l’accueil. | Chargement à la demande. Les sessions restent montées après ouverture. Le dessin du robot reste disponible pendant le chargement ou en cas d’échec de rendu. |

## Mesures et reproduction

Le JavaScript initial du panneau passe de 1 397 009 à 230 966 octets hors compression sur les builds locaux. Le module du terminal pèse 340 211 octets et le module 3D 823 790 octets. La fenêtre flottante demande la 3D si WebGL est disponible. Ces chiffres mesurent les fichiers JavaScript de l’accueil, sans prédire les délais de démarrage, la mémoire du processus ou la taille de l’installeur.

Après installation des dépendances, lancer `npm run ui:build`. Le contrôle `scripts/check-startup.mjs` vérifie les entrées du HTML généré, la séparation des modules et un plafond de 320 Kio sur leurs références JavaScript initiales. Dans les outils réseau de la fenêtre principale, ouvrir Aujourd’hui puis Terminal et Outils. Vérifier que Workspace et Robot3D arrivent uniquement à la demande.

Lancer `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --lib` sur une machine disposant des dépendances Tauri. Les tests intégrés couvrent notamment les limites de réponse, le verrou de restauration, les transactions de sauvegarde et le terminal. Le banc local Linux a exécuté 33 tests Rust distincts en isolant les modules de Tauri. Les vérifications Chromium ont couvert les huit écrans à 490, 860 et 1 210 pixels, le survol, le clavier, le tactile, la persistance du terminal et le parcours de sauvegarde. Les dialogues système et le pont Tauri ont été simulés dans Chromium. Les tests de terminal Rust utilisent un PTY Linux.

## Données et limites de confiance

- **Poste local.** SQLite, les exports Markdown et les préférences sont lisibles par le compte utilisateur. Les sauvegardes chiffrées ne protègent pas ces copies. Prévoir un stockage chiffré et une politique de conservation avant usage sensible.
- **IA et connecteurs.** L’envoi peut inclure les huit derniers échanges et les extraits sélectionnés. Les appels externes de routines demandent confirmation. Vérifier la destination et les données avant validation. Les tests de services emploient des réponses locales contrôlées.
- **Terminal.** Les trois clés propres à Akasia sont retirées de l’environnement transmis au lancement. Les shells, leurs profils et les agents installés disposent des droits du compte utilisateur. Les autres variables du système peuvent être héritées.
- **Restauration.** Le verrou est limité à cette instance. Il ne couvre ni les autres processus ni les brouillons. Quitter les autres instances, terminer les imports et enregistrer le travail en cours. Les documents originaux doivent être sauvegardés séparément.

## Conditions avant la version stable

1. Vérifier les trois builds, puis tester installation, mise à niveau et désinstallation en environnement natif, notamment sous Windows 10.
2. Sur un profil de test, vérifier le refus de restauration pendant une réponse et dans un terminal ouvert. Fermer les sessions, restaurer, contrôler le redémarrage puis réimporter la copie de secours.
3. Vérifier les permissions du microphone, la dictée réelle, le multi-écran, le clavier et le changement d’échelle. Mesurer CPU et mémoire du robot au repos.
4. Finaliser la signature des distributions, le processus de mise à jour et la revue des dépendances. Prévoir une revue indépendante avant diffusion de données sensibles.
