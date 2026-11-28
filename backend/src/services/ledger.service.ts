// Ledger (receitas e despesas). Escrita via applyDelta (confirmação de um run) ou pela própria pessoa:
// lançamento manual, correção e exclusão.
import { randomBytes } from "node:crypto";
import type { DespesaRegistrada, LedgerDelta, LedgerSnapshot, NotaRegistrada } from "../contracts/index.js";
import type { Repositories } from "../repositories/index.js";
import { parseDocumento } from "../engines/crm.js";
import { findDuplicate } from "../engines/duplicates.js";
import { addDias } from "../engines/dates.js";
import type { ProfileService } from "./profile.service.js";
import type { ConfigService } from "./config.service.js";
import { HttpError, badRequest, notFound } from "./errors.js";

/** Nota lançada à mão (já emitida fora do Emprio). Valor em centavos. */
export interface NotaInput {
  dataEmissao: string;
  /** Cliente cadastrado: nome e documento saem do cadastro. Sem ele, tomadorNome é obrigatório. */
  clienteId?: string;
  tomadorNome?: string;
  tomadorDoc?: string | null;
  descricao: string;
  valor: number;
  /** Padrão: emissão + vencimentoPadraoDias. */
  vencimento?: string;
  /** Padrão: CNAE principal do perfil. */
  cnae?: string;
  pago?: boolean;
}

export interface DespesaInput {
  data: string;
  fornecedorNome: string;
  fornecedorDoc?: string | null;
  descricao: string;
  valor: number;
}

export type NotaPatch = Partial<Pick<NotaRegistrada, "valor" | "dataEmissao" | "tomadorNome" | "descricao" | "vencimento" | "cnae">> & { tomadorDoc?: string | null };
export type DespesaPatch = Partial<Pick<DespesaRegistrada, "valor" | "data" | "fornecedorNome" | "descricao">> & { fornecedorDoc?: string | null };

const newId = (p: string) => p + randomBytes(8).toString("hex");

function doc(raw: string | null | undefined) {
  const d = parseDocumento(raw);
  if (!d.ok) throw badRequest(d.erro);
  return d;
}

export class LedgerService {
  constructor(private readonly repos: Repositories, private readonly deps: { profile?: ProfileService; config?: ConfigService } = {}) {}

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

  /** Lança uma nota já emitida. Mesmo cliente, valor e data de outra nota: 409, a não ser que a pessoa insista. */
  async createNota(userId: string, input: NotaInput, opts: { permitirDuplicata?: boolean } = {}): Promise<NotaRegistrada> {
    let tomador: Pick<NotaRegistrada, "tomadorNome" | "tomadorDoc" | "tomadorTipo">;
    if (input.clienteId) {
      const c = await this.repos.clientes.get(userId, input.clienteId);
      if (!c) throw notFound("Cliente não encontrado.");
      tomador = { tomadorNome: c.nome, tomadorDoc: c.documento, tomadorTipo: c.tipo };
    } else {
      if (!input.tomadorNome?.trim()) throw badRequest("tomadorNome: informe o cliente.");
      const d = doc(input.tomadorDoc);
      tomador = { tomadorNome: input.tomadorNome.trim(), tomadorDoc: d.documento, tomadorTipo: d.tipo };
    }
    const vencimento = input.vencimento ?? addDias(input.dataEmissao, (await this.deps.config?.loadRules())?.params.vencimentoPadraoDias ?? 7);
    if (vencimento < input.dataEmissao) throw badRequest("vencimento: não pode ser antes da emissão.");
    const cnae = input.cnae ?? (this.deps.profile ? (await this.deps.profile.get(userId)).cnaePrincipal : "");
    if (!cnae) throw badRequest("cnae: informe a atividade da nota.");
    const nota: NotaRegistrada = {
      id: newId("n_"), runId: null, dataEmissao: input.dataEmissao, ...tomador,
      descricao: input.descricao.trim(), valor: input.valor, cnae, vencimento, pago: input.pago ?? false,
    };
    await this.assertNotDuplicate(userId, { addNotas: [nota], addDespesas: [] }, opts.permitirDuplicata);
    await this.repos.ledger.insertNotas(userId, [nota]);
    return nota;
  }

  async createDespesa(userId: string, input: DespesaInput, opts: { permitirDuplicata?: boolean } = {}): Promise<DespesaRegistrada> {
    const d = doc(input.fornecedorDoc);
    const despesa: DespesaRegistrada = {
      id: newId("d_"), runId: null, data: input.data, fornecedorNome: input.fornecedorNome.trim(), fornecedorDoc: d.documento,
      descricao: input.descricao.trim(), valor: input.valor,
    };
    await this.assertNotDuplicate(userId, { addNotas: [], addDespesas: [despesa] }, opts.permitirDuplicata);
    await this.repos.ledger.insertDespesas(userId, [despesa]);
    return despesa;
  }

  private async assertNotDuplicate(userId: string, delta: Pick<LedgerDelta, "addNotas" | "addDespesas">, permitir?: boolean) {
    if (permitir) return;
    const igual = findDuplicate(await this.snapshot(userId, 0), delta as LedgerDelta);
    if (igual) throw new HttpError(409, "POSSIBLE_DUPLICATE", "Já existe um registro igual (mesmo cliente, valor e data). Envie de novo com permitirDuplicata se for outro.");
  }

  async updateNota(userId: string, id: string, patch: NotaPatch): Promise<NotaRegistrada> {
    const atual = await this.repos.ledger.findNota(userId, id);
    if (!atual) throw notFound(`Nota não encontrada: ${id}`);
    const { tomadorDoc, ...rest } = patch;
    const set: Parameters<Repositories["ledger"]["updateNota"]>[2] = { ...rest };
    if (tomadorDoc !== undefined) {
      const d = doc(tomadorDoc);
      set.tomadorDoc = d.documento;
      set.tomadorTipo = d.tipo;
    }
    if ((set.vencimento ?? atual.vencimento) < (set.dataEmissao ?? atual.dataEmissao)) throw badRequest("vencimento: não pode ser antes da emissão.");
    await this.repos.ledger.updateNota(userId, id, set);
    return (await this.repos.ledger.findNota(userId, id))!;
  }

  async updateDespesa(userId: string, id: string, patch: DespesaPatch): Promise<DespesaRegistrada> {
    const { fornecedorDoc, ...rest } = patch;
    const set: Parameters<Repositories["ledger"]["updateDespesa"]>[2] = { ...rest };
    if (fornecedorDoc !== undefined) set.fornecedorDoc = doc(fornecedorDoc).documento;
    if (!(await this.repos.ledger.updateDespesa(userId, id, set))) throw notFound(`Despesa não encontrada: ${id}`);
    return (await this.repos.ledger.findDespesa(userId, id))!;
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
