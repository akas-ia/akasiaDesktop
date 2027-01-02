# Akasia Desktop 0.9.9 alpha — Windows x64

Consulte Sauvegarde.txt avant de restaurer tes données.

Extrais tout le ZIP. Quitte les instances existantes par clic droit sur le robot, puis choisis une seule méthode.

- Installe Akasia-Setup-x64.exe et lance Akasia depuis le menu Démarrer.
- Ou lance Portable/akasia-desktop.exe sans déplacer sa DLL. Le runtime Microsoft Edge WebView2 doit être disponible.

Le paquet de test est non signé et compilé sous Linux pour Windows x64. Ne désactive pas les protections système. Le robot apparaît en bas à droite. Un clic ouvre le panneau, un clic droit affiche le menu. Fermer le panneau garde le robot actif.

La page par défaut est **Accueil** (Terminal externe, Agents CLI, VS Code). Ouvre **Aujourd’hui** pour le tableau de bord de ta mémoire. Consulte Accueil.txt pour le graphe, les doublons, les réglages et le transfert des notes.

## Écrire ou dicter depuis le robot

Survole le robot pour afficher les raccourcis. La capsule se masque lorsque la souris s’éloigne. Un brouillon ou une dictée déjà ouverts restent disponibles même hors survol.

- Le crayon ouvre un brouillon de 4 000 caractères. Maj + Entrée ajoute une ligne.
- L’onde sonore lance la dictée locale en français. Autorise le micro si le système le demande. Attends « À l’écoute » avant de parler, puis clique sur « Arrêter ». La capture s’arrête aussi après une minute. Relis et corrige la transcription.
- Entrée ou « Ouvrir dans le chat » ajoute le texte au brouillon du panneau. Vérifie le fournisseur sélectionné avant d’envoyer. Le transfert ne lance aucune commande et ne contacte aucun modèle de chat.
- Échap ou la croix coupe le micro et réduit le champ. Un point sur le crayon indique qu’il reste du texte en mémoire. Quitter Akasia supprime les brouillons non envoyés.

Le modèle de reconnaissance vocale est inclus. Akasia ne conserve pas d’enregistrement audio et n’envoie pas la voix à un service distant. La première préparation du modèle peut prendre quelques secondes. Si le micro est indisponible ou refusé, la saisie au clavier reste possible.

## Mémoire personnelle

Depuis le robot ou un message du chat, clique sur **Mémoriser**. Retrouve les notes dans **Mémoire**. **Joindre au chat** prépare une pièce jointe pour la prochaine demande. Vérifie le fournisseur avant de l’envoyer. Le guide Memoire.txt de l’archive détaille la recherche, les modifications et la confidentialité. Les notes sont stockées localement en clair.

## Interroger tes documents

Dans **Documents**, choisis tes fichiers et recherche un passage. Vérifie les extraits cochés puis clique sur **Préparer le chat**. Vérifie le modèle et les pièces jointes avant de cliquer sur **Envoyer**. Les références sont dépliables sous la réponse. Le guide Documents.txt détaille les formats et la suppression de l’index.

## Premier échange

Ouvre **Chat IA**. Choisis le fournisseur, clique sur le nom du modèle, saisis son identifiant exact et clique sur Appliquer. Les noms suggérés sont modifiables selon ton compte. Entrée envoie, Maj + Entrée ajoute une ligne. Arrêter coupe la lecture et restaure le brouillon. Une requête déjà transmise peut être facturée.

### Agents CLI

Dans **Terminal**, choisis un agent si tu souhaites utiliser un outil déjà installé comme OpenCode, Codex, Claude Code, Gemini CLI, GitHub Copilot CLI ou Aider. Sélectionne le shell et le dossier de travail, puis l’agent. Clique sur **Lancer**. Les sessions restent accessibles lorsque tu changes de page.

Chaque CLI utilise son propre compte et ses propres autorisations. Le statut de détection n’est pas une vérification de connexion. Il peut être nécessaire de redémarrer Akasia après installation pour que le PATH soit pris en compte. Les brouillons du robot sont toujours transférés vers Chat IA sans envoi automatique. L’historique API décrit ci-dessous ne contient pas les sessions CLI. Pour les autres commandes et détails, consulte Terminal-et-projets.txt.

### Ollama

Lance ton serveur Ollama sur 127.0.0.1:11434 et vérifie avec `ollama list` que le modèle choisi est installé. Choisis un modèle local. Akasia contacte le serveur sur la machine. Le routage ultérieur dépend de sa configuration.

### Cloud

Le backend lit les variables du processus au démarrage. Aucun fichier .env n'est chargé. Utilise AKASIA_OPENAI_KEY pour OpenAI, AKASIA_ANTHROPIC_KEY pour Claude ou AKASIA_GEMINI_KEY pour Gemini. Les clés ne sont pas stockées dans SQLite. Le coffre système est accessible depuis le bouton du modèle : saisis une clé API puis Appliquer. La clé du coffre est prioritaire sur la variable d’environnement. Le coffre utilise le Gestionnaire d’identification Windows, le Trousseau macOS ou Secret Service sous Linux (un service compatible doit être disponible et déverrouillé). Aucun secret n’est ajouté aux sauvegardes.

Pour un essai avec la version portable, ferme Akasia puis ouvre PowerShell dans le dossier extrait. Si ta politique locale autorise les scripts, exécute une seule des commandes suivantes. Le script demande la clé en saisie masquée et la fournit au processus lancé. Ne colle pas la clé directement dans une commande.

```powershell
.\Akasia-Cloud.ps1 -Provider OpenAI
.\Akasia-Cloud.ps1 -Provider Claude
.\Akasia-Cloud.ps1 -Provider Gemini
```

Sélectionne ensuite le même fournisseur dans Chat IA. Le démarrage automatique, activable dans cet onglet, ne récupère pas une clé fournie uniquement au script. Un abonnement à une interface de chat ne garantit pas de crédit API.

## Serveur compatible OpenAI (vLLM, LiteLLM, LM Studio…)

Dans Chat IA, sélectionne **Serveur compatible OpenAI**, puis **Configurer le modèle**. Renseigne l’URL (par exemple `https://llm.example/v1`) et l’identifiant exact du modèle exposé par ton serveur ; aucun modèle n’est présélectionné. Le token Bearer est facultatif. L’envoi reste désactivé tant que l’URL et le modèle ne sont pas renseignés. Akasia ajoute `/chat/completions` si nécessaire. Le serveur doit répondre en flux SSE selon le protocole Chat Completions. Un serveur local peut utiliser `http://127.0.0.1:8000/v1`. Utilise HTTPS si tu envoies un token à un serveur distant. Clique sur **+ Profil** pour enregistrer plusieurs serveurs nommés (30 maximum), puis utilise le sélecteur de profil pour basculer. Les URL et modèles sont mémorisés localement sans secret. Si « Enregistrer dans le coffre système » est coché, le token est conservé par le système ; sinon il est limité à la session et sera effacé en changeant de profil. Le token n’est pas inclus dans les sauvegardes. Deux profils avec la même URL canonique et le même modèle partagent la clé et le fil de discussion. **Retirer la clé** supprime le secret du coffre ; supprimer le profil ne supprime ni sa clé ni son historique. L'historique est isolé par URL canonique et modèle. Le serveur reçoit les messages et sources sélectionnées comme les autres fournisseurs. Vérifie sa politique de conservation et sa configuration.

## Tester la connexion

Après avoir appliqué les réglages, clique sur **Tester la connexion**. Le modèle reçoit uniquement une courte demande de test, sans historique ni pièces jointes. Le test peut être facturé. Il attend une réponse en flux et expire après 30 secondes.

## Abonnements ChatGPT et Claude

Dans **Terminal**, sélectionne Codex ou Claude Code dans le menu Agent. Installe le client officiel correspondant si nécessaire, sélectionne le shell et clique sur **Lancer**. Suis son processus de connexion au compte (ou utilise `codex login` ou `claude auth login` dans le terminal). Les limites et droits dépendent de ton abonnement et du client. Les échanges se font dans le terminal intégré. Ils ne sont pas automatiquement importés dans l’historique API. Le client officiel conserve ses identifiants. Akasia ne récupère pas les cookies, tokens OAuth ou sessions web.
- [Codex avec un abonnement ChatGPT](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)
- [Connexion Claude Code](https://code.claude.com/docs/en/quickstart)

## Historique et confidentialité

Un fil par couple fournisseur et modèle. Les échanges terminés sont stockés en clair dans akasia.sqlite3 dans le répertoire de données de l'application. Les 100 derniers échanges sont affichés, les huit derniers accompagnent la prochaine question. Effacer puis Confirmer supprime tout le fil local sélectionné, y compris les échanges plus anciens. Cette action ne supprime pas les copies éventuelles chez le fournisseur. Ne saisis jamais de clé ni de secret dans un message.

Le guide Projets.txt explique comment organiser tes tâches et associer des notes, documents et échanges à un projet.

Le guide Routines.txt explique comment programmer un bilan local et tester les connecteurs MCP et n8n.

Le guide Contexte.txt explique comment interroger un projet, choisir les sources et préparer un bilan en français.

Code source https://github.com/akas-ia/akasiaDesktop/tree/feat/akasia-v0.9.9
