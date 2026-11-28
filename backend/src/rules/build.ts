// Monta o snapshot de regras e calcula o hash. Função pura: mesmas entradas, mesmo hash.
import { createHash } from "node:crypto";
import type { Rules, RulesInput } from "./types.js";

export function buildRules(input: RulesInput): Rules {
  const hash = createHash("sha256").update(stableStringify(input)).digest("hex").slice(0, 16);
  return { ...input, hash };
}

/** JSON com chaves ordenadas, para o hash não depender da ordem de inserção no banco. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(stableStringify).join(",") + "]";
  if (v && typeof v === "object") {
    return "{" + Object.keys(v as object).sort().map((k) => JSON.stringify(k) + ":" + stableStringify((v as Record<string, unknown>)[k])).join(",") + "}";
  }
  return JSON.stringify(v);
}
