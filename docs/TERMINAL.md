# Akasia Desktop 0.9.5 alpha — Terminal et projets

## Ouvrir un projet

1. Clique sur le robot, puis sur **Terminal** dans la barre du haut. Le menu du robot propose aussi un accès direct à cette rubrique.
2. Clique sur **+ Dossier** et choisis le répertoire local d’un projet. Akasia conserve jusqu’à 12 chemins sur cette machine. **Oublier** retire le raccourci sans modifier le disque.
3. Choisis le shell, sélectionne **Shell seul** et clique sur **+ Nouvel onglet**. Vérifie le répertoire courant avec `cd` sous CMD ou `pwd` sous Bash et PowerShell. Dans un dépôt Git, essaie `git status --short`.
4. Ouvre un deuxième onglet dans un autre dossier. Le changement de dossier ne s’applique qu’aux prochains onglets. Chaque shell peut changer de dossier indépendamment. Le chemin en bas indique le dossier initial.
5. Choisis l’agent dans le menu **Agent** et clique sur **+ Nouvel onglet**. Il utilise le shell et le dossier sélectionnés.

Huit onglets au maximum. La croix d’un onglet actif demande confirmation. Fermer le panneau le masque. Pour sortir complètement, utilise Quitter. Enregistre ton travail et arrête tes tâches avant de quitter. Les programmes détachés peuvent survivre à la fermeture du shell.

## Shells

- Windows x64 avec ConPTY disponible : CMD (choix initial), Bash, PowerShell et PowerShell (pwsh), selon installation. WSL n’est pas encore proposé comme shell intégré.
- Linux : Bash, Zsh, Fish, Sh, pwsh. macOS : Zsh, Bash, Fish, Sh, pwsh.
- La liste indique les shells trouvés. Le choix est conservé sur cette machine. Chaque nouvel onglet utilise le shell choisi. Changer la sélection ne modifie pas les sessions ouvertes.
- Akasia vérifie le PATH et plusieurs emplacements habituels. **Actualiser les installations** relance la détection. Si le PATH système a changé depuis le démarrage, quitte puis relance Akasia.
- PowerShell conserve la politique d’exécution définie par le système. En cas de restriction des scripts, utilise un autre shell compatible avec l’installation de ton CLI.

## Agents CLI

OpenCode (`opencode`), Codex (`codex`), Claude Code (`claude`), Gemini CLI (`gemini`), GitHub Copilot CLI (`copilot`) et Aider (`aider`) sont proposés. Installe et configure tes CLI séparément, avec leur mécanisme de connexion habituel. Akasia ne fournit ni abonnement ni clé pour eux. Le statut de détection est indicatif, car les profils du shell peuvent aussi définir des commandes. Il ne garantit pas que l’agent est authentifié ou compatible avec chaque shell.

Pour un autre CLI, sélectionne **Shell seul** puis clique sur **+ Nouvel onglet** puis saisis la commande habituelle. Le panneau de relecture de commandes n’envoie rien dans un onglet agent. Les agents peuvent disposer de leurs propres outils et permissions ; vérifie les demandes d’accès qu’ils affichent, et utilise leurs réglages pour limiter les actions. Aucun contenu des sessions CLI n’est automatiquement importé dans l’historique des conversations API.

## Passer du chat au terminal

Demande au chat « Propose une seule commande PowerShell pour afficher la branche Git actuelle, dans un bloc de code powershell sur une ligne. » Clique sur **Relire dans Terminal** sous le bloc. La suggestion arrive dans un brouillon modifiable. Sélectionne un shell actif, vérifie le répertoire courant et assure-toi que la ligne de saisie est vide. Clique sur **Vérifier**, relis la commande et le nom de l’onglet, puis confirme ou modifie. Aucun contenu du terminal n’est automatiquement envoyé au chat.

Le panneau accepte une ligne de 4 096 caractères maximum. Une ligne peut contenir plusieurs actions. Les commandes ont les permissions du compte utilisateur. Les frappes et collages directs sont transmis au terminal sans confirmation. Le dossier de départ ne limite pas l’accès au reste du disque.

## Journal

Le journal liste les 50 derniers envois validés depuis le panneau Commande, avec heure, onglet et texte. Il n’atteste pas du succès de la commande. Il est conservé en mémoire et peut être vidé ou suspendu. Les frappes directes et la sortie des programmes sont exclues de ce journal. Le shell et les applications peuvent avoir leur propre historique. Ne colle pas de clés ou de mots de passe dans le panneau.

Dans **Terminal → Outils externes**, choisis un terminal détecté dans le PATH ou parmi les applications macOS prises en charge, puis clique sur Ouvrir. La liste dépend des installations. Le terminal Akasia est la rubrique principale. Utilise le bouton Actualiser les terminaux externes après une installation. VS Code est accessible au même endroit.
