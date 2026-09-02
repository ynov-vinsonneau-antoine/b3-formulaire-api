/**
 * Toutes les erreurs de l'API ont la même forme :
 *
 *   { "error": { "message": "...", "field": "email" } }
 *
 * `field` n'est présent que si l'erreur concerne un champ précis du formulaire.
 * C'est ce qui permet au front de faire `setError(field, { message })`.
 */
export class HttpError extends Error {
  status: number;
  field?: string;

  constructor(status: number, message: string, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

export const badRequest = (message: string, field?: string) => new HttpError(400, message, field);
export const unauthorized = (message: string) => new HttpError(401, message);
export const forbidden = (message: string) => new HttpError(403, message);
export const notFound = (message: string) => new HttpError(404, message);
export const conflict = (message: string, field?: string) => new HttpError(409, message, field);
