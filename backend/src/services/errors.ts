export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, public readonly details?: Record<string, unknown>) {
    super(message);
  }
}
export const notFound = (msg: string) => new HttpError(404, "NOT_FOUND", msg);
export const badRequest = (msg: string) => new HttpError(400, "BAD_REQUEST", msg);

/** Postgres 42P01: a tabela não existe (banco ainda sem a migração). O Drizzle embrulha o erro do driver em "cause". */
export function isMissingTable(err: unknown, table: string): boolean {
  for (let e = err as { code?: string; message?: string; cause?: unknown } | undefined, i = 0; e && i < 4; e = e.cause as typeof e, i++) {
    if (e.code === "42P01" || new RegExp(`relation "${table}" does not exist`).test(e.message ?? "")) return true;
  }
  return false;
}

/** Postgres 23505 (violação de unicidade). Neon e PGlite embrulham o erro de formas diferentes: olha o código e a cadeia de "cause". */
export function isUniqueViolation(err: unknown): boolean {
  for (let e = err as { code?: string; cause?: unknown } | undefined, i = 0; e && i < 4; e = e.cause as typeof e, i++) {
    if (e.code === "23505") return true;
  }
  return false;
}
