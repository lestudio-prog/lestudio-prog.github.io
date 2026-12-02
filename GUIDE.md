# Le Studio · site de programmation

**Adresse du site :** https://lestudio-prog.github.io/

Le code PIN décide de l'espace qui s'ouvre : adhérent ou coach.

## Côté adhérent

Barre du bas : **Jour · Semaine · Guide · Profil**.

- Les jours de la semaine restent en haut. On glisse le doigt à gauche ou à droite pour changer de jour.
- **Profil** : choisir son niveau (Foundation, Progress, Performance) et son profil HYROX. Le site n'affiche alors que la variante de son niveau et marque « Pour toi » les séances conseillées.
- La pastille **S6/12** ouvre le détail du cycle.
- **Partager sur WhatsApp** envoie la séance avec un lien direct. Le lien s'affiche avec une carte aux couleurs du studio.
- **Sur l'écran d'accueil** : Safari → Partager → « Sur l'écran d'accueil » (Chrome : menu ⋮ → « Ajouter à l'écran d'accueil »). Le site s'ouvre alors en plein écran avec l'icône « Le Studio ».

## Côté coach

Barre du bas : **Programmer · Méthode · Réglages · Aperçu**.

- **Programmer** : choisis le programme (HYROX / ATHX en haut) et le jour. Les séances du jour s'affichent en pastilles ; le **+** en crée une nouvelle.
- **Ajouter un bloc** ouvre la liste des types. Le menu **⋮** d'un bloc sert à le monter, le descendre, le dupliquer ou le supprimer.
- **Adapter par niveau** : 3 champs (vert, orange, rouge) sous chaque bloc.
- **Fiche coach** : objectif, intensité, sécurité… invisible pour les adhérents.
- **Visible / Brouillon** : prépare la semaine à l'avance sans la montrer.
- **Mot du coach** : champ sous le titre de chaque séance. Il s'affiche en haut de la séance pour les adhérents et part dans le message WhatsApp.
- La pastille du cycle, en haut, ouvre le **cadre de la semaine** (phase, objectifs).
- La barre **Enregistrer** apparaît dès qu'il y a une modification. Raccourci : Ctrl + S.
- **Mise en forme** : une ligne qui commence par `-` devient une puce ; une ligne qui finit par `:` passe en gras.
- **Aperçu** : voir le site comme un adhérent.

## Premiers pas

1. Entre le **code coach par défaut : 0000**.
2. **Réglages** :
   - change le **code adhérents** (1234 par défaut) et le **code coach** ;
   - règle le **cycle HYROX** (le lundi de la semaine 1).
3. **Envoyer lien + code** prépare le message WhatsApp pour le groupe.

## Où sont les choses

| Quoi | Où |
|---|---|
| Le site | Dépôt GitHub **lestudio-prog/lestudio-prog.github.io**, publié sur GitHub Pages |
| Séances, mots du coach, codes, cycle | Google Sheet **« Le Studio – Programmation (données du site) »** |
| Le script (et le guide coach, privé) | Projet Apps Script **« Le Studio - API programmation »** |

## Modifier

- **Textes du guide, niveaux, profils** : `contenu.js` sur GitHub (crayon ✏️ → Commit changes). En ligne en 1 à 2 minutes.
- **Nom, couleur, logo, programmes, types de séances** : `config.js`, même méthode.
- **Script ou guide coach** : script.google.com → modifier → enregistrer, puis **Déployer → Gérer les déploiements → ✏️ → Nouvelle version → Déployer**. L'adresse ne change pas.

## Questions fréquentes

**Le code a trop circulé ?** Change le code adhérents dans Réglages. Les téléphones restés sur l'ancien code voient « Le code a changé » et entrent le nouveau. Ça ne bloque personne.

**Code coach oublié ?** Google Sheet → onglet **Config**. La ligne `pins_anciens` garde les anciens codes : ne la supprime pas.

**30 adhérents en même temps ?** Aucun souci : la séance est lue sur le téléphone, le serveur n'est appelé qu'à l'ouverture. En cas de raté de Google, le site réessaie tout seul.

**Sécurité ?** Un verrou de porte, pas un coffre-fort. Le code est vérifié par Google, jamais écrit dans le site. 50 codes faux en 10 minutes bloquent les tentatives pendant 10 minutes. Le code du site est public, mais sans code ni donnée d'adhérent.

**Mode démo** : si `API_URL` est vide dans `config.js`, le site tourne avec des séances d'exemple (codes 1234 et 0000).
