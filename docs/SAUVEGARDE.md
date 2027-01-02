# Sauvegarder la mémoire d’Akasia 0.9.9

Ouvre **Réglages → Sauvegarde et restauration** dans l’application de bureau. Tout le traitement se fait sur cet appareil.

## Première sauvegarde

1. Choisis **Créer une sauvegarde** et saisis deux fois une phrase secrète unique d’au moins 12 caractères. Conserve-la dans un gestionnaire de mots de passe. Akasia ne peut pas la récupérer.
2. Clique sur **Enregistrer sous…** et choisis un nouveau fichier avec l’extension .akasia. Un fichier existant ne sera jamais écrasé.
3. Choisis **Vérifier une archive sans restaurer**, saisis le mot de passe puis sélectionne ce fichier. Contrôle les nombres affichés. Conserve une copie vérifiée sur un autre support.

## Contenu

L’archive inclut les notes et étiquettes, les projets, les tâches et les liens, les échanges IA enregistrés et leurs références, les chemins et passages indexés des documents, le calendrier du bilan et les bilans conservés.

Sauvegarde séparément les documents originaux. Les clés API configurées, les préférences du robot et du terminal, les sessions et les modèles locaux sont exclus. Les textes enregistrés peuvent eux-mêmes contenir des secrets. Les vecteurs de recherche sont recalculés à la demande.

## Restaurer et revenir en arrière

1. Utilise uniquement une archive de confiance. Ferme les autres instances, termine les échanges IA, enregistre tes brouillons et ferme les terminaux.
2. Akasia refuse la restauration si une réponse IA, un terminal intégré ou un agent CLI intégré est actif. Une fois les sessions fermées, choisis **Restaurer une archive**, saisis son mot de passe et clique sur **Examiner avant restauration…**.
3. Vérifie les quantités et note le chemin de secours affiché. Annule en cas de doute. La confirmation remplace les données locales sans fusion et redémarre Akasia.
4. Si nécessaire, restaure le fichier avant-restauration-….akasia avec le même mot de passe que l’archive importée. Les copies de secours restent dans le sous-dossier backups des données d’application de com.akasia.desktop. Gère leur conservation manuellement.

Avant le remplacement, Akasia valide le contenu dans une base temporaire en mémoire. La copie de secours est créée sous verrou d’écriture et relue intégralement avant le remplacement. Si elle échoue, la restauration s’arrête. Le remplacement des lignes se fait dans une transaction SQLite. Les documents originaux ne sont jamais modifiés.

## Limites de cette version alpha

Le chiffrement protège les archives, y compris les copies de secours. La base SQLite active et les exports Markdown restent en clair. Le format AKASIA01 utilise AES-256-GCM avec PBKDF2-HMAC-SHA256 (600 000 itérations), un sel aléatoire de 16 octets et un nonce aléatoire de 12 octets par archive. La taille maximale du fichier est de 64 Mio. Cette limite vaut aussi pour la copie de secours. Les sauvegardes sont manuelles.

En 0.9.9, les routines supplémentaires et les bilans associés sont inclus. Les archives 0.9.8 restent lisibles ; l'inverse n'est pas garanti. Les profils IA/MCP et les secrets du coffre système sont hors sauvegarde.
