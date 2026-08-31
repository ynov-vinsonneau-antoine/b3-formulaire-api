import express from "express";
import type { NextFunction, Request, Response } from "express";
import cors from "cors";
import { HttpError } from "./lib/http.js";
import { authRouter } from "./routes/auth.routes.js";
import { tasksRouter } from "./routes/tasks.routes.js";

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(cors());
app.use(express.json());

/**
 * Ralentisseur optionnel : `SLOW_MS=1200 npm run dev`.
 * Sert en cours à rendre visibles `isSubmitting` et les écrans de chargement,
 * sans dépendre du throttling du navigateur. Zéro par défaut.
 */
const SLOW_MS = Number(process.env.SLOW_MS ?? 0);
if (SLOW_MS > 0) {
  app.use((_req, _res, next) => setTimeout(next, SLOW_MS));
  console.log(`⏳  Mode lent activé : ${SLOW_MS} ms sur chaque requête`);
}

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/auth", authRouter);
app.use("/tasks", tasksRouter);

app.use((req, res) => {
  res.status(404).json({ error: { message: `Route inconnue : ${req.method} ${req.path}` } });
});

/**
 * Un seul endroit produit les réponses d'erreur, et elles ont toutes la même forme.
 * C'est ce contrat qui permet au front d'écrire un `setError` générique.
 */
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      error: { message: error.message, ...(error.field ? { field: error.field } : {}) },
    });
  }

  console.error(error);
  res.status(500).json({ error: { message: "Le serveur a trébuché." } });
});

app.listen(PORT, () => {
  console.log(`\n⚔️  API Carnet de quêtes  →  http://localhost:${PORT}`);
  console.log(`   Comptes de test : aria@guilde.fr / bjorn@guilde.fr  (mot de passe : quete2024)\n`);
});
