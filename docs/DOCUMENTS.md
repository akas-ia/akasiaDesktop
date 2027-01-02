# Documents et questions sur tes fichiers · Akasia 0.9.1 alpha

## Premier essai

1. Dans **Documents**, choisis **+ Fichiers** et sélectionne un guide technique. **+ Dossier** parcourt aussi les sous-dossiers. Vérifie le bilan et ouvre **Détails de l’import** si certains fichiers ont été ignorés.
2. Choisis un fichier pour le parcourir ou garde **Tous les documents**. Saisis une question qui contient des mots du guide, par exemple « Combien de temps dure la maintenance Kubernetes ? ». Clique sur **Rechercher**.
3. Lis les résultats classés par pertinence. Les trois premiers sont cochés par défaut. Décoche les extraits inutiles et sélectionne jusqu’à cinq passages, y compris sur plusieurs pages de résultats.
4. Clique sur **Préparer le chat**. Le texte de la recherche rejoint ton brouillon existant. Si tu as simplement parcouru un fichier, écris ta question dans le chat. Le bandeau indique le fournisseur et permet de revoir ou retirer les extraits. Vérifie aussi les éventuelles notes jointes.
5. Clique sur **Envoyer**. Ouvre les références sous la réponse pour comparer les affirmations aux passages réellement transmis. Un numéro dans le texte de la réponse est proposé par le modèle, qui peut se tromper ou omettre des citations.

**Préparer le chat** remplace une sélection documentaire déjà jointe. Après une réponse réussie, les extraits sont détachés. Si une requête échoue, vérifie le brouillon et les pièces jointes avant de réessayer.

## Ce qui est indexé

| Format | Contenu exploité |
| --- | --- |
| PDF | Texte extractible par page, sans OCR. Un scan, un PDF protégé et certaines polices peuvent empêcher la lecture. |
| DOCX | Paragraphes du corps du document, y compris le texte des tableaux. Les images, en-têtes et commentaires sont exclus. |
| TXT, MD, MARKDOWN, CSV | Texte UTF-8. Les lignes CSV restent du texte. |

L’import accepte jusqu’à 100 fichiers par lot et 12 Mio par fichier. Le texte extrait est limité à 3 Mio par document. Les PDF sont limités à 300 pages et le XML principal d’un DOCX à 12 Mio. Le parcours des dossiers s’arrête à 12 niveaux et 10 000 entrées examinées. Les liens symboliques, les éléments dont le nom commence par un point, les fichiers temporaires Word, node_modules, target et __pycache__ sont ignorés pendant le parcours. Privilégie des dossiers ciblés et des documents de confiance.

L’index local SQLite FTS5 classe les passages par pertinence lexicale avec BM25. Le moteur reconnaît les préfixes des mots de quatre caractères ou plus, ignore certains mots courants et retient jusqu’à 24 termes distincts. Il peut manquer un synonyme. Si la recherche ne donne rien, essaie les termes exacts du document ou sélectionne directement un passage. La recherche fonctionne hors ligne. Pour générer une réponse hors ligne, utilise un modèle local déjà installé dans Ollama.

## Mise à jour et suppression

Réimporte le fichier depuis le même chemin après une modification. Akasia remplace l’ancienne version une fois la nouvelle lecture réussie. En cas d’échec, l’ancienne version reste disponible. La suppression ou le déplacement d’un original ne met pas à jour l’index automatiquement.

Sélectionne le fichier puis **Retirer de l’index**, ou **Tous les documents → Vider l’index**. Confirme pour supprimer les passages de la base. Les originaux et les notes restent intacts. Après un retrait ou une réindexation, les références anciennes gardent leur libellé et signalent que le passage n’est plus disponible. Une sélection obsolète est refusée lors de l’envoi.

## Confidentialité

Le texte et les chemins sont stockés en clair dans akasia.sqlite3 sur cet appareil. Le sélecteur natif ouvre les fichiers autorisés. La recherche, la lecture et la préparation du brouillon ne déclenchent aucun envoi à un modèle.

À l’envoi, le fournisseur reçoit la question, les passages sélectionnés avec nom de fichier et repères, la note éventuellement jointe et jusqu’à huit échanges précédents. Akasia exclut le chemin d’accès de ces métadonnées. Le texte des fichiers peut lui-même contenir des chemins ou des secrets. Relis les passages avant de les partager.

L’historique conserve les questions, réponses et références. Une réponse peut reproduire des extraits et être réutilisée lors des échanges suivants. Pour retirer également les réponses et leurs références locales, efface le fil correspondant dans Chat IA. La suppression locale ne supprime pas les données déjà reçues par un fournisseur. Le terminal et les agents CLI ne reçoivent aucun extrait automatiquement.
