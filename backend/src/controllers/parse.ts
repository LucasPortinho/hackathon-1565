// Validação de entrada com zod. Erro → HTTP 400 com as issues.
import { z } from "zod";
import { HttpError } from "../services/errors.js";

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, "BAD_REQUEST", r.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "));
  return r.data;
}

/** AAAA-MM-DD de uma data que existe (recusa 2026-13-45 e 2026-02-30). */
export const dateString = z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), "data inválida (use AAAA-MM-DD)");
