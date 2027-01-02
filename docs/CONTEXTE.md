# Mémoire du projet · Akasia Desktop 0.9.4 alpha

## Reprendre un projet

1. Dans **Projets**, sélectionne un projet. Ajoute des tâches et associe les notes, les documents et les échanges utiles.
2. Clique sur **Interroger**. Tu peux aussi saisir « Où en suis-je sur Scriptoria ? » dans **Chat IA → Conversation API**, puis cliquer sur **Projet**. Vérifie le projet proposé. Akasia présélectionne le nom trouvé dans le brouillon s’il est unique, ou le seul projet disponible. Le bouton d’envoi ordinaire reste celui du chat général.
3. Adapte la question puis clique sur **Rechercher**. La première ligne résume la progression. Les résultats suivants sont des extraits de tes sources. Les cinq premiers éléments disponibles sont cochés par défaut. Tu peux en retenir jusqu’à huit, bilan compris.
4. Clique sur **Vérifier avant envoi**. Contrôle les extraits numérotés et le fournisseur. Clique sur **Modifier les sources** pour revenir. Pour changer de modèle, ferme le panneau et règle le fournisseur dans Chat IA.
5. Clique sur **Envoyer à…** pour demander une synthèse. Le modèle reçoit la question et les titres et textes retenus, accompagnés de consignes de réponse. Il ne reçoit ni les pièces jointes du chat général ni ses huit derniers échanges. Si un extrait sélectionné a changé ou a disparu, relance la recherche.

La réponse est temporaire. Copie les passages utiles avant de fermer ou de modifier la sélection. Vérifie les citations en les comparant aux extraits numérotés. La fermeture ne supprime pas les données éventuellement conservées par le fournisseur choisi.

## Recherche locale

Le classement par défaut privilégie les mots communs à la question et aux sources, puis alterne les catégories à égalité. Les tâches urgentes arrivent d’abord parmi les tâches à égalité. Les résultats peuvent donc inclure des éléments sans mot commun. Les sessions CLI restent séparées.

Le traitement couvre jusqu’à 200 éléments de chaque catégorie, dont 200 passages documentaires, et les 6 000 premiers caractères de chaque texte, découpés par tranches de 1 000. Pour un échange, le titre reprend les 200 premiers caractères de la question. Au maximum 16 extraits sont affichés en plus du bilan. Utilise **Documents** pour chercher plus loin dans un fichier.

Pour classer les résultats par sens, démarre Ollama avec le modèle embeddinggemma installé localement. Pour installer ce modèle si nécessaire, lance `ollama pull embeddinggemma` dans ton terminal. Ce téléchargement séparé nécessite une connexion. Coche **Par sens · Ollama** puis clique sur **Rechercher**. La question et jusqu’à 48 extraits candidats sont envoyés à 127.0.0.1 sur le port 11434 avant la sélection finale. Akasia enregistre les vecteurs des extraits localement et les réutilise pour ce projet. Seuls la question et les extraits sans vecteur sont transmis à Ollama. Pour effacer les vecteurs, ouvre **Aujourd’hui → Réglages → Vider l’index**. Si le service est indisponible, décoche cette option et relance la recherche.

## Suggestions et bilan

Dans **Projets → Tâches**, la vue complète suggère une tâche en retard, due aujourd’hui, en cours ou à planifier. Clique dessus pour l’ouvrir dans le formulaire. L’enregistrement reste manuel.

Dans **Chat IA**, essaie « Chaque lundi à 9h30, fais-moi un bilan des projets » ou « Tous les jours à 18:00, prépare le résumé ». Clique sur **Préparer le bilan**. Vérifie le jour et l’heure avant de confirmer. Une phrase reconnue ouvre la proposition locale et ne part pas au modèle.

Seule la programmation du bilan global existant est prise en charge. La reconnaissance repose sur des formulations françaises simples. Les autres instructions de la phrase ne sont pas exécutées. Confirmer remplace l’horaire précédent. Tu peux le modifier ou le désactiver dans **Routines**. Le robot doit rester actif.
