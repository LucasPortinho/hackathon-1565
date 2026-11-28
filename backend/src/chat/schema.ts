// Schema das ferramentas para a API da Anthropic com `strict: true`.
// O modo estrito garante que o input do tool_use segue o schema, mas aceita só um subconjunto de JSON Schema
// (sem minLength/maxLength, minimum/maximum, multipleOf, limites de array; todo objeto com additionalProperties: false).
// O que sai daqui só orienta a geração: o Zod da ferramenta continua validando tudo no servidor antes de executar.
import { z } from "zod";

const DROP = new Set([
  "$schema", "default", "minLength", "maxLength", "pattern", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum",
  "multipleOf", "minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties",
]);

function strictify(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(strictify);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (DROP.has(k)) continue;
    out[k === "oneOf" ? "anyOf" : k] = strictify(v);
  }
  if (out.type === "object") {
    out.additionalProperties = false;
    out.properties ??= {};
  }
  return out;
}

/** JSON Schema de entrada (o que o modelo envia), no subconjunto aceito pelo modo estrito. */
export function toStrictInputSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  return strictify(json) as Record<string, unknown>;
}

/** Quantos parâmetros opcionais o schema tem (propriedades fora de `required`, em qualquer nível). */
export function countOptional(node: unknown): number {
  if (Array.isArray(node)) return node.reduce((n, x) => n + countOptional(x), 0);
  if (!node || typeof node !== "object") return 0;
  const o = node as Record<string, unknown>;
  let n = 0;
  if (o.type === "object" && o.properties && typeof o.properties === "object") {
    const req = new Set(Array.isArray(o.required) ? (o.required as string[]) : []);
    n += Object.keys(o.properties).filter((k) => !req.has(k)).length;
  }
  for (const v of Object.values(o)) n += countOptional(v);
  return n;
}

/** Limite da API para o modo estrito: soma de parâmetros opcionais entre todas as ferramentas estritas. */
export const STRICT_OPTIONAL_LIMIT = 24;

/**
 * Mantém `strict: true` no maior número possível de ferramentas sem passar do limite de opcionais:
 * desliga o modo estrito primeiro nas que têm mais opcionais. Quem perde o estrito continua validado pelo Zod.
 */
export function fitStrictBudget<T extends { input_schema: Record<string, unknown>; strict?: boolean }>(tools: T[], limit = STRICT_OPTIONAL_LIMIT): T[] {
  const counts = tools.map((t) => countOptional(t.input_schema));
  let total = counts.reduce((a, b) => a + b, 0);
  const order = counts.map((c, i) => [c, i] as const).sort((a, b) => b[0] - a[0]);
  const relaxed = new Set<number>();
  for (const [c, i] of order) {
    if (total <= limit) break;
    if (c === 0) break;
    relaxed.add(i); total -= c;
  }
  return tools.map((t, i) => (relaxed.has(i) ? { ...t, strict: false } : t));
}
