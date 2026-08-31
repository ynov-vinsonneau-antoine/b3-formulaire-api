import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { requireAuth, signToken } from "../lib/auth.js";
import { conflict, unauthorized } from "../lib/http.js";
import { checkEmail, checkPassword, checkUsername } from "../lib/validate.js";

export const authRouter = Router();

const publicUser = (user: { id: string; email: string; username: string }) => ({
  id: user.id,
  email: user.email,
  username: user.username,
});

/**
 * POST /auth/register  { email, username, password }
 *  201 { token, user }
 *  400 { error: { message, field } }   règle non respectée
 *  409 { error: { message, field: "email" } }   email déjà pris
 */
authRouter.post("/register", async (req, res, next) => {
  try {
    const email = checkEmail(req.body?.email);
    const username = checkUsername(req.body?.username);
    const password = checkPassword(req.body?.password);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw conflict("Cet email a déjà rejoint la guilde.", "email");

    const user = await prisma.user.create({
      data: { email, username, passwordHash: await bcrypt.hash(password, 10) },
    });

    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /auth/login  { email, password }
 *  200 { token, user }
 *  401 { error: { message } }   sans `field` : on ne dit pas lequel des deux est faux.
 */
authRouter.post("/login", async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    const user = await prisma.user.findUnique({ where: { email } });
    const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !valid) throw unauthorized("Email ou mot de passe incorrect.");

    res.json({ token: signToken(user.id), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

/** GET /auth/me → l'utilisateur du token. Sert à restaurer la session au rechargement. */
authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId! } });
    if (!user) throw unauthorized("Ce compte n'existe plus.");
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});
