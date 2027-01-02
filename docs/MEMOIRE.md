# Mémoire personnelle · Akasia Desktop 0.9.2

## Première note

Ouvre **Mémoire**, saisis ton idée, puis clique sur **Enregistrer** ou utilise Ctrl+S (Cmd+S sur Mac) dans l’éditeur. Un titre vide reprend le début du texte. Tu peux ajouter des étiquettes comme « DevOps, Akasia » et épingler les notes à garder en tête de liste.

Utilise **+ Nouvelle note** pour passer à une autre idée. Le changement de note demande confirmation si tu as des modifications en cours. Un brouillon non enregistré est perdu quand tu quittes complètement l’application.

## Capturer en travaillant

- Sur le robot, survole le personnage, ouvre le crayon ou la dictée, vérifie le texte puis clique sur **Mémoriser**. Attends « Note enregistrée ». Le bouton **Ouvrir dans le chat** reste disponible pour préparer un message.
- Dans **Chat IA → Conversation API**, clique sur **Mémoriser** au-dessus d’un message terminé pour le copier en entier. Pour garder seulement quelques lignes, sélectionne-les dans un même message et choisis **Mémoriser l’extrait**.
- Les notes issues du chat indiquent leur provenance et leur modèle. Les sessions des agents CLI et le terminal restent séparés de la mémoire.

## Retrouver et corriger

La recherche porte sur une suite de caractères dans le titre, le texte ou les étiquettes. Par exemple, « deploiement » retrouve « Déploiement ». Les notes épinglées apparaissent en premier. La liste affiche trente résultats par page. Décoche **Épinglées uniquement** et efface la recherche pour retrouver la liste complète.

Clique sur une note pour lire son texte intégral, le corriger ou changer ses étiquettes. Enregistre les modifications. **Supprimer** demande une confirmation et enlève la note de la base locale. La version actuelle ne propose pas de corbeille.

## S’appuyer sur une note pour une question

1. Ouvre la note et relis-la. Clique sur **Joindre au chat**.
2. Le brouillon existant est conservé. Vérifie le fournisseur et le modèle sous **Conversation API**. Le bandeau indique le titre de la note et son destinataire. **Retirer** annule la pièce jointe.
3. Écris ta question, par exemple « À partir de ces décisions, prépare la liste des vérifications avant livraison ». Clique sur **Envoyer**.
4. Le titre et le texte de la note accompagnent cette demande. Une fois la réponse reçue, la pièce jointe est retirée. En cas d’erreur, vérifie le bandeau avant de réessayer.

Une seule note peut être jointe à la fois. Joindre une autre note remplace la précédente. Le chat peut utiliser une note avec un modèle local Ollama ou un fournisseur cloud. Une note enregistrée après modification ou supprimée depuis le panneau est détachée du brouillon. Une révision obsolète est refusée par le backend.

## Stockage et confidentialité

Les notes sont stockées en clair dans la table notes du fichier akasia.sqlite3 du répertoire de données de l’application. Les versions installée et portable utilisant le même identifiant et le même compte système peuvent partager cette base. Avant une mise à jour, quitte Akasia et sauvegarde le dossier de données. Le chemin habituel sous Windows est %APPDATA%\com.akasia.desktop.

La recherche et la capture fonctionnent hors ligne. Les notes restent distinctes de l’index de l’onglet Documents. Aucune synchronisation et aucune sélection automatique des notes. Les notes envoyées à un fournisseur cloud quittent la machine. Le chat conserve la question et la réponse localement. Une réponse peut reprendre du texte de la note et faire partie des huit échanges suivants. Supprimer la note laisse ces échanges et les éventuelles copies du fournisseur intacts. Effacer l’historique du chat conserve les notes enregistrées séparément.

Évite les secrets et les clés d’accès. Les limites de saisie sont de 4 000 caractères depuis le robot et 32 000 pour une note. Le modèle choisi peut avoir une limite de contexte plus basse.
