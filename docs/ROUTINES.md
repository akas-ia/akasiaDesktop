# Routines · Akasia Desktop 0.9.6 alpha

## Ton bilan du lundi

1. Dans **Projets**, crée deux tâches avec échéance. Termine l’une des deux.
2. Ouvre **Routines → Bilan** puis **Voir le bilan**. Tu obtiens un aperçu immédiat sans envoi et sans création d’historique.
3. Coche **Activer**, choisis **Lundi**, règle **09:00** et clique sur **Enregistrer**.
4. Laisse le robot actif. Tu peux fermer le panneau. Le point orange sur le robot et le point dans **Routines** signalent un bilan disponible.
5. Ouvre une date dans **Historique local** pour lire le résultat. **Tout marquer comme lu** retire les indicateurs.

Tu peux choisir un autre jour ou une exécution quotidienne. Pour désactiver le bilan, décoche **Activer** puis enregistre. Une seule programmation est disponible. L’heure est celle de ton ordinateur. Akasia vérifie environ toutes les 30 secondes et produit au maximum un bilan par jour. Si tu relances Akasia après l’heure prévue le même jour, le bilan peut encore être produit. Les jours passés ne sont pas rattrapés. Aucune notification système n’est envoyée.

Le bilan utilise les données locales sans modèle IA. Il récapitule la progression par projet, les tâches ouvertes en retard ou dues aujourd’hui et les noms des documents indexés ou réindexés sur les sept derniers jours, tous projets confondus. Chaque rubrique affiche jusqu’à 30 éléments.

Les dix derniers bilans programmés sont conservés en clair dans akasia.sqlite3. Ils restent consultables après suppression des éléments cités. **Effacer** puis **Confirmer la suppression** retire cet historique sans toucher aux projets.

## Déclencher un workflow n8n

Dans n8n, utilise un déclencheur Webhook acceptant POST. Pour tester, mets ton workflow en écoute puis colle son URL de test dans **Routines → n8n**. Pour un workflow actif, utilise son URL de production. Vérifie que le workflow ne déclenche pas d’action indésirable.

Exemple de données pour un test sans informations personnelles

```json
{"evenement":"test","projet":"Exemple"}
```

Tu peux aussi préparer un aperçu dans **Bilan**, passer à **n8n** puis choisir **Insérer le bilan affiché**. Cette commande remplace le JSON par un objet contenant le champ `bilan`. Relis les noms et titres, retire toute donnée sensible, puis clique sur **Déclencher le webhook** et vérifie la destination dans la fenêtre d’autorisation. Un succès HTTP indique que le serveur a répondu. Vérifie l’exécution dans n8n.

## Consulter et appeler un outil MCP

Dans **Routines → MCP**, saisis l’adresse HTTP du serveur puis clique sur **Découvrir** et confirme. Sélectionne un outil dans la première page renvoyée, ouvre **Schéma des paramètres** et saisis un objet JSON conforme. Clique sur **Exécuter l’outil** et autorise cette opération si tu en comprends les effets. Les descriptions proviennent du serveur. Traite-les comme des données externes.

Cette version prend en charge MCP 2025-06-18 sur HTTP avec réponses JSON ou événements SSE contenant un objet JSON par ligne de données. Elle ne gère pas stdio, OAuth, les en-têtes personnalisés ni la pagination du catalogue.

## Autorisations et limites

Chaque découverte et chaque action externe exigent une confirmation ponctuelle. Le planificateur ne contacte aucun serveur. Les adresses sont temporaires. Changer de connecteur efface les paramètres. Utilise uniquement des serveurs de confiance et protège les URL secrètes, visibles à l’écran. HTTPS est requis sauf sur localhost, 127.0.0.1 ou [::1]. Les redirections ne sont pas suivies. La limite est de 64 Kio par objet envoyé et de 512 Kio par réponse. Après un délai dépassé ou une réponse illisible, vérifie le serveur avant de réessayer pour éviter une double exécution.
