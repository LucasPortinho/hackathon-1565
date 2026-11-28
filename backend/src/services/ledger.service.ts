// Ledger (receitas e despesas). Escrita via applyDelta (confirmação de um run) ou por correção da própria pessoa.
import type { DespesaRegistrada, LedgerDelta, LedgerSnapshot, NotaRegistrada } from "../contracts/index.js";
import type { Repositories } from "../repositories/index.js";
import { notFound } from "./errors.js";

export class LedgerService {
  constructor(private readonly repos: Repositories) {}

  async snapshot(userId: string, ano: number): Promise<LedgerSnapshot> {
    return { ano, notas: await this.repos.ledger.notas(userId), despesas: await this.repos.ledger.despesas(userId) };
  }

  async list(userId: string, ano: number) {
    const s = await this.snapshot(userId, ano);
    return {
      ano,
      notas: s.notas.filter((n) => Number(n.dataEmissao.slice(0, 4)) === ano),
      despesas: s.despesas.filter((d) => Number(d.data.slice(0, 4)) === ano),
    };
  }

  async markPaid(userId: string, id: string): Promise<NotaRegistrada> {
    const nota = await this.repos.ledger.findNota(userId, id);
    if (!nota) throw notFound(`Nota não encontrada: ${id}`);
    await this.repos.ledger.setPago(userId, id, true);
    return { ...nota, pago: true };
  }

  async setPaid(userId: string, id: string, pago: boolean): Promise<NotaRegistrada> {
    const nota = await this.repos.ledger.findNota(userId, id);
    if (!nota) throw notFound(`Nota não encontrada: ${id}`);
    await this.repos.ledger.setPago(userId, id, pago);
    return { ...nota, pago };
  }

  async updateNota(userId: string, id: string, patch: Parameters<Repositories["ledger"]["updateNota"]>[2]): Promise<NotaRegistrada> {
    if (!(await this.repos.ledger.updateNota(userId, id, patch))) throw notFound(`Nota não encontrada: ${id}`);
    return (await this.repos.ledger.findNota(userId, id))!;
  }

  async updateDespesa(userId: string, id: string, patch: Parameters<Repositories["ledger"]["updateDespesa"]>[2]): Promise<DespesaRegistrada> {
    if (!(await this.repos.ledger.updateDespesa(userId, id, patch))) throw notFound(`Despesa não encontrada: ${id}`);
    return (await this.repos.ledger.despesas(userId)).find((d) => d.id === id)!;
  }

  /** Exclui o registro. Se veio de uma análise, ela volta a "não confirmada" (dá para confirmar de novo). */
  async remove(userId: string, tipo: "nota" | "despesa", id: string): Promise<void> {
    const gone = tipo === "nota" ? await this.repos.ledger.deleteNota(userId, id) : await this.repos.ledger.deleteDespesa(userId, id);
    if (!gone) throw notFound(`${tipo === "nota" ? "Nota" : "Despesa"} não encontrada: ${id}`);
    if (gone.runId) await this.repos.runs.unmarkConfirmed(userId, gone.runId);
  }

  async applyDelta(userId: string, delta: LedgerDelta): Promise<void> {
    await this.repos.ledger.insertNotas(userId, delta.addNotas);
    await this.repos.ledger.insertDespesas(userId, delta.addDespesas as DespesaRegistrada[]);
  }
}
