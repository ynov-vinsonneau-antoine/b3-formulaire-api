import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../lib/auth.js";
import { conflict, forbidden, notFound } from "../lib/http.js";
import {
  checkDescription,
  checkDifficulty,
  checkReward,
  checkTags,
  checkTitle,
} from "../lib/validate.js";

export const tasksRouter = Router();

// Toutes les routes ci-dessous exigent un token.
tasksRouter.use(requireAuth);

/** Ce que l'API renvoie toujours avec une quête : l'auteur et celui qui l'a prise. */
const withPeople = {
  author: { select: { id: true, username: true } },
  claimedBy: { select: { id: true, username: true } },
} as const;

type TaskRow = {
  tags: string;
  author: { id: string; username: string };
  claimedBy: { id: string; username: string } | null;
};

/** En base les tags sont une chaîne JSON ; dehors, c'est un vrai string[]. */
const toApi = <T extends TaskRow>(task: T) => ({
  ...task,
  tags: JSON.parse(task.tags) as string[],
});

/**
 * GET /tasks?scope=board|mine|history&difficulty=EPIC&q=dragon
 *
 * Trois vues d'une même table, et c'est tout le sujet :
 *  - board   : les quêtes que personne n'a prises. Le tableau de la guilde.
 *  - mine    : celles que j'ai prises et pas encore validées. Par défaut.
 *  - history : celles que j'ai validées, la plus récente d'abord.
 *
 * `difficulty` et `q` se cumulent avec n'importe quel scope.
 */
tasksRouter.get("/", async (req, res, next) => {
  try {
    const { scope, difficulty, q } = req.query;

    const parScope =
      scope === "board"
        ? { claimedById: null, completedAt: null }
        : scope === "history"
          ? { claimedById: req.userId!, completedAt: { not: null } }
          : { claimedById: req.userId!, completedAt: null };

    const tasks = await prisma.task.findMany({
      where: {
        ...parScope,
        ...(typeof difficulty === "string" && difficulty ? { difficulty } : {}),
        ...(typeof q === "string" && q ? { title: { contains: q } } : {}),
      },
      include: withPeople,
      orderBy:
        scope === "history"
          ? { completedAt: "desc" }
          : { createdAt: "desc" },
    });

    res.json(tasks.map(toApi));
  } catch (error) {
    next(error);
  }
});

/** GET /tasks/:id — utile pour une page ouverte directement par son URL. */
tasksRouter.get("/:id", async (req, res, next) => {
  try {
    const task = await prisma.task.findUnique({
      where: { id: req.params.id },
      include: withPeople,
    });
    if (!task) throw notFound("Cette quête n'existe pas.");
    res.json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/**
 * POST /tasks — écrire une quête et l'afficher au tableau.
 *
 * On en est l'auteur, et personne ne l'a encore prise : elle part donc
 * directement sur le tableau de la guilde.
 */
tasksRouter.post("/", async (req, res, next) => {
  try {
    const task = await prisma.task.create({
      data: {
        title: checkTitle(req.body?.title),
        description: checkDescription(req.body?.description),
        difficulty: checkDifficulty(req.body?.difficulty),
        reward: checkReward(req.body?.reward),
        tags: JSON.stringify(checkTags(req.body?.tags)),
        authorId: req.userId!,
      },
      include: withPeople,
    });
    res.status(201).json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/** POST /tasks/:id/claim — prendre une quête au tableau. 409 si on s'est fait doubler. */
tasksRouter.post("/:id/claim", async (req, res, next) => {
  try {
    const existing = await prisma.task.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound("Cette quête n'existe pas.");
    if (existing.claimedById) {
      throw conflict("Un autre aventurier a déjà pris cette quête.");
    }

    const task = await prisma.task.update({
      where: { id: existing.id },
      data: { claimedById: req.userId! },
      include: withPeople,
    });
    res.json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/** POST /tasks/:id/complete — valider sa quête. Elle rejoint l'historique. */
tasksRouter.post("/:id/complete", async (req, res, next) => {
  try {
    const existing = await prisma.task.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound("Cette quête n'existe pas.");
    if (existing.claimedById !== req.userId!) {
      throw forbidden("On ne valide que les quêtes qu'on a prises.");
    }
    if (existing.completedAt) throw conflict("Cette quête est déjà validée.");

    const task = await prisma.task.update({
      where: { id: existing.id },
      data: { completedAt: new Date() },
      include: withPeople,
    });
    res.json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /tasks/:id — modification partielle, réservée à l'auteur.
 *
 * Et seulement tant que personne ne l'a prise : on ne change pas les règles
 * d'une quête qu'un autre est en train de faire.
 */
tasksRouter.patch("/:id", async (req, res, next) => {
  try {
    const existing = await prisma.task.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound("Cette quête n'existe pas.");
    if (existing.authorId !== req.userId!) {
      throw forbidden("Seul l'auteur d'une quête peut la modifier.");
    }
    if (existing.claimedById) {
      throw conflict("Un aventurier l'a déjà prise, elle n'est plus modifiable.");
    }

    const body = req.body ?? {};
    const task = await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...("title" in body ? { title: checkTitle(body.title) } : {}),
        ...("description" in body ? { description: checkDescription(body.description) } : {}),
        ...("difficulty" in body ? { difficulty: checkDifficulty(body.difficulty) } : {}),
        ...("reward" in body ? { reward: checkReward(body.reward) } : {}),
        ...("tags" in body ? { tags: JSON.stringify(checkTags(body.tags)) } : {}),
      },
      include: withPeople,
    });

    res.json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/** DELETE /tasks/:id — 204. Mêmes règles que la modification. */
tasksRouter.delete("/:id", async (req, res, next) => {
  try {
    const existing = await prisma.task.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound("Cette quête n'existe pas.");
    if (existing.authorId !== req.userId!) {
      throw forbidden("Seul l'auteur d'une quête peut la retirer.");
    }
    if (existing.claimedById) {
      throw conflict("Un aventurier l'a déjà prise, elle n'est plus retirable.");
    }

    await prisma.task.delete({ where: { id: existing.id } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
