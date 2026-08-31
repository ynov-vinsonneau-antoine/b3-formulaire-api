import { badRequest } from "./http.js";

/**
 * Les règles du serveur. Elles sont volontairement identiques à celles que les
 * étudiants doivent écrire côté client avec react-hook-form : un formulaire
 * correct ne doit JAMAIS déclencher un 400 ici.
 *
 * Le serveur reste la seule autorité — un curl bien tourné contourne le front.
 */

const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
export const DIFFICULTIES = ["EASY", "NORMAL", "HARD", "EPIC"] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

const asString = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export function checkEmail(value: unknown): string {
  const email = asString(value).toLowerCase();
  if (!email) throw badRequest("L'email est obligatoire.", "email");
  if (!EMAIL_PATTERN.test(email)) throw badRequest("Cet email n'a pas une forme valide.", "email");
  return email;
}

export function checkUsername(value: unknown): string {
  const username = asString(value);
  if (!username) throw badRequest("Le nom d'aventurier est obligatoire.", "username");
  if (username.length < 3) throw badRequest("Trois caractères au minimum.", "username");
  if (username.length > 20) throw badRequest("Vingt caractères au maximum.", "username");
  return username;
}

export function checkPassword(value: unknown): string {
  const password = typeof value === "string" ? value : "";
  if (!password) throw badRequest("Le mot de passe est obligatoire.", "password");
  if (password.length < 8) throw badRequest("Huit caractères au minimum.", "password");
  if (!/[0-9]/.test(password)) throw badRequest("Il faut au moins un chiffre.", "password");
  return password;
}

export function checkTitle(value: unknown): string {
  const title = asString(value);
  if (!title) throw badRequest("Une quête a besoin d'un titre.", "title");
  if (title.length < 3) throw badRequest("Trois caractères au minimum.", "title");
  if (title.length > 80) throw badRequest("Quatre-vingts caractères au maximum.", "title");
  return title;
}

export function checkDescription(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  const description = asString(value);
  if (description.length > 500) throw badRequest("Cinq cents caractères au maximum.", "description");
  return description || null;
}

export function checkDifficulty(value: unknown): Difficulty {
  if (value === undefined || value === null || value === "") return "NORMAL";
  const difficulty = asString(value).toUpperCase();
  if (!DIFFICULTIES.includes(difficulty as Difficulty)) {
    throw badRequest(`Difficulté inconnue. Attendu : ${DIFFICULTIES.join(", ")}.`, "difficulty");
  }
  return difficulty as Difficulty;
}

export function checkDueDate(value: unknown): Date | null {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value as string);
  if (Number.isNaN(date.getTime())) throw badRequest("Cette date est illisible.", "dueDate");

  // On compare au jour près : une échéance « aujourd'hui » reste acceptée.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date < today) throw badRequest("L'échéance ne peut pas être dans le passé.", "dueDate");
  return date;
}

export function checkTags(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw badRequest("Les tags doivent être un tableau.", "tags");
  if (value.length > 5) throw badRequest("Cinq tags au maximum.", "tags");

  const tags = value.map((tag) => asString(tag)).filter(Boolean);
  for (const tag of tags) {
    if (tag.length > 16) throw badRequest(`« ${tag} » dépasse seize caractères.`, "tags");
  }
  if (new Set(tags).size !== tags.length) throw badRequest("Deux tags identiques.", "tags");
  return tags;
}
