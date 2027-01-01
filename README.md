# Akasia Desktop

Compagnon de bureau open source sous licence Apache-2.0. Version 0.3 alpha.

![Aperçu web du panneau Akasia](docs/preview.png)

## Premiers pas

La version bureau ouvre un petit robot près du coin inférieur droit. Clique pour ouvrir le panneau. Maintiens le bouton gauche et déplace la souris pour changer sa position. Un clic droit donne accès aux raccourcis et à Quitter. Fermer le panneau garde le robot actif.

Les raccourcis ouvrent des applications externes. Installe OpenCode et VS Code séparément et vérifie leur présence dans le PATH du processus graphique. Le message de lancement confirme la création du processus initial, sans garantir que la commande interne a abouti. Le chat prend en charge OpenAI, Claude, Gemini et Ollama. Voir le [guide de configuration et de confidentialité](docs/CHAT.md).

Ouvre **Terminal** pour travailler dans plusieurs dossiers et exécuter des commandes après relecture. Voir le [guide du terminal et des projets](docs/TERMINAL.md).

## Développement sans Docker

Installer Node.js 22, Rust stable et les [prérequis Tauri de la plateforme](https://v2.tauri.app/start/prerequisites/). Depuis la racine du dépôt, exécuter les commandes suivantes.

```sh
npm ci
npm run dev
```

- `npm run ui:dev` ouvre un serveur web sur http://127.0.0.1:1420. Le bouton Voir le robot donne accès à la mascotte. Les fonctions natives sont désactivées.
- `npm run ui:build` vérifie TypeScript et compile l'interface.
- `cargo test --locked --manifest-path apps/desktop/src-tauri/Cargo.toml --lib` vérifie la sélection des outils.
- `npm run build` produit les paquets natifs dans le dossier target/release/bundle du projet Rust.

## Validation manuelle

Sur chaque OS, vérifier l'apparition, le clic, le déplacement sans ouverture, le menu, les trois raccourcis, la réouverture après fermeture du panneau et la sortie complète. Tester aussi sans OpenCode installé et avec plusieurs écrans.

Windows utilise Windows Terminal ou PowerShell. Linux essaie x-terminal-emulator, GNOME Terminal, Konsole puis xterm. macOS utilise Terminal et peut demander une autorisation pour AppleScript. Le positionnement et le maintien au premier plan dépendent du gestionnaire de fenêtres, notamment sous Wayland. La transparence sur macOS utilise les API privées de Tauri. Les paquets de test sont non signés. En l'absence de WebGL 2, une icône remplace la scène.

[Architecture](docs/ARCHITECTURE.md) · [Feuille de route](docs/ROADMAP.md)
