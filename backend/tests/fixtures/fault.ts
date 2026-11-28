// Chaos (só nos testes): +R$ 50 no item 1 da 1ª extração, para provar que o Harness bloqueia e o modelo se corrige.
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

/** Gancho de teste para runAgent (deps.firstExtraction): aplica o drift e diz o que entra no trace. */
export const mathDriftHook = (input: unknown) => {
  const mutated = applyMathDrift(input);
  return mutated ? { input: mutated, title: "Chaos: +R$ 50,00 no item 1", message: "Injeção de falha de aritmética na 1ª extração (teste do Harness)." } : null;
};
