// Mesmo cliente (ou fornecedor), mesmo valor e mesma data: provável registro repetido. Puro.
import type { DespesaRegistrada, LedgerDelta, LedgerSnapshot } from "../contracts/index.js";
import { clientKey, normalizeName } from "./crm.js";

const supplierKey = (d: DespesaRegistrada) => d.fornecedorDoc ?? "nome:" + normalizeName(d.fornecedorNome);

/** Id do registro já existente que parece repetir algum item do delta, ou null. */
export function findDuplicate(ledger: LedgerSnapshot, delta: LedgerDelta): string | null {
  for (const nova of delta.addNotas) {
    const igual = ledger.notas.find((n) =>
      n.id !== nova.id && n.valor === nova.valor && n.dataEmissao === nova.dataEmissao && clientKey(n) === clientKey(nova));
    if (igual) return igual.id;
  }
  for (const nova of delta.addDespesas) {
    const igual = ledger.despesas.find((d) =>
      d.id !== nova.id && d.valor === nova.valor && d.data === nova.data && supplierKey(d) === supplierKey(nova));
    if (igual) return igual.id;
  }
  return null;
}
