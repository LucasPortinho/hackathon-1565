// Repositórios de dados do negócio: perfil, notas (receitas), despesas e runs do agente. Tudo por conta (userId).
import { and, desc, eq, inArray, isNotNull, isNull, like, lt, ne } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { alertasDispensados, clientes, dasPagamentos, despesas, notas, profile, runs } from "../db/schema.js";
import type { DespesaRegistrada, MeiProfile, NotaRegistrada } from "../contracts/index.js";

export type RunRow = typeof runs.$inferSelect;
export type ClienteRow = typeof clientes.$inferSelect;
export type ClienteFields = Pick<ClienteRow, "nome" | "documento" | "tipo" | "telefone" | "email" | "observacao">;
export type RunInsert = typeof runs.$inferInsert;

/** Linha do banco sem a coluna de dono: o formato que o resto do código conhece. */
const noOwner = <T extends { userId?: string | null }>({ userId: _u, ...rest }: T) => rest;

export class ProfileRepo {
  constructor(private readonly db: AppDb) {}
  async get(userId: string): Promise<MeiProfile | undefined> {
    const [row] = await this.db.select().from(profile).where(eq(profile.id, userId));
    return row?.data;
  }
  async upsert(userId: string, data: MeiProfile): Promise<void> {
    await this.db.insert(profile).values({ id: userId, data }).onConflictDoUpdate({ target: profile.id, set: { data } });
  }
  async delete(userId: string): Promise<void> { await this.db.delete(profile).where(eq(profile.id, userId)); }
  /** O perfil único de antes das contas ("default") passa a ser desta conta, se ela ainda não tiver um. */
  async adoptLegacy(userId: string): Promise<void> {
    if (await this.get(userId)) return;
    await this.db.update(profile).set({ id: userId }).where(eq(profile.id, "default"));
  }
}

export class LedgerRepo {
  constructor(private readonly db: AppDb) {}
  async notas(userId: string): Promise<NotaRegistrada[]> {
    return (await this.db.select().from(notas).where(eq(notas.userId, userId))).map(noOwner) as NotaRegistrada[];
  }
  async despesas(userId: string): Promise<DespesaRegistrada[]> {
    return (await this.db.select().from(despesas).where(eq(despesas.userId, userId))).map(noOwner) as DespesaRegistrada[];
  }
  async findNota(userId: string, id: string): Promise<NotaRegistrada | undefined> {
    const [row] = await this.db.select().from(notas).where(and(eq(notas.id, id), eq(notas.userId, userId)));
    return row ? (noOwner(row) as NotaRegistrada) : undefined;
  }
  async setPago(userId: string, id: string, pago: boolean): Promise<void> {
    await this.db.update(notas).set({ pago }).where(and(eq(notas.id, id), eq(notas.userId, userId)));
  }
  async insertNotas(userId: string, rows: NotaRegistrada[]): Promise<void> {
    if (rows.length) await this.db.insert(notas).values(rows.map((r) => ({ ...r, userId }))).onConflictDoNothing();
  }
  async insertDespesas(userId: string, rows: DespesaRegistrada[]): Promise<void> {
    if (rows.length) await this.db.insert(despesas).values(rows.map((r) => ({ ...r, userId }))).onConflictDoNothing();
  }
  async clear(userId: string): Promise<void> {
    await this.db.delete(notas).where(eq(notas.userId, userId));
    await this.db.delete(despesas).where(eq(despesas.userId, userId));
  }
  /** Correção feita pela pessoa. Só os campos editáveis; o dono nunca muda. */
  async updateNota(userId: string, id: string, patch: Partial<Pick<NotaRegistrada, "valor" | "dataEmissao" | "tomadorNome" | "tomadorDoc" | "tomadorTipo" | "descricao" | "vencimento" | "cnae">>): Promise<boolean> {
    const rows = await this.db.update(notas).set(patch).where(and(eq(notas.id, id), eq(notas.userId, userId))).returning({ id: notas.id });
    return rows.length > 0;
  }
  async findDespesa(userId: string, id: string): Promise<DespesaRegistrada | undefined> {
    const [row] = await this.db.select().from(despesas).where(and(eq(despesas.id, id), eq(despesas.userId, userId)));
    return row ? (noOwner(row) as DespesaRegistrada) : undefined;
  }
  /** Notas de um cliente (por id), atualizadas juntas quando o cadastro muda o nome ou o documento. */
  async updateTomador(userId: string, ids: string[], patch: Pick<NotaRegistrada, "tomadorNome" | "tomadorDoc" | "tomadorTipo">): Promise<void> {
    if (ids.length) await this.db.update(notas).set(patch).where(and(eq(notas.userId, userId), inArray(notas.id, ids)));
  }
  async updateDespesa(userId: string, id: string, patch: Partial<Pick<DespesaRegistrada, "valor" | "data" | "fornecedorNome" | "fornecedorDoc" | "descricao">>): Promise<boolean> {
    const rows = await this.db.update(despesas).set(patch).where(and(eq(despesas.id, id), eq(despesas.userId, userId))).returning({ id: despesas.id });
    return rows.length > 0;
  }
  async deleteNota(userId: string, id: string): Promise<{ runId: string | null } | null> {
    const [row] = await this.db.delete(notas).where(and(eq(notas.id, id), eq(notas.userId, userId))).returning({ runId: notas.runId });
    return row ?? null;
  }
  async deleteDespesa(userId: string, id: string): Promise<{ runId: string | null } | null> {
    const [row] = await this.db.delete(despesas).where(and(eq(despesas.id, id), eq(despesas.userId, userId))).returning({ runId: despesas.runId });
    return row ?? null;
  }
  async deleteByRun(userId: string, runId: string): Promise<void> {
    await this.db.delete(notas).where(and(eq(notas.userId, userId), eq(notas.runId, runId)));
    await this.db.delete(despesas).where(and(eq(despesas.userId, userId), eq(despesas.runId, runId)));
  }
  /** Notas e despesas de antes das contas (sem dono) passam a ser desta conta. */
  async adoptOrphans(userId: string): Promise<void> {
    await this.db.update(notas).set({ userId }).where(isNull(notas.userId));
    await this.db.update(despesas).set({ userId }).where(isNull(despesas.userId));
  }
}

export class RunRepo {
  constructor(private readonly db: AppDb) {}
  async exists(id: string): Promise<boolean> {
    const [row] = await this.db.select({ id: runs.id }).from(runs).where(eq(runs.id, id));
    return !!row;
  }
  async insert(row: RunInsert & { userId: string }): Promise<void> { await this.db.insert(runs).values(row); }
  async get(userId: string, id: string): Promise<RunRow | undefined> {
    const [row] = await this.db.select().from(runs).where(and(eq(runs.id, id), eq(runs.userId, userId)));
    return row;
  }
  list(userId: string, limit: number): Promise<RunRow[]> {
    return this.db.select().from(runs).where(eq(runs.userId, userId)).orderBy(desc(runs.createdAt)).limit(limit);
  }
  async unmarkConfirmed(userId: string, id: string): Promise<void> {
    await this.db.update(runs).set({ confirmedAt: null }).where(and(eq(runs.id, id), eq(runs.userId, userId)));
  }
  /** Marca a confirmação só na primeira vez. */
  async markConfirmed(id: string): Promise<void> {
    await this.db.update(runs).set({ confirmedAt: new Date() }).where(and(eq(runs.id, id), isNull(runs.confirmedAt)));
  }
  all(userId: string): Promise<RunRow[]> { return this.db.select().from(runs).where(eq(runs.userId, userId)) as Promise<RunRow[]>; }
  async clear(userId: string): Promise<void> { await this.db.delete(runs).where(eq(runs.userId, userId)); }
  async adoptOrphans(userId: string): Promise<void> { await this.db.update(runs).set({ userId }).where(isNull(runs.userId)); }

  /** Run confirmado desta conta com o mesmo documento (hash), fora o próprio. */
  async confirmedWithHash(userId: string, hash: string, exceptId: string): Promise<string | null> {
    const [row] = await this.db.select({ id: runs.id }).from(runs)
      .where(and(eq(runs.userId, userId), eq(runs.inputHash, hash), isNotNull(runs.confirmedAt), ne(runs.id, exceptId))).limit(1);
    return row?.id ?? null;
  }
  async linkConversation(userId: string, ids: string[], conversationId: string): Promise<void> {
    if (ids.length) await this.db.update(runs).set({ conversationId }).where(and(eq(runs.userId, userId), inArray(runs.id, ids)));
  }
  /** Análises não confirmadas de uma conversa. As confirmadas ficam: sustentam registros do ledger. */
  async deleteUnconfirmedOfConversation(userId: string, conversationId: string): Promise<void> {
    await this.db.delete(runs).where(and(eq(runs.userId, userId), eq(runs.conversationId, conversationId), isNull(runs.confirmedAt)));
  }
  /** Retenção: análises nunca confirmadas, mais antigas que a data. Devolve quantas saíram. */
  async purgeUnconfirmed(before: Date): Promise<number> {
    const rows = await this.db.delete(runs).where(and(isNull(runs.confirmedAt), lt(runs.createdAt, before))).returning({ id: runs.id });
    return rows.length;
  }
}

export class DasRepo {
  constructor(private readonly db: AppDb) {}
  list(userId: string, ano: number) {
    return this.db.select({ competencia: dasPagamentos.competencia, pagoEm: dasPagamentos.pagoEm, valor: dasPagamentos.valor }).from(dasPagamentos)
      .where(and(eq(dasPagamentos.userId, userId), like(dasPagamentos.competencia, `${ano}-%`)));
  }
  async mark(userId: string, competencia: string, pagoEm: string, valor: number | null): Promise<void> {
    await this.db.insert(dasPagamentos).values({ userId, competencia, pagoEm, valor })
      .onConflictDoUpdate({ target: [dasPagamentos.userId, dasPagamentos.competencia], set: { pagoEm, valor } });
  }
  async unmark(userId: string, competencia: string): Promise<void> {
    await this.db.delete(dasPagamentos).where(and(eq(dasPagamentos.userId, userId), eq(dasPagamentos.competencia, competencia)));
  }
  all(userId: string) { return this.db.select().from(dasPagamentos).where(eq(dasPagamentos.userId, userId)); }
  /** Competência mais antiga com pagamento registrado (AAAA-MM), ou null. */
  async primeiraCompetencia(userId: string): Promise<string | null> {
    const rows = await this.db.select({ competencia: dasPagamentos.competencia }).from(dasPagamentos).where(eq(dasPagamentos.userId, userId));
    return rows.length ? rows.map((r) => r.competencia).sort()[0] : null;
  }
  async clear(userId: string): Promise<void> { await this.db.delete(dasPagamentos).where(eq(dasPagamentos.userId, userId)); }
}

export class AlertaRepo {
  constructor(private readonly db: AppDb) {}
  async dispensados(userId: string): Promise<Set<string>> {
    const rows = await this.db.select({ chave: alertasDispensados.chave }).from(alertasDispensados).where(eq(alertasDispensados.userId, userId));
    return new Set(rows.map((r) => r.chave));
  }
  async dismiss(userId: string, chave: string): Promise<void> {
    await this.db.insert(alertasDispensados).values({ userId, chave }).onConflictDoNothing();
  }
  async clear(userId: string): Promise<void> { await this.db.delete(alertasDispensados).where(eq(alertasDispensados.userId, userId)); }
}

/** Clientes cadastrados. Sempre filtrados pela conta. */
export class ClienteRepo {
  constructor(private readonly db: AppDb) {}
  list(userId: string): Promise<ClienteRow[]> {
    return this.db.select().from(clientes).where(eq(clientes.userId, userId)).orderBy(clientes.nome);
  }
  async get(userId: string, id: string): Promise<ClienteRow | undefined> {
    const [row] = await this.db.select().from(clientes).where(and(eq(clientes.id, id), eq(clientes.userId, userId)));
    return row;
  }
  async byDocumento(userId: string, documento: string): Promise<ClienteRow | undefined> {
    const [row] = await this.db.select().from(clientes).where(and(eq(clientes.userId, userId), eq(clientes.documento, documento)));
    return row;
  }
  async insert(userId: string, id: string, data: ClienteFields): Promise<ClienteRow> {
    const [row] = await this.db.insert(clientes).values({ id, userId, ...data }).returning();
    return row;
  }
  async update(userId: string, id: string, patch: Partial<ClienteFields>): Promise<ClienteRow | undefined> {
    const [row] = await this.db.update(clientes).set({ ...patch, updatedAt: new Date() }).where(and(eq(clientes.id, id), eq(clientes.userId, userId))).returning();
    return row;
  }
  async delete(userId: string, id: string): Promise<boolean> {
    const rows = await this.db.delete(clientes).where(and(eq(clientes.id, id), eq(clientes.userId, userId))).returning({ id: clientes.id });
    return rows.length > 0;
  }
  async clear(userId: string): Promise<void> { await this.db.delete(clientes).where(eq(clientes.userId, userId)); }
}
