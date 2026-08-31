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
| `PATCH /tasks/:id` | `Partial<TaskInput>` | `200 Task` |
| `DELETE /tasks/:id` | — | `204`, sans corps |

Tout ce qui commence par `/tasks`, et `/auth/me`, exige l'en-tête :

```
Authorization: Bearer <token>
```

Sans lui, ou avec un token périmé : **401**. Chacun ne voit que ses propres quêtes.

`GET /tasks` accepte trois filtres optionnels et cumulables :
`?status=todo|done`, `?difficulty=EASY|NORMAL|HARD|EPIC`, `?q=dragon`.

## Une quête

```ts
type Task = {
  id: string;
  title: string;
  description: string | null;
  difficulty: "EASY" | "NORMAL" | "HARD" | "EPIC";
  dueDate: string | null;   // ISO, ou null
  tags: string[];           // 5 au maximum
  done: boolean;
  createdAt: string;
  updatedAt: string;
  userId: string;
};
```

`PATCH` est **partiel** : seuls les champs présents dans le corps sont modifiés.
Cocher une quête, c'est `PATCH /tasks/:id` avec `{ "done": true }`, rien d'autre.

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
| `404` | la quête n'existe pas, ou n'est pas la vôtre | non |
| `409` | l'email est déjà pris à l'inscription | oui (`email`) |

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
| `dueDate` | facultatif, jamais dans le passé |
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
