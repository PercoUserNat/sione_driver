# Kotoba

Jeu de lettres à deux : le creator écrit les questions et place les réponses, le joueur remplit le plateau.

Sans réglage, le site tourne en démo : tout reste dans le navigateur. Pour jouer sur deux appareils, il faut brancher Firebase (gratuit, sans carte bancaire).

## 1. Mettre en ligne sur GitHub

1. Crée un dépôt public sur GitHub.
2. « Add file », puis « Upload files » : glisse tout le contenu de ce dossier (`index.html` doit être à la racine).
3. « Settings », « Pages », « Deploy from a branch », branche `main`, dossier `/ (root)`, « Save ».
4. Après une à deux minutes, le site répond sur `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/`.

## 2. Brancher la base de données

1. Sur <https://console.firebase.google.com>, crée un projet. Google Analytics est inutile. Reste sur l'offre Spark.
2. **Authentication** : active « Email/Password », puis dans « Users » ajoute deux comptes avec les mots de passe de ton choix :
   - `joueur@motsdoux.example`
   - `createur@motsdoux.example`

   Ces adresses n'existent pas, c'est voulu. Sur le site, on tape seulement `joueur` ou `createur`.
3. **Firestore Database** : crée une base en mode production (région Europe). Dans l'onglet « Rules », remplace tout par le contenu de `firestore.rules`, puis « Publish ».
4. **Paramètres du projet**, « Vos applications », icône web `</>` : enregistre une application et copie l'objet `firebaseConfig`.
5. Dans `config.js`, remplace `firebase: null` par cet objet :

   ```js
   firebase: {
     apiKey: "…",
     authDomain: "…",
     projectId: "…",
     appId: "…"
   },
   ```
6. Envoie le `config.js` modifié sur GitHub. La mention « Mode démo » disparaît du site.

La clé `apiKey` peut être publique : ce sont les règles et les mots de passe qui protègent les données. Ne mets jamais les mots de passe dans le dépôt.

## 3. Changer les identifiants

- Mot de passe : bouton « Compte » sur le site, ou dans la console Firebase.
- Identifiant : change-le dans `config.js`, dans `firestore.rules`, et crée le compte correspondant dans Firebase.

## Ce qui est protégé

- Les réponses restent dans `drafts`, lisible par le creator seul. Le joueur reçoit des empreintes, et le message final est chiffré avec les réponses.
- Un mot très court peut quand même être deviné par quelqu'un qui testerait des milliers de mots avec un programme.
- La progression est écrite par l'appareil du joueur : un joueur qui sait programmer pourrait se déclarer gagnant.
- En mode démo, la connexion est un simple décor : elle ne protège rien.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `config.js` | Réglages, le seul à modifier |
| `style.css` | Couleurs et mise en page |
| `app.js` | Écrans |
| `game.js` | Règles, placement des mots, chiffrement |
| `store.js` | Connexion et base de données |
| `firestore.rules` | Droits d'accès à coller dans Firebase |
| `vendor/firebase.js` | Bibliothèque Firebase |
