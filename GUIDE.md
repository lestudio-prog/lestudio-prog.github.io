# Le Studio · site de programmation

**Adresse du site :** https://lestudio-prog.github.io/

Le site a deux espaces, et c'est le code PIN qui décide lequel s'ouvre.

- **Adhérents** : la programmation Spé HYROX / Spé ATHX au jour ou à la semaine, avec :
  - le cycle de 12 semaines (phase, semaine, skills du bloc) ;
  - les variantes par niveau (Foundation, Progress, Performance) ;
  - les séances conseillées selon leur profil (Runner, Strong, Hybrid) ;
  - le guide du studio ;
  - le partage sur WhatsApp.
- **Coachs** :
  - écrire les séances (plusieurs par jour, avec un type et un horaire) ;
  - adapter chaque bloc par niveau et remplir la fiche coach, qui reste invisible pour les adhérents ;
  - publier une séance ou la garder en brouillon, et la dupliquer ;
  - écrire le mot du coach ;
  - consulter le guide « Méthode » et le cadre de chaque semaine ;
  - régler le cycle et changer les codes.

## Où sont les choses

| Quoi | Où |
|---|---|
| Le site (pages, design, textes des guides) | Dépôt GitHub **lestudio-prog/lestudio-prog.github.io** (organisation gratuite rattachée au compte SoduFR), publié sur GitHub Pages |
| Les séances, mots du coach, codes PIN, début du cycle | Google Sheet **« Le Studio – Programmation (données du site) »**, dans le Drive du compte Google du studio |
| Le script qui relie les deux (et le guide coach, privé) | Projet Apps Script **« Le Studio - API programmation »** (script.google.com) |

Le guide coach n'est **pas** dans le dépôt public : le script ne l'envoie qu'après la saisie du code coach.

## Premiers pas (coach)

1. Ouvre le site et entre le **code coach par défaut : 0000**.
2. Va dans **Réglages** :
   - change le **code adhérents** (par défaut 1234) et le **code coach** ;
   - règle le **cycle HYROX** en choisissant le lundi de la semaine 1.
3. Le bouton **« Envoyer le lien + code sur WhatsApp »** prépare le message pour le groupe du studio.

## Au quotidien

- **Programmer** : choisis le programme puis le jour, et clique sur **« Nouvelle séance »**. Indique le type (Strength, Running Specific…), l'horaire et le titre, puis ajoute des blocs.
- **Par niveau** : sous chaque bloc, **« Adapter par niveau »** ouvre 3 champs (vert, orange, rouge). Chaque adhérent ne voit que son niveau s'il l'a choisi.
- **Fiche coach** (objectif, qualité, intensité, sécurité, indicateur) : visible uniquement par les coachs.
- **Brouillon** : décoche « Visible par les adhérents » pour préparer à l'avance.
- **Mise en forme** : une ligne qui commence par `-` devient une puce ; une ligne qui finit par `:` passe en gras.
- **Raccourci** : Ctrl + S pour enregistrer.
- **Aperçu** : l'icône œil, en haut, montre le site comme le voient les adhérents.

## Modifier les textes ou les réglages du site

Tout se fait sur GitHub, depuis le navigateur :

- `contenu.js` : textes du guide adhérents, niveaux, profils et cycle de 12 semaines ;
- `config.js` : nom, couleur, logo, programmes et types de séances.

Ouvre le fichier, clique sur le crayon ✏️, modifie, puis **Commit changes**. Le site se met à jour en 1 à 2 minutes.

Les séances, elles, ne demandent jamais de toucher à GitHub : elles vont directement dans le Google Sheet.

## Modifier le script ou le guide coach

1. Ouvre le projet **« Le Studio - API programmation »** sur script.google.com.
2. Modifie le code (le guide coach est en bas, dans `GUIDE_COACH`), puis enregistre.
3. Va dans **Déployer → Gérer les déploiements → ✏️ → Version : Nouvelle version → Déployer**. L'adresse du script ne change pas.

## Questions fréquentes

**Un client est parti, ou le code a trop circulé ?**
Change le code adhérents dans Réglages : tout le monde devra entrer le nouveau code.

**J'ai oublié le code coach.**
Ouvre le Google Sheet, onglet **Config** : les codes y sont écrits, et tu peux les modifier là.

**Où est le Google Sheet ?**
Dans le Drive du compte Google du studio, sous le nom « Le Studio – Programmation (données du site) ». Ne modifie pas l'onglet « Donnees » à la main.

**C'est sécurisé ?**
C'est un verrou de porte, pas un coffre-fort.
- Le code PIN est vérifié par Google : il n'apparaît pas dans le code du site.
- Après trop de codes faux, l'accès est bloqué 10 minutes.
- Le code du site est public (sur GitHub), mais il ne contient ni code PIN ni donnée d'adhérent.

**Mode démo** : en local, si `API_URL` est vide dans `config.js`, le site tourne avec des séances d'exemple (codes 1234 et 0000).
