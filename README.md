# ByMap – Mini console de modération (test PFE 2027, PRD-01)

Console web pour traiter les signalements de publications, avec un journal d'audit complet et des statistiques.

- **API** : Node.js, Express 5, MongoDB (Mongoose), JWT
- **Interface** : Angular 22 (TypeScript, composants standalone, signals)
- **Tests** : Jest + Supertest, sur une base MongoDB en mémoire (20 tests)

Toutes les données sont **synthétiques** : elles sont générées par le script de seed.

---

## Sommaire

1. [Démarrage rapide](#1-démarrage-rapide)
2. [Comptes de démonstration](#2-comptes-de-démonstration)
3. [Fonctionnalités](#3-fonctionnalités)
4. [Schéma des collections](#4-schéma-des-collections)
5. [API REST](#5-api-rest)
6. [Sécurité](#6-sécurité)
7. [Tests](#7-tests)
8. [Choix techniques](#8-choix-techniques)
9. [Hypothèses](#9-hypothèses)
10. [Limites connues et pistes d'amélioration](#10-limites-connues-et-pistes-damélioration)
11. [Usage de l'IA](#11-usage-de-lia)
12. [Structure du dépôt](#12-structure-du-dépôt)

---

## 1. Démarrage rapide

### Option A : Docker Compose (une commande)

Il faut Docker Desktop.

> ⚠️ Les fichiers Docker (`docker-compose.yml`, `api/Dockerfile`, `web/Dockerfile`, `web/nginx.conf`) sont fournis mais **n'ont pas pu être testés** : Docker n'était pas installé sur mon poste. Le mode démo (option B) et les tests automatisés ont été vérifiés.

```bash
cp .env.example .env        # puis remplir JWT_SECRET et les deux mots de passe
docker compose up --build
```

Ouvrez ensuite **http://localhost:8080**.

Au premier démarrage, l'API remplit la base avec les données de démonstration (`seed --if-empty`). La base est conservée dans un volume Docker. Pour repartir de zéro, lancez `docker compose down -v`.

### Option B : sans rien installer d'autre que Node.js (mode démo)

L'API démarre avec une base **MongoDB en mémoire**, déjà remplie. Les données sont perdues à l'arrêt.

Il faut **Node.js 22.22+ ou 24.15+**.

```bash
# Terminal 1 : l'API
cd api
cp .env.example .env        # remplir JWT_SECRET, SEED_ADMIN_PASSWORD, SEED_MODERATOR_PASSWORD
npm install
npm run demo                # API sur http://localhost:3000

# Terminal 2 : l'interface
cd web
npm install
npm start                   # http://localhost:4200 (le proxy transmet /api à :3000)
```

Au premier lancement, `mongodb-memory-server` télécharge un binaire MongoDB (plusieurs centaines de Mo).

### Option C : avec une base MongoDB locale

```bash
cd api
cp .env.example .env        # MONGODB_URI pointe vers votre MongoDB
npm install
npm run seed                # efface la base puis recrée les données de démonstration
npm run dev                 # API avec redémarrage automatique
```

Lancez ensuite l'interface comme dans l'option B.

### Lancer les tests

```bash
cd api
npm test
```

---

## 2. Comptes de démonstration

Le seed crée deux comptes d'équipe. Leurs mots de passe sont ceux que **vous** mettez dans `.env`, donc aucun mot de passe n'est écrit dans le dépôt :

| E-mail | Rôle | Mot de passe |
|---|---|---|
| `admin@bymap.test` | Administrateur | valeur de `SEED_ADMIN_PASSWORD` |
| `moderateur@bymap.test` | Modérateur | valeur de `SEED_MODERATOR_PASSWORD` |

Si ces variables sont vides, le seed génère des mots de passe aléatoires et les affiche dans la console.

Les 50 habitants (`habitant01@example.test`…) n'ont pas de mot de passe : ils ne peuvent pas se connecter à la console.

**Données générées** (graine fixe, donc toujours les mêmes) :
- 3 villes : Sidi Bouzid, Sfax, Tunis ;
- 10 zones ;
- 50 habitants ;
- 200 publications ;
- 60 signalements répartis sur 30 jours, avec les motifs spam, arnaque, contenu haineux et autre.

Environ la moitié des signalements sont déjà traités, avec les entrées correspondantes dans le journal. Les statistiques ont donc des données dès le départ.

---

## 3. Fonctionnalités

### File de modération (modérateur et administrateur)

- Filtres par **statut**, **motif** et **ville**, avec pagination et tri **du plus ancien au plus récent**.
- Le détail montre :
  - la publication, sa ville et sa zone ;
  - l'auteur, son statut et son nombre d'avertissements ;
  - le commentaire de la personne qui a signalé ;
  - les **autres signalements de la même publication**.
- **Décision en 3 clics** :
  1. choisir le signalement ;
  2. choisir l'action : le motif écrit est **pré-rempli et modifiable** ;
  3. confirmer.
- Après une décision, le signalement suivant s'ouvre automatiquement.
- Le bouton « Suspendre l'auteur » est désactivé pour un modérateur. L'API le refuse aussi (403).

### Journal d'audit (administrateur seulement)

- Chaque entrée indique qui, quoi, quand et le motif.
- Un bouton « Avant / après » montre les valeurs qui ont changé.
- Les entrées peuvent être filtrées : décisions ou connexions.
- Le journal est en **lecture seule** : aucune route ne permet de le modifier.

### Statistiques

- Chiffres clés : signalements reçus, traités et encore ouverts, et **délai moyen de traitement**.
- Graphique des signalements reçus et traités **par jour**.
- Tableau **par ville** : reçus, traités, délai moyen.
- Tableau **par jour et par ville**.
- Filtres : période (7, 30 ou 90 jours) et ville.
- Les jours sont calculés à l'**heure de Tunis**.

---

## 4. Schéma des collections

```
cities 1───* zones
  │
  └──* users ──1───* posts ──1───* reports
                                     │
auditlogs (référence users et posts, append-only)
```

### `cities`

| Champ | Type | Notes |
|---|---|---|
| `name` | String | unique |

### `zones`

| Champ | Type | Notes |
|---|---|---|
| `name` | String | |
| `city` | ObjectId → cities | indexé |

### `users`

Les habitants et l'équipe sont dans la même collection.

| Champ | Type | Notes |
|---|---|---|
| `name` | String | |
| `email` | String | unique, en minuscules |
| `passwordHash` | String | bcrypt, jamais renvoyé (`select: false`), uniquement pour l'équipe |
| `role` | `user` \| `moderator` \| `admin` | |
| `status` | `active` \| `suspended` | |
| `warningsCount` | Number | nombre d'avertissements reçus |
| `city` | ObjectId → cities | |
| `createdAt` | Date | |

### `posts`

| Champ | Type | Notes |
|---|---|---|
| `author` | ObjectId → users | indexé |
| `city`, `zone` | ObjectId | |
| `text` | String | 2000 caractères maximum |
| `status` | `published` \| `removed` | une publication retirée n'est **pas supprimée** |
| `createdAt` | Date | |

### `reports`

| Champ | Type | Notes |
|---|---|---|
| `post` | ObjectId → posts | indexé |
| `reporter` | ObjectId → users | |
| `city` | ObjectId → cities | **copie** de la ville de la publication, pour filtrer sans jointure |
| `reason` | `spam` \| `scam` \| `hate` \| `other` | |
| `comment` | String | facultatif |
| `status` | `open` \| `closed` | |
| `createdAt` | Date | |
| `decision` | sous-document | présent si le signalement est clos (voir ci-dessous) |

Le sous-document `decision` contient :
- `action` ;
- `motive` ;
- `decidedBy` (→ users) ;
- `decidedAt` ;
- `triggeredBy` (→ reports), le signalement depuis lequel la décision a été prise.

Index de `reports` : `{ status, createdAt }` et `{ city, status, createdAt }`. Ils correspondent aux requêtes de la file.

### `auditlogs`

| Champ | Type | Notes |
|---|---|---|
| `actor`, `actorName`, `actorRole` | | **qui**. Le nom et le rôle sont copiés au moment de l'action. |
| `action` | String | **quoi** : `auth.login`, `report.decision.remove_post`… |
| `targetType`, `targetId` | | la cible (`User`, `Post`) |
| `motive` | String | le motif écrit de la décision |
| `before`, `after` | Mixed | **état avant et après** : statut de la publication, statut et avertissements de l'auteur, signalements ouverts |
| `at` | Date | **quand** (`immutable`) |

---

## 5. API REST

Toutes les routes sauf `/api/health` et `/api/auth/login` demandent l'en-tête `Authorization: Bearer <jeton>`.

| Méthode | Route | Rôle | Description |
|---|---|---|---|
| POST | `/api/auth/login` | public | `{ email, password }` renvoie `{ token, user }`. La connexion est journalisée. |
| GET | `/api/auth/me` | équipe | Renvoie l'utilisateur connecté. |
| GET | `/api/cities` | équipe | Villes et zones, pour les filtres. |
| GET | `/api/reports` | équipe | `?status=open&reason=spam&city=<id>&page=1&limit=20`. Tri du plus ancien au plus récent. |
| GET | `/api/reports/:id` | équipe | Signalement avec sa publication et les autres signalements de la publication. |
| POST | `/api/reports/:id/decision` | équipe | `{ action, motive }`. `suspend_author` est réservé à l'admin. |
| GET | `/api/stats` | équipe | `?days=30&city=<id>`. Reçus et traités par jour et par ville, délai moyen. |
| GET | `/api/audit` | **admin** | `?page=1&action=report.decision`. Du plus récent au plus ancien. |

**Actions possibles :**
- `dismiss` : classer sans suite ;
- `remove_post` : retirer la publication ;
- `warn_author` : avertir l'auteur ;
- `suspend_author` : suspendre l'auteur.

**Codes d'erreur :**
- `400` : données invalides (motif trop court, filtre inconnu…) ;
- `401` : pas de jeton valide ;
- `403` : rôle insuffisant ;
- `404` : ressource ou route introuvable ;
- `409` : signalement déjà traité.

### Déroulement d'une décision

1. **Validation** de l'action, du motif (5 caractères minimum) et du rôle, **avant toute écriture**.
2. **Réservation atomique** du signalement avec `findOneAndUpdate({ _id, status: 'open' })`. Si deux modérateurs décident en même temps, un seul réussit et l'autre reçoit **409**.
3. **Effet** de l'action : la publication passe en `removed`, ou `warningsCount` augmente de 1 (`$inc`), ou l'auteur passe en `suspended`.
4. **Fermeture de tous les autres signalements ouverts** de la même publication, avec la même décision.
5. **Une entrée dans le journal**, avec l'état avant et après.

---

## 6. Sécurité

- **Mots de passe** hachés avec bcrypt. Le hash n'est jamais renvoyé par l'API.
- **JWT** signé avec `JWT_SECRET`, qui n'a pas de valeur par défaut : l'API refuse de démarrer sans lui. Le jeton expire après 8 h.
- **Le compte est relu en base à chaque requête** : un membre de l'équipe suspendu, ou dont le rôle change, perd l'accès tout de suite, même avec un jeton encore valide.
- **Rôles vérifiés par l'API** :
  - seul l'admin peut suspendre un compte et lire le journal ;
  - dans l'interface, les guards Angular et les boutons désactivés ne font que masquer : la vraie protection est côté API.
- **Journal en ajout seul :**
  - aucune route PUT, PATCH ou DELETE ;
  - le modèle Mongoose refuse aussi toute modification ou suppression (hooks `pre` sur `updateOne`, `deleteMany`, `save` d'un document existant…).
- **Validation des entrées :**
  - les filtres sont comparés à des listes de valeurs autorisées ;
  - les identifiants sont vérifiés ;
  - l'e-mail et le mot de passe doivent être des chaînes, ce qui bloque l'injection NoSQL du type `{"$ne": null}` ;
  - le filtre du journal est nettoyé avant de servir dans une expression régulière.
- **Connexion :** même message pour un compte inexistant et pour un mauvais mot de passe. Les essais sont limités à 20 par période de 15 minutes (`express-rate-limit`).
- **Divers :**
  - `helmet` ajoute des en-têtes HTTP de sécurité ;
  - CORS est limité à l'origine de l'interface ;
  - le corps des requêtes est limité à 100 ko ;
  - les erreurs 500 renvoient un message générique, sans détail technique.
- **Secrets :** seuls `.env.example` (vide) sont publiés. Les fichiers `.env` sont dans `.gitignore`.

---

## 7. Tests

`npm test` dans `api/` lance **20 tests** Jest + Supertest. Chaque fichier démarre sa propre base MongoDB en mémoire, et un petit jeu de données **connu** est recréé avant chaque test.

| Fichier | Ce qui est vérifié |
|---|---|
| `auth.test.js` | Connexion réussie et journalisée ; mauvais mot de passe : 401 ; un habitant ne peut pas se connecter ; requête sans jeton : 401 |
| `reports.test.js` | Filtre ville, tri et pagination ; filtre motif ; filtre inconnu : 400 ; détail avec les signalements liés ; décision sans motif : 400 ; **retrait de la publication qui clôt tous ses signalements**, avec vérification du journal avant/après ; avertissement ; double décision : 409 ; **permissions** : un modérateur qui suspend reçoit 403 sans aucun effet, un admin peut suspendre, un membre de l'équipe suspendu reçoit 401 |
| `audit.test.js` | Un modérateur qui lit le journal reçoit 403 ; l'admin le lit, du plus récent au plus ancien ; PUT, PATCH et DELETE donnent 404 ; le modèle refuse la modification et la suppression |
| `stats.test.js` | Reçus, traités, ouverts, délai moyen (environ 24 h) et répartition par ville |

---

## 8. Choix techniques

- **Express 5** : les erreurs des fonctions `async` sont transmises automatiquement au gestionnaire d'erreurs.
- **`createApp()` séparé de `listen()`** : les tests utilisent l'application sans ouvrir de port.
- **Une collection `users`** pour les habitants et l'équipe : c'est plus simple, et les rôles suffisent à les séparer.
- **Dénormalisation de `city` dans `reports`** : le filtre et l'index sont directs, sans `$lookup`. Une publication ne change pas de ville, donc la copie reste juste.
- **Décision copiée sur chaque signalement clos** : chaque signalement garde son histoire, et le délai de traitement se calcule simplement (`decidedAt - createdAt`).
- **Pas de suppression physique** : une publication retirée passe en `removed`. On garde une preuve et on peut revenir en arrière.
- **Agrégations MongoDB** pour les statistiques (`$group`, `$dateToString` avec `timezone: 'Africa/Tunis'`). Les jours sans signalement sont complétés côté interface.
- **Seed reproductible** : il utilise un générateur pseudo-aléatoire à graine (mulberry32) et suit la même règle de décision que l'API.
- **Interface Angular sans bibliothèque de composants** : seulement du CSS, pour rester léger.
  - Les *signals* gèrent l'état.
  - Un intercepteur HTTP ajoute le jeton.
  - Des guards protègent les routes, et les pages sont chargées à la demande (*lazy loading*).
  - En développement, un proxy (`proxy.conf.json`) transmet `/api` à l'API ; en Docker, c'est nginx qui le fait. Il n'y a donc pas de souci de CORS.
- **Motif pré-rempli** : un texte proposé selon l'action, modifiable. Cela permet une décision en 3 clics tout en gardant un motif écrit.

---

## 9. Hypothèses

- **Toute décision**, même « classer sans suite », porte sur la publication et **clôt tous ses signalements ouverts**.
- Un signalement qui arrive **après** une décision sur la même publication est un nouveau signalement ouvert.
- Seuls les **modérateurs et administrateurs** se connectent à la console. Les habitants n'ont pas de mot de passe dans ce test.
- Un **modérateur peut avertir** un auteur. Seule la **suspension** est réservée à l'administrateur.
- Le motif écrit doit faire au moins **5 caractères**, espaces retirés.
- Les connexions de l'équipe sont aussi journalisées, puisque « chaque action est journalisée ».
- « Par jour » veut dire par jour calendaire à l'heure de Tunis.
- Le délai de traitement est le temps entre la création du signalement et la décision qui l'a clos.

---

## 10. Limites connues et pistes d'amélioration

- **Pas de transaction MongoDB** : une décision fait plusieurs écritures. Si le serveur s'arrête au milieu, l'état peut rester partiel. La solution serait un replica set et une session avec `withTransaction`. L'étape critique, la réservation du signalement, est quand même atomique.
- **Journal modifiable avec un accès direct à la base** : la protection est dans l'API et dans Mongoose. En production, il faudrait un utilisateur MongoDB qui a seulement le droit `insert` sur `auditlogs`, ou un chaînage de hachages entre les entrées.
- **Jeton dans `localStorage`** côté interface : il est exposé en cas de faille XSS. Un cookie `httpOnly` avec une protection CSRF serait plus sûr. Il n'y a pas non plus de « refresh token » ni de révocation (atténué par la relecture du compte à chaque requête).
- **Pas de recherche texte ni de tri** autre que par date dans la file.
- **Pas de tests automatisés de l'interface Angular** : seule l'API est testée.
- **Statistiques calculées à chaque requête** : c'est suffisant pour ce volume. Pour beaucoup plus de données, il faudrait pré-calculer des agrégats par jour.
- **Pistes :** extension « campagne de notifications », GitHub Actions (lint, tests, build), annulation d'une décision, notes internes entre modérateurs, raccourcis clavier dans la file.

---

## 11. Usage de l'IA

J'ai utilisé l'assistant **Claude** (Anthropic) comme binôme de développement :

- **Génération du code** : Claude a écrit la première version de l'API (modèles, routes, sécurité), du script de seed, des tests Jest/Supertest, des composants Angular, des fichiers Docker et de ce README, à partir de mes demandes et du sujet.
- **Débogage** : Claude a lancé les tests et l'application, puis corrigé les problèmes rencontrés : chemin Windows trop long pour la base MongoDB en mémoire, valeur initiale des listes déroulantes, hauteur des barres du graphique.
- **Explications** : je lui ai demandé d'expliquer chaque étape et chaque fichier, en particulier `api/src/routes/reports.js` et `web/src/app/pages/moderation/moderation.ts` (réservation atomique de la décision, relecture du compte à chaque requête, agrégations MongoDB, signals Angular), pour pouvoir justifier ces choix.

**Mon travail** : lecture du sujet et choix des priorités (socle complet plutôt que les extensions), suivi et validation de chaque étape, compréhension du code et des choix techniques.

Je suis responsable de ce rendu et je peux expliquer chacun des choix décrits dans ce README.

---

## 12. Structure du dépôt

```
.
├── docker-compose.yml       MongoDB + API + interface (nginx)
├── .env.example             variables pour Docker Compose
├── api/
│   ├── src/
│   │   ├── app.js           création de l'application Express (routes, middlewares)
│   │   ├── server.js        connexion MongoDB + démarrage
│   │   ├── config.js        lecture du .env
│   │   ├── constants.js     valeurs autorisées (motifs, actions, rôles)
│   │   ├── models/          schémas Mongoose (City, Zone, User, Post, Report, AuditLog)
│   │   ├── routes/          auth, cities, reports, stats, audit
│   │   ├── middleware/      authentification / rôles, erreurs
│   │   ├── services/        audit.js (écriture du journal)
│   │   └── seed/            génération des données de démonstration
│   ├── scripts/             seed.js, demo.js (base en mémoire), passwords.js
│   ├── tests/               tests Jest + Supertest
│   └── Dockerfile
└── web/
    ├── src/app/
    │   ├── core/            services (API, auth), intercepteur, guards, types, libellés
    │   ├── layout/          barre de navigation
    │   └── pages/           login, moderation, audit, stats
    ├── proxy.conf.json      /api → localhost:3000 en développement
    ├── nginx.conf           /api → conteneur api en production
    └── Dockerfile
```

### Sources

- Documentation officielle d'[Express](https://expressjs.com/), de [Mongoose](https://mongoosejs.com/docs/), d'[Angular](https://angular.dev/) et de [MongoDB](https://www.mongodb.com/docs/manual/aggregation/) (agrégations, `$dateToString`).
- [mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server) pour les tests et le mode démo.
- Générateur pseudo-aléatoire mulberry32 (domaine public).
