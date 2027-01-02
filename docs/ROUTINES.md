# Routines · Akasia Desktop 0.9.9 alpha

Dans **Routines → Bilan**, le bilan initial existant est conservé. Clique sur **+ Routine**, donne-lui un nom, choisis une fréquence (quotidienne ou un jour de la semaine), une heure locale, puis active et enregistre. Tu peux conserver jusqu'à 50 routines, chacune avec sa propre planification. Une routine créée depuis le chat s'ajoute également aux précédentes.

Sélectionne une routine pour la modifier, la désactiver ou la supprimer (le bilan initial peut être désactivé). **Voir le bilan** affiche un aperçu sans créer d'historique ; **Exécuter maintenant** génère un bilan immédiatement, même si la routine est désactivée. Le robot vérifie les horaires environ toutes les 30 secondes tant qu'il tourne. Une routine programmée s'exécute au maximum une fois par jour ; les jours passés ne sont pas rattrapés.

Pour cette version, toutes les routines produisent un bilan local des projets, tâches en retard, échéances du jour et documents indexés depuis sept jours (30 éléments maximum par rubrique). Elles ne déclenchent pas de modèle IA, commande, MCP ou webhook automatiquement.

L'historique identifie la routine à l'origine de chaque bilan. Les dix derniers bilans initiaux et les cent derniers bilans des routines supplémentaires restent en clair dans SQLite ; supprimer une routine ne supprime pas ses anciens bilans. Le point orange signale un bilan non lu. Les routines et leurs bilans sont inclus dans la sauvegarde chiffrée.

## MCP · plusieurs serveurs

1. Ouvre **Routines → MCP**.
2. Clique sur **+ Serveur**, donne un nom et renseigne l'adresse, par exemple `https://mcp.example/mcp`.
3. Clique sur **Enregistrer le serveur** ; répète pour d'autres connexions (30 profils maximum).
4. Sélectionne un serveur, clique sur **Découvrir** puis autorise la requête.
5. Choisis l'outil, consulte son schéma, saisis un objet JSON et clique sur **Exécuter l'outil**. Vérifie la destination dans la fenêtre de confirmation native.

Le catalogue et les arguments sont réinitialisés à chaque changement de serveur ou d'adresse. Chaque opération ouvre une session MCP HTTP Streamable (version 2025-06-18) et exige une confirmation. Seuls les serveurs sans authentification applicative sont pris en charge pour l'instant ; pas de transport stdio, OAuth, ni de connexion automatique au chat. HTTPS ou HTTP sur la boucle locale uniquement. Les profils non secrets sont conservés dans le stockage local de l'application, séparément des sauvegardes SQLite.

## n8n

Dans n8n, configure un déclencheur Webhook acceptant POST. Dans **Routines → n8n**, saisis son URL de test ou de production et un objet JSON, par exemple `{"evenement":"test"}`. Tu peux insérer le bilan affiché préalablement avec **Insérer le bilan affiché**. Relis les données avant de confirmer l'opération. Les adresses n8n ne sont pas mémorisées. Les redirections HTTP ne sont pas suivies. La limite est de 64 Kio par objet envoyé et de 512 Kio par réponse. Après un délai dépassé, vérifie le serveur avant de réessayer.

## Plus tard

Types de routines personnalisés, authentification MCP, intégration contrôlée des outils au chat, puis architecture de plugins avec permissions explicites. Aucun plugin tiers exécuté automatiquement en 0.9.9.
