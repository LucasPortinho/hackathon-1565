// Ledger (receitas e despesas). Escrita só via applyDelta (do run) ou markPaid (do usuário).
import type { DespesaRegistrada, LedgerDelta, LedgerSnapshot, NotaRegistrada } from "../contracts/index.js";
import type { Repositories } from "../repositories/index.js";
import { notFound } from "./errors.js";

export class LedgerService {
  constructor(private readonly repos: Repositories) {}

  async snapshot(ano: number): Promise<LedgerSnapshot> {
    return { ano, notas: await this.repos.ledger.notas(), despesas: await this.repos.ledger.despesas() };
  }

  async list(ano: number) {
    const s = await this.snapshot(ano);
    return {
      ano,
      notas: s.notas.filter((n) => Number(n.dataEmissao.slice(0, 4)) === ano),
      despesas: s.despesas.filter((d) => Number(d.data.slice(0, 4)) === ano),
    };
  }

  async markPaid(id: string): Promise<NotaRegistrada> {
    const nota = await this.repos.ledger.findNota(id);
    if (!nota) throw notFound(`Nota não encontrada: ${id}`);
    await this.repos.ledger.setPago(id, true);
    return { ...nota, pago: true };
  }

  async applyDelta(delta: LedgerDelta): Promise<void> {
    await this.repos.ledger.insertNotas(delta.addNotas);
    await this.repos.ledger.insertDespesas(delta.addDespesas as DespesaRegistrada[]);
  }
}
