# Akasia Desktop

Compagnon de bureau open source avec mémoire personnelle locale, sous licence Apache-2.0. Version 0.9.9 alpha.

![Aperçu web du panneau Akasia](docs/preview.png)

[Revue de stabilisation 0.9.3 et contrôles avant la version stable](docs/AUDIT-0.9.3.md)

## Premiers pas

La version bureau ouvre un petit robot près du coin inférieur droit. Clique pour ouvrir le panneau. Maintiens le bouton gauche et déplace la souris pour changer sa position. Un clic droit donne accès aux raccourcis et à Quitter. Fermer le panneau garde le robot actif.

Survole le robot pour afficher les deux raccourcis. Ils disparaissent quand la souris quitte le robot et la capsule. Sous le robot, le crayon ouvre un champ de texte et l’onde sonore lance une dictée locale en français. Le bouton **Ouvrir dans le chat** ajoute le texte au brouillon existant. Seul l’envoi depuis le chat contacte le fournisseur choisi.

**Accueil** retrouve les trois cartes Terminal externe, Agents CLI et VS Code. La navigation conserve Mon espace (Aujourd’hui, Projets, Mémoire, Documents), Assistant (Chat IA, Terminal, Routines) et Application (Réglages). Dans **Chat IA**, choisis OpenAI, Claude, Gemini, Ollama ou un serveur compatible OpenAI. Dans **Terminal**, choisis le shell et ouvre un onglet ou lance un agent (OpenCode, Codex, Claude Code, Gemini CLI, GitHub Copilot CLI et Aider). Ouvre les terminaux externes et VS Code depuis Accueil. Installe les agents et VS Code séparément. Les agents utilisent leurs propres comptes et configurations. Voir le [guide de configuration et de confidentialité](docs/CHAT.md).

Ouvre **Terminal** pour travailler dans plusieurs dossiers et exécuter des commandes après relecture. Le shell sélectionné, CMD par défaut sous Windows, est également utilisé pour lancer un agent CLI. Le choix est mémorisé. Voir le [guide du terminal et des projets](docs/TERMINAL.md).

Dans **Réglages → Mon compagnon**, choisis la taille, la couleur et le mouvement du robot. L’aperçu reflète tes choix immédiatement. Le visage alterne entre le sourire et un mini-terminal qui écrit `akasia` lettre par lettre, avec curseur clignotant. Le mode Robot immobile conserve le sourire.

## Serveurs privés et abonnements

Chat IA accepte les serveurs compatibles OpenAI avec URL et identifiant de modèle libres, sans modèle présélectionné, et un token facultatif. Dans Terminal, les agents Codex et Claude Code utilisent les clients officiels et leurs comptes. Le choix du terminal externe dépend des applications détectées. Voir les [guides Chat](docs/CHAT.md) et [Terminal](docs/TERMINAL.md).

## Aujourd’hui

**Aujourd’hui** affiche les échéances, les projets et les notes à retrouver. Explore les liens dans **Graphe**, compare les notes dans **Doublons** et gère les préférences, l’index sémantique et le transfert Markdown dans **Réglages**. Consulte le [guide de l’accueil](docs/ACCUEIL.md).

## Sauvegarde chiffrée

Depuis **Réglages**, crée, vérifie ou restaure une archive locale. La base de travail reste en clair. Consulte le [guide des sauvegardes](docs/SAUVEGARDE.md) pour connaître les exclusions et la procédure de récupération.

## Mémoire personnelle

Ouvre **Mémoire** pour créer, épingler, rechercher et corriger des notes. Depuis le robot ou une conversation, **Mémoriser** garde le texte localement. Sélectionne un passage d’un seul message pour enregistrer un extrait. Dans Mémoire, **Joindre au chat** prépare une note pour le prochain envoi. Le stockage SQLite est en clair sur cet appareil. Consulte le [guide de la mémoire](docs/MEMOIRE.md) avant de partager une note.

## Questions sur les documents

Dans **Documents**, importe des PDF avec texte, des DOCX, TXT, Markdown et CSV depuis des fichiers ou un dossier. Recherche une question dans la bibliothèque locale, relis les passages proposés et clique sur **Préparer le chat**. Vérifie le destinataire puis envoie ta question. Les références dépliables sous la réponse permettent de revoir les passages fournis. Le [guide des documents](docs/DOCUMENTS.md) précise les limites de lecture, la confidentialité et la suppression de l’index.

## Projets

Dans **Projets**, crée un espace, ajoute des tâches avec ou sans échéance et associe des notes, documents ou échanges du chat API. Les liens restent locaux. Consulte le [guide des projets](docs/PROJETS.md) pour gérer les sources et sauvegarder tes données.

## Routines

Programme plusieurs bilans quotidiens ou hebdomadaires des projets et des échéances. Enregistre plusieurs connexions MCP HTTP nommées et consulte les bilans sur ton ordinateur. Les appels manuels à n8n et aux outils MCP demandent une confirmation pour chaque action. Consulte le [guide des routines](docs/ROUTINES.md).

## Mémoire du projet

Sélectionne **Projets → Interroger** pour examiner les tâches et les sources associées. Tu peux aussi utiliser le bouton **Projet** du chat. La recherche par mots-clés est locale et le classement sémantique facultatif utilise Ollama. Lis le [guide du contexte](docs/CONTEXTE.md) pour les limites de recherche et les règles de transmission.

## Développement sans Docker

Installer Node.js 22, Python 3.9 ou supérieur (commande `python`), Rust stable et les [prérequis Tauri de la plateforme](https://v2.tauri.app/start/prerequisites/). Depuis la racine du dépôt, exécuter les commandes suivantes.

```sh
npm ci
npm run dev
```

Au premier lancement ou build, `scripts/voice.py` télécharge le [modèle français Vosk 0.22](https://alphacephei.com/vosk/models/vosk-model-small-fr-0.22.zip) (environ 40 Mio) et vérifie son SHA-256. Pour compiler hors ligne avec les dépendances disponibles, définir `AKASIA_MODEL_ARCHIVE` avec le chemin absolu du ZIP. Le script adapte les liaisons WebAssembly de vosk-browser pour respecter la politique de sécurité sans évaluation de code JavaScript dynamique. Pour régénérer le modèle, supprimer `apps/desktop/public/voice/fr-022.bin`. Python est utilisé uniquement pour la préparation.

- `npm run ui:dev` ouvre un serveur web sur http://127.0.0.1:1420. Le bouton Voir le robot donne accès à la mascotte. Les fonctions natives sont désactivées.
- `npm run ui:build` vérifie TypeScript et compile l'interface.
- `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --lib` vérifie notamment le stockage des notes, la passerelle IA et le terminal.
- `npm run build` produit les paquets natifs dans le dossier target/release/bundle du projet Rust.

## Validation manuelle

Importer un dossier contenant un PDF de deux pages, un DOCX et un fichier illisible. Vérifier le bilan, rechercher un terme propre à la deuxième page, désélectionner les autres résultats et préparer le chat. Vérifier les références après réouverture puis retirer le document. Confirmer que le fichier original est intact et que les références obsolètes restent signalées.

Créer une note depuis le robot et une depuis une sélection du chat. Quitter, relancer et rechercher la première sans accents. Épingler une note, la modifier, enregistrer puis joindre au chat. Vérifier la possibilité de retirer la note sans envoi et le détachement après réponse. Vérifier la confirmation de suppression et la conservation des notes après effacement du chat.

Sur chaque OS, vérifier l'apparition, le clic, le déplacement sans ouverture, le menu, les trois raccourcis, la réouverture après fermeture du panneau et la sortie complète. Tester aussi sans OpenCode installé et avec plusieurs écrans. Dans le terminal intégré, tester CMD, Git Bash, PowerShell ou pwsh selon les installations, puis lancer un agent installé avec chacun. Vérifier la détection, le dossier de projet, la conservation de la session lorsque l’on passe entre Terminal et Chat IA, et l’absence de contournement de la politique PowerShell.

Vérifier aussi que la capsule reste masquée au repos, apparaît au survol, reste affichée pendant le passage de la souris vers les raccourcis et se masque à la sortie, sans déplacer le robot. Elle reste accessible au clavier et sur les écrans sans survol. Vérifier le déplacement près du bord gauche, l’ouverture du crayon, la reprise après Échap et la conservation du brouillon du chat. Tester le refus du micro, la transcription hors ligne, l’arrêt manuel et l’arrêt à 60 secondes. Les permissions audio dépendent du moteur web et du système. Le clavier reste utilisable sans micro.

Pour les raccourcis de terminal externe, Windows utilise Windows Terminal ou PowerShell. Linux essaie x-terminal-emulator, GNOME Terminal, Konsole puis xterm. macOS utilise Terminal et peut demander une autorisation pour AppleScript. Le positionnement et le maintien au premier plan dépendent du gestionnaire de fenêtres, notamment sous Wayland. La transparence sur macOS utilise les API privées de Tauri. Les paquets de test sont non signés. En l'absence de WebGL 2, une icône remplace la scène.

[Architecture](docs/ARCHITECTURE.md) · [Feuille de route](docs/ROADMAP.md)
