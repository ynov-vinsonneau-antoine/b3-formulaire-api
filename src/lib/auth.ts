import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { unauthorized } from "./http.js";

const JWT_SECRET = process.env.JWT_SECRET ?? "carnet-de-quetes-secret-de-tp";
const TOKEN_TTL = "7d";

export type TokenPayload = { userId: string };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const signToken = (userId: string) =>
  jwt.sign({ userId } satisfies TokenPayload, JWT_SECRET, { expiresIn: TOKEN_TTL });

/**
 * Lit le header `Authorization: Bearer <token>`.
 * Pas de token, ou token périmé : 401. Le front doit alors renvoyer sur /connexion.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(unauthorized("Il faut être connecté pour accéder à ce carnet."));
  }

  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as TokenPayload;
    req.userId = payload.userId;
    next();
  } catch {
    next(unauthorized("Session expirée, reconnecte-toi."));
  }
}
