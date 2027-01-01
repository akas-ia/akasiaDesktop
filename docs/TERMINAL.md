# Akasia Desktop 0.3 alpha — Terminal et projets

## Ouvrir un projet

1. Clique sur le robot, puis sur **Terminal** dans la barre du haut. Le raccourci de la page Outils ouvre toujours le terminal externe.
2. Clique sur **+ Dossier** et choisis le répertoire local d’un projet. Akasia conserve jusqu’à 12 chemins sur cette machine. **Oublier** retire le raccourci sans modifier le disque.
3. Choisis le shell et clique sur **+ Onglet**. Vérifie le répertoire courant avec `pwd`. Dans un dépôt Git, essaie `git status --short`.
4. Ouvre un deuxième onglet dans un autre dossier. Le changement de dossier ne s’applique qu’aux prochains onglets. Chaque shell peut changer de dossier indépendamment. Le chemin en bas indique le dossier initial.
5. Pour lancer l’agent dans le dossier sélectionné, clique sur **OpenCode**. Installe et configure le CLI séparément. Il utilise sa propre configuration et ses propres autorisations.

Huit onglets au maximum. La croix d’un onglet actif demande confirmation. Fermer le panneau le masque. Pour sortir complètement, utilise Quitter. Enregistre ton travail et arrête tes tâches avant de quitter. Les programmes détachés peuvent survivre à la fermeture du shell.

## Shells

- Windows x64 avec ConPTY disponible, PowerShell ou PowerShell 7 (pwsh). Pour Git Bash, le chemin prévu est C:\Program Files\Git\bin\bash.exe.
- Linux et macOS, Bash, Zsh ou pwsh. Le programme doit être disponible dans le PATH de l’application.
- L’application propose des choix par système. Elle ne vérifie pas toutes les installations au démarrage.

## Passer du chat au terminal

Demande au chat « Propose une seule commande PowerShell pour afficher la branche Git actuelle, dans un bloc de code powershell sur une ligne. » Clique sur **Relire dans Terminal** sous le bloc. La suggestion arrive dans un brouillon modifiable. Sélectionne un shell actif, vérifie le répertoire courant et assure-toi que la ligne de saisie est vide. Clique sur **Vérifier**, relis la commande et le nom de l’onglet, puis confirme ou modifie. Aucun contenu du terminal n’est automatiquement envoyé au chat.

Le panneau accepte une ligne de 4 096 caractères maximum. Une ligne peut contenir plusieurs actions. Les commandes ont les permissions du compte utilisateur. Les frappes et collages directs sont transmis au terminal sans confirmation. Le dossier de départ ne limite pas l’accès au reste du disque.

## Journal

Le journal liste les 50 derniers envois validés depuis le panneau Commande, avec heure, onglet et texte. Il n’atteste pas du succès de la commande. Il est conservé en mémoire et peut être vidé ou suspendu. Les frappes directes et la sortie des programmes sont exclues de ce journal. Le shell et les applications peuvent avoir leur propre historique. Ne colle pas de clés ou de mots de passe dans le panneau.
