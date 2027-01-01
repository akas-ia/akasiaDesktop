# Akasia Desktop 0.3 alpha — Windows x64

Extrais tout le ZIP. Quitte les instances existantes par clic droit sur le robot, puis choisis une seule méthode.

- Installe Akasia-Setup-x64.exe et lance Akasia depuis le menu Démarrer.
- Ou lance Portable/akasia-desktop.exe sans déplacer sa DLL. Le runtime Microsoft Edge WebView2 doit être disponible.

Le paquet de test est non signé et compilé sous Linux pour Windows x64. Ne désactive pas les protections système. Le robot apparaît en bas à droite. Un clic ouvre le panneau, un clic droit affiche le menu. Fermer le panneau garde le robot actif.

## Premier échange

Ouvre Chat IA. Choisis le fournisseur, clique sur le nom du modèle, saisis son identifiant exact et clique sur Appliquer. Les noms suggérés sont modifiables selon ton compte. Entrée envoie, Maj + Entrée ajoute une ligne. Arrêter coupe la lecture et restaure le brouillon. Une requête déjà transmise peut être facturée.

### Ollama

Lance ton serveur Ollama sur 127.0.0.1:11434 et vérifie avec `ollama list` que le modèle choisi est installé. Choisis un modèle local. Akasia contacte le serveur sur la machine. Le routage ultérieur dépend de sa configuration.

### Cloud

Le backend lit les variables du processus au démarrage. Aucun fichier .env n'est chargé. Utilise AKASIA_OPENAI_KEY pour OpenAI, AKASIA_ANTHROPIC_KEY pour Claude ou AKASIA_GEMINI_KEY pour Gemini. Les clés ne sont pas stockées dans SQLite. Le coffre système reste à intégrer.

Pour un essai avec la version portable, ferme Akasia puis ouvre PowerShell dans le dossier extrait. Si ta politique locale autorise les scripts, exécute une seule des commandes suivantes. Le script demande la clé en saisie masquée et la fournit au processus lancé. Ne colle pas la clé directement dans une commande.

```powershell
.\Akasia-Cloud.ps1 -Provider OpenAI
.\Akasia-Cloud.ps1 -Provider Claude
.\Akasia-Cloud.ps1 -Provider Gemini
```

Sélectionne ensuite le même fournisseur dans Chat IA. Le démarrage automatique, activable dans cet onglet, ne récupère pas une clé fournie uniquement au script. Un abonnement à une interface de chat ne garantit pas de crédit API.

## Historique et confidentialité

Un fil par couple fournisseur et modèle. Les échanges terminés sont stockés en clair dans akasia.sqlite3 dans le répertoire de données de l'application. Les 100 derniers échanges sont affichés, les huit derniers accompagnent la prochaine question. Effacer puis Confirmer supprime tout le fil local sélectionné, y compris les échanges plus anciens. Cette action ne supprime pas les copies éventuelles chez le fournisseur. Ne saisis jamais de clé ni de secret dans un message.

Code source https://github.com/akas-ia/akasiaDesktop/tree/feat/akasia-v0.3
