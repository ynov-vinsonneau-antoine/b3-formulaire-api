# Carnet de quêtes — l'API

Le serveur du TP **Formulaires et gestion d'état** (B2 · React & TypeScript).

Vous ne modifiez rien ici. Vous l'installez, vous le lancez, et vous le laissez
tourner dans un terminal à côté de votre front.

## Démarrer

```bash
npm install
npm run setup    # génère le client Prisma, crée la base, la remplit
npm run dev      # http://localhost:4000
```

Express 5, Prisma 6 et SQLite. La base est un fichier, `prisma/dev.db` : rien à
installer, pas de serveur de base de données, pas de Docker.

Deux comptes existent déjà, mot de passe **`quete2024`** :

| Email | Aventurier | Quêtes |
| --- | --- | --- |
| `aria@guilde.fr` | Aria | 5 |
| `bjorn@guilde.fr` | Bjorn | 1 |

Si vous avez tout cassé : `npm run reset` remet la base à zéro et la re-remplit.

## Les routes

Préfixe : `http://localhost:4000`

| Route | Corps attendu | Réponse |
| --- | --- | --- |
| `POST /auth/register` | `{ email, username, password }` | `201 { token, user }` |
| `POST /auth/login` | `{ email, password }` | `200 { token, user }` |
| `GET /auth/me` | — | `200 { user }` |
| `GET /tasks` | — | `200 Task[]` |
| `GET /tasks/:id` | — | `200 Task` |
| `POST /tasks` | `TaskInput` | `201 Task` |
| `POST /tasks/:id/claim` | — | `200 Task`, la quête est à vous |
| `POST /tasks/:id/complete` | — | `200 Task`, elle rejoint l'historique |
| `PATCH /tasks/:id` | `Partial<TaskInput>` | `200 Task` |
| `DELETE /tasks/:id` | — | `204`, sans corps |

Tout ce qui commence par `/tasks`, et `/auth/me`, exige l'en-tête :

```
Authorization: Bearer <token>
```

Sans lui, ou avec un token périmé : **401**.

## Les trois vues d'une quête

Une quête a un auteur, et parfois un aventurier qui l'a prise. `GET /tasks` en
donne trois lectures, avec `?scope=` :

| `scope` | Ce que ça renvoie |
| --- | --- |
| `board` | le tableau de la guilde : les quêtes que personne n'a prises |
| `mine` | celles que vous avez prises et pas encore validées. **Par défaut** |
| `history` | celles que vous avez validées, la plus récente d'abord |

Deux filtres se cumulent avec n'importe quel `scope` :
`?difficulty=EASY|NORMAL|HARD|EPIC` et `?q=dragon`.

## Une quête

```ts
type Task = {
  id: string;
  title: string;
  description: string | null;
  difficulty: "EASY" | "NORMAL" | "HARD" | "EPIC";
  reward: number;           // pièces d'or, 1 à 1000
  tags: string[];           // 5 au maximum
  author: { id: string; username: string };
  claimedBy: { id: string; username: string } | null;  // null = au tableau
  completedAt: string | null;                          // rempli = validée
  createdAt: string;
  updatedAt: string;
};
```

Il n'y a pas de booléen `done` : `completedAt` porte le drapeau **et** la date,
ce qui donne l'historique trié sans rien calculer.

L'état d'une quête se lit sur deux champs :

| `claimedBy` | `completedAt` | État |
| --- | --- | --- |
| `null` | `null` | au tableau, disponible |
| quelqu'un | `null` | en cours |
| quelqu'un | une date | validée |

## Ce qu'on envoie

```ts
type TaskInput = {
  title: string;        // obligatoire
  reward: number;       // obligatoire, entier, 1 à 1000
  description?: string; // facultatif
  difficulty?: "EASY" | "NORMAL" | "HARD" | "EPIC"; // NORMAL par défaut
  tags?: string[];      // [] par défaut
};
```

`POST /tasks` crée une quête dont **vous êtes l'auteur**, et qui part
directement au tableau : personne ne l'a prise, pas même vous.

`PATCH` et `DELETE` sont réservés à l'auteur, et **seulement tant que personne
ne l'a prise**. `PATCH` est partiel : seuls les champs envoyés sont modifiés.

**`claim` et `complete` n'ont pas de corps.** Ce sont deux `POST` vides :
l'identité vient du token, la quête vient de l'URL. Il n'y a rien à envoyer.

## Essayer sans le front

De quoi vérifier que l'API répond, avant même d'avoir écrit une ligne de React.

```bash
# 1. se connecter et récupérer un token
curl -X POST http://localhost:4000/auth/login   -H "Content-Type: application/json"   -d '{"email":"aria@guilde.fr","password":"quete2024"}'

# 2. le tableau de la guilde
curl "http://localhost:4000/tasks?scope=board"   -H "Authorization: Bearer VOTRE_TOKEN"

# 3. écrire une quête
curl -X POST http://localhost:4000/tasks   -H "Content-Type: application/json"   -H "Authorization: Bearer VOTRE_TOKEN"   -d '{"title":"Retrouver la lame perdue","reward":80,"difficulty":"HARD","tags":["foret"]}'

# 4. la prendre, puis la valider. Aucun corps.
curl -X POST http://localhost:4000/tasks/ID_DE_LA_QUETE/claim   -H "Authorization: Bearer VOTRE_TOKEN"

curl -X POST http://localhost:4000/tasks/ID_DE_LA_QUETE/complete   -H "Authorization: Bearer VOTRE_TOKEN"

# 5. l'historique, et vos pièces d'or
curl "http://localhost:4000/tasks?scope=history"   -H "Authorization: Bearer VOTRE_TOKEN"
```

Sous PowerShell, `curl` est un alias d'`Invoke-WebRequest` qui ne comprend pas
ces options : tapez `curl.exe` à la place, ou utilisez un client graphique.

## Les erreurs ont toutes la même forme

```jsonc
{ "error": { "message": "Trois caractères au minimum.", "field": "title" } }
```

`field` n'apparaît **que** si l'erreur vise un champ précis du formulaire. C'est
exactement ce qu'il faut pour écrire, côté front :

```ts
setError(error.field, { message: error.message });
```

| Statut | Quand | `field` |
| --- | --- | --- |
| `400` | une règle de validation n'est pas respectée | oui |
| `401` | pas de token, token périmé, ou mauvais identifiants | non |
| `403` | ce n'est pas votre quête : valider celle d'un autre, modifier celle que vous n'avez pas écrite | non |
| `404` | la quête n'existe pas | non |
| `409` | email déjà pris, quête déjà prise, quête déjà validée | `email` seulement |

Le `401` du login n'a **pas** de `field`, et c'est volontaire : on ne dit jamais
lequel des deux champs est faux. Cette erreur-là s'affiche au-dessus du
formulaire, pas sous un champ — `setError("root", ...)`.

## Les règles du serveur

Ce sont, mot pour mot, celles que vous devez écrire côté client. Un formulaire
correct ne doit jamais déclencher un `400`.

| Champ | Règle |
| --- | --- |
| `email` | obligatoire, forme d'email, unique |
| `username` | obligatoire, 3 à 20 caractères |
| `password` | obligatoire, 8 caractères minimum, au moins un chiffre |
| `title` | obligatoire, 3 à 80 caractères |
| `description` | facultatif, 500 caractères maximum |
| `difficulty` | `EASY`, `NORMAL`, `HARD` ou `EPIC` |
| `reward` | obligatoire, entier, de 1 à 1000 pièces d'or |
| `tags` | 5 maximum, 16 caractères chacun, sans doublon |

Valider côté client ne dispense pas de valider côté serveur : un `curl` bien
tourné ne passe par aucun de vos champs.

## Voir tourner les états de chargement

```bash
SLOW_MS=1200 npm run dev
```

Chaque requête attend 1,2 seconde. De quoi voir vivre `isSubmitting` et vos
écrans de chargement sans toucher au throttling du navigateur.

## Structure

```
back/
├── prisma/
│   ├── schema.prisma   User et Task
│   ├── migrations/     la migration initiale, déjà écrite
│   └── seed.ts         les deux comptes et leurs quêtes
└── src/
    ├── server.ts       middlewares, montage des routes, gestion des erreurs
    ├── lib/
    │   ├── prisma.ts   le client
    │   ├── http.ts     HttpError, et la forme des réponses d'erreur
    │   ├── auth.ts     signature du token, middleware requireAuth
    │   └── validate.ts toutes les règles ci-dessus
    └── routes/
        ├── auth.routes.ts
        └── tasks.routes.ts
```
