# Akasia Desktop

Compagnon de bureau open source sous licence Apache-2.0. Version 0.3.2 alpha.

![Aperçu web du panneau Akasia](docs/preview.png)

## Premiers pas

La version bureau ouvre un petit robot près du coin inférieur droit. Clique pour ouvrir le panneau. Maintiens le bouton gauche et déplace la souris pour changer sa position. Un clic droit donne accès aux raccourcis et à Quitter. Fermer le panneau garde le robot actif.

Survole le robot pour afficher les deux raccourcis. Ils disparaissent quand la souris quitte le robot et la capsule. Sous le robot, le crayon ouvre un champ de texte et l’onde sonore lance une dictée locale en français. Le bouton **Ouvrir dans le chat** ajoute le texte au brouillon existant. Seul l’envoi depuis le chat contacte le fournisseur choisi.

Les raccourcis ouvrent des applications externes. Installe OpenCode et VS Code séparément et vérifie leur présence dans le PATH du processus graphique. Le message de lancement confirme la création du processus initial, sans garantir que la commande interne a abouti. Le chat prend en charge OpenAI, Claude, Gemini et Ollama. Voir le [guide de configuration et de confidentialité](docs/CHAT.md).

Ouvre **Terminal** pour travailler dans plusieurs dossiers et exécuter des commandes après relecture. Voir le [guide du terminal et des projets](docs/TERMINAL.md).

## Développement sans Docker

Installer Node.js 22, Python 3.9 ou supérieur (commande `python`), Rust stable et les [prérequis Tauri de la plateforme](https://v2.tauri.app/start/prerequisites/). Depuis la racine du dépôt, exécuter les commandes suivantes.

```sh
npm ci
npm run dev
```

Au premier lancement ou build, `scripts/voice.py` télécharge le [modèle français Vosk 0.22](https://alphacephei.com/vosk/models/vosk-model-small-fr-0.22.zip) (environ 40 Mio) et vérifie son SHA-256. Pour compiler hors ligne avec les dépendances disponibles, définir `AKASIA_MODEL_ARCHIVE` avec le chemin absolu du ZIP. Le script adapte les liaisons WebAssembly de vosk-browser pour respecter la politique de sécurité sans évaluation de code JavaScript dynamique. Pour régénérer le modèle, supprimer `apps/desktop/public/voice/fr-022.bin`. Python est utilisé uniquement pour la préparation.

- `npm run ui:dev` ouvre un serveur web sur http://127.0.0.1:1420. Le bouton Voir le robot donne accès à la mascotte. Les fonctions natives sont désactivées.
- `npm run ui:build` vérifie TypeScript et compile l'interface.
- `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --lib` vérifie la sélection des outils.
- `npm run build` produit les paquets natifs dans le dossier target/release/bundle du projet Rust.

## Validation manuelle

Sur chaque OS, vérifier l'apparition, le clic, le déplacement sans ouverture, le menu, les trois raccourcis, la réouverture après fermeture du panneau et la sortie complète. Tester aussi sans OpenCode installé et avec plusieurs écrans.

Vérifier aussi que la capsule reste masquée au repos, apparaît au survol, reste affichée pendant le passage de la souris vers les raccourcis et se masque à la sortie, sans déplacer le robot. Elle reste accessible au clavier et sur les écrans sans survol. Vérifier le déplacement près du bord gauche, l’ouverture du crayon, la reprise après Échap et la conservation du brouillon du chat. Tester le refus du micro, la transcription hors ligne, l’arrêt manuel et l’arrêt à 60 secondes. Les permissions audio dépendent du moteur web et du système. Le clavier reste utilisable sans micro.

Windows utilise Windows Terminal ou PowerShell. Linux essaie x-terminal-emulator, GNOME Terminal, Konsole puis xterm. macOS utilise Terminal et peut demander une autorisation pour AppleScript. Le positionnement et le maintien au premier plan dépendent du gestionnaire de fenêtres, notamment sous Wayland. La transparence sur macOS utilise les API privées de Tauri. Les paquets de test sont non signés. En l'absence de WebGL 2, une icône remplace la scène.

[Architecture](docs/ARCHITECTURE.md) · [Feuille de route](docs/ROADMAP.md)
