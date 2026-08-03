# Gateway

Petit process Node.js qui aiguille les requêtes entre plusieurs apps selon le
nom de domaine (`Host` header). Sert à faire tourner `planif.aeleicards.ch` et
`kanji.aeleicards.ch` dans le **seul environnement Node.js** inclus par
l'offre d'hébergement Infomaniak actuelle (1/1 sites Node.js).

## Structure attendue sur le serveur

```
~/sites/gateway                     <- ce projet
~/sites/planif.aeleicards.ch        <- app Planification (repo travel_planning)
~/sites/kanji.aeleicards.ch         <- app Kanji
```

Chaque app doit exposer son traitement de requête via `src/handler.js`
(`module.exports = async function handleRequest(req, res) {...}`) sans faire
son propre `.listen()` — c'est ce gateway qui écoute sur l'unique port fourni
par Infomaniak et délègue à la bonne app.

## Déploiement (Manager Infomaniak)

1. Site Node.js existant (actuellement lié à `planif.aeleicards.ch`) →
   **Manage advanced settings** → onglet **Node.js**.
2. Section **Domaines** : ajouter `kanji.aeleicards.ch` comme domaine lié
   (alias) au même site.
3. Changer le **Dossier d'exécution** pour `~/sites/gateway` et la
   **Commande de démarrage** pour `npm start`.
4. Le port d'écoute Infomaniak est fourni via la variable d'environnement
   `PORT` — ne pas le coder en dur (voir `index.js`).
5. Redémarrer l'environnement Node.js depuis le Manager.
6. Vérifier que `planif.aeleicards.ch` et `kanji.aeleicards.ch` servent bien
   chacun leur app, et que le certificat SSL couvre les deux domaines.

## Ajouter une app plus tard

Ajouter une entrée dans le tableau `ROUTES` de `index.js` (`match` sur le
préfixe de domaine, `load` qui pointe vers le `src/handler.js` de la
nouvelle app, en dossier frère de celui-ci).

**Variables d'environnement** : toutes les apps partagent le même
`process.env` (même process Node). `dotenv` n'écrase jamais une variable
déjà définie, donc deux apps utilisant des noms génériques (`PORT`,
`DB_HOST`, `NODE_ENV`...) se marchent dessus silencieusement — la
deuxième app chargée hérite des valeurs de la première. Chaque app doit
préfixer toutes ses variables `.env` avec un identifiant unique (ex :
`KANJI_DB_HOST`, `KANJI_PORT` pour l'app Kanji). Vérifier qu'aucune
nouvelle app n'utilise un nom déjà pris par une autre avant de l'ajouter.

## Limite connue

Les apps partagent un seul process : un redémarrage de l'environnement
redémarre toutes les apps en même temps (pas de redémarrage indépendant).
Une erreur non rattrapée dans une app est interceptée par le gateway pour
ne pas faire tomber les autres, mais un crash dur du process (ex : boucle
bloquante) affecterait tout le monde.
