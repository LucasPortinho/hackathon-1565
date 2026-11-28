// Validação de entrada com zod. Erro → HTTP 400 com as issues.
import type { z } from "zod";
import { HttpError } from "../services/errors.js";

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, "BAD_REQUEST", r.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "));
  return r.data;
}

export const isoDate = /^\d{4}-\d{2}-\d{2}$/;
