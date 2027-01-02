# Navigation 0.9.5

Le projet reste en alpha. Chaque fonctionnalité a un point d’accès stable.

- Mon espace : Aujourd’hui (vue du jour, graphe, doublons), Projets, Mémoire, Documents.
- Assistant : Chat IA (fournisseurs API, serveur compatible OpenAI, Ollama), Terminal (shell, agents CLI, commandes, journal et outils externes), Routines.
- Application : Réglages (personnalisation du robot, sauvegarde, préférences et données locales). Quitter est une action séparée.

Les raccourcis ChatGPT/Codex et Claude/Claude Code de la version 0.9.4 sont retirés du chat. Dans Terminal, sélectionner l’agent souhaité et le shell, puis ouvrir un nouvel onglet. Shell seul permet d’ouvrir un terminal ordinaire. Les sessions restent ouvertes en changeant de page. Les comptes des agents sont gérés par leurs clients officiels. Aucun contenu CLI n’est importé automatiquement dans Chat IA.

L'ancienne préférence Outils au lancement ouvre désormais Terminal. Les données existantes et les réglages des modèles ne changent pas.

## Vérification

Sur l'interface web de test avec commandes natives simulées :
- Navigation dans les huit rubriques aux largeurs 490, 860 et 1210 px sans débordement horizontal de la page.
- Démarrage avec shell seul, choix CMD/Bash/PowerShell et agents, changement de dossier, conservation des sessions, actualisation de la détection et relecture de commande.
- Choix et lancement simulé d’un terminal externe et de VS Code.
- Configuration d’un serveur compatible OpenAI, modèle et token non écrit dans localStorage.
- Transfert des brouillons du robot vers Chat IA et accès Terminal depuis le menu du robot.
- Taille, couleur, réduction de mouvement et capsule au survol.

Le test de démarrage vérifie les modules chargés à la demande. Les essais natifs sur Windows, Linux et macOS restent nécessaires avant la version 1.0.
