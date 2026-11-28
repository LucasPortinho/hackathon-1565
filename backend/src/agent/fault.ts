// src/agent/fault.ts — Chaos Mode (FLOW-01 §6). Fica FORA do Harness: o Harness não sabe que existe chaos.
export function applyMathDrift(input: unknown): unknown | null {
  if (!input || typeof input !== "object") return null;
  const obj = structuredClone(input) as { itens?: { quantidade: number; valor_unitario: number; valor_total_item: number }[] };
  if (!Array.isArray(obj.itens) || obj.itens.length < 1) return null;
  const it = obj.itens[0];
  it.valor_total_item = round2(it.valor_total_item + 50);
  it.valor_unitario = round2(it.valor_total_item / it.quantidade);
  return obj;
}

const round2 = (x: number) => Math.round(x * 100) / 100;
