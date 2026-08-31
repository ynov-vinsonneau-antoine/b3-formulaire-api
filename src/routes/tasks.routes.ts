import { Router } from "express";
import type { Task } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../lib/auth.js";
import { notFound } from "../lib/http.js";
import {
  checkDescription,
  checkDifficulty,
  checkDueDate,
  checkTags,
  checkTitle,
} from "../lib/validate.js";

export const tasksRouter = Router();

// Toutes les routes ci-dessous exigent un token.
tasksRouter.use(requireAuth);

/** En base les tags sont une chaîne JSON ; dehors, c'est un vrai string[]. */
const toApi = (task: Task) => ({
  ...task,
  tags: JSON.parse(task.tags) as string[],
});

/**
 * GET /tasks?status=todo|done&difficulty=EPIC&q=dragon
 * Les filtres sont optionnels et cumulables. Un filtre inconnu est ignoré.
 */
tasksRouter.get("/", async (req, res, next) => {
  try {
    const { status, difficulty, q } = req.query;

    const tasks = await prisma.task.findMany({
      where: {
        userId: req.userId!,
        ...(status === "todo" ? { done: false } : {}),
        ...(status === "done" ? { done: true } : {}),
        ...(typeof difficulty === "string" && difficulty ? { difficulty } : {}),
        ...(typeof q === "string" && q ? { title: { contains: q } } : {}),
      },
      orderBy: [{ done: "asc" }, { createdAt: "desc" }],
    });

    res.json(tasks.map(toApi));
  } catch (error) {
    next(error);
  }
});

/** GET /tasks/:id — utile pour la page d'édition ouverte directement par son URL. */
tasksRouter.get("/:id", async (req, res, next) => {
  try {
    const task = await prisma.task.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!task) throw notFound("Cette quête n'existe pas dans ton carnet.");
    res.json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/** POST /tasks — 201 avec la quête créée, ou 400 { field } sur la première règle violée. */
tasksRouter.post("/", async (req, res, next) => {
  try {
    const task = await prisma.task.create({
      data: {
        title: checkTitle(req.body?.title),
        description: checkDescription(req.body?.description),
        difficulty: checkDifficulty(req.body?.difficulty),
        dueDate: checkDueDate(req.body?.dueDate),
        tags: JSON.stringify(checkTags(req.body?.tags)),
        done: req.body?.done === true,
        userId: req.userId!,
      },
    });
    res.status(201).json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /tasks/:id — modification partielle : seuls les champs envoyés sont touchés.
 * C'est ce qui permet à la case « accomplie » de n'envoyer que { done: true }.
 */
tasksRouter.patch("/:id", async (req, res, next) => {
  try {
    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!existing) throw notFound("Cette quête n'existe pas dans ton carnet.");

    const body = req.body ?? {};
    const task = await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...("title" in body ? { title: checkTitle(body.title) } : {}),
        ...("description" in body ? { description: checkDescription(body.description) } : {}),
        ...("difficulty" in body ? { difficulty: checkDifficulty(body.difficulty) } : {}),
        ...("dueDate" in body ? { dueDate: checkDueDate(body.dueDate) } : {}),
        ...("tags" in body ? { tags: JSON.stringify(checkTags(body.tags)) } : {}),
        ...("done" in body ? { done: body.done === true } : {}),
      },
    });

    res.json(toApi(task));
  } catch (error) {
    next(error);
  }
});

/** DELETE /tasks/:id — 204, sans corps. */
tasksRouter.delete("/:id", async (req, res, next) => {
  try {
    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!existing) throw notFound("Cette quête n'existe pas dans ton carnet.");

    await prisma.task.delete({ where: { id: existing.id } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
