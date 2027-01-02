# Navigation 0.9.6

Retour à l’accueil et au terminal de la 0.9.4 en conservant les réglages indépendants et les groupes de navigation de la 0.9.5.

- Accueil : Terminal externe (liste des terminaux installés et accès au terminal Akasia), Agents CLI (ouverture du terminal intégré), VS Code.
- Terminal : choix du shell et du dossier, **+ Onglet** ouvre un shell ordinaire ; sélection de l’agent et **Lancer** ouvre une session CLI dans le shell choisi. La disposition et les boutons de la 0.9.4 sont rétablis.
- Chat IA : fournisseurs API et serveurs compatibles OpenAI. Aucun onglet Codex ou Claude Code redondant.
- Réglages : page au lancement, personnalisation, sauvegarde et données locales. La page Accueil est la valeur par défaut si aucune préférence n'existe. Une préférence existante est respectée, y compris « tools » (Accueil).
- Les raccourcis du menu du robot et le transfert du brouillon restent disponibles.

Aucune modification au moteur natif, au stockage, aux sauvegardes ni aux connexions IA. Les essais natifs sur Windows, Linux et macOS restent nécessaires avant la version 1.0.

## Vérifications

Tests de l’interface avec commandes natives simulées : choix et lancement de chaque carte, shell et agents indépendants, maintien des onglets en naviguant, relecture des commandes, configuration de serveur compatible, transfert d’un brouillon du robot. Les neuf rubriques ont été parcourues à 490, 860 et 1210 px sans débordement horizontal. Les réglages de taille, de couleur et de mouvement et la capsule au survol ont été contrôlés.
