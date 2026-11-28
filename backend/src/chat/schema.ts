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
