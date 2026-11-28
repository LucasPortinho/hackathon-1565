// Repositórios de dados do negócio: perfil, notas (receitas), despesas e runs do agente.
import { and, desc, eq, isNull } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { despesas, notas, profile, runs } from "../db/schema.js";
import type { DespesaRegistrada, MeiProfile, NotaRegistrada } from "../contracts/index.js";

export type RunRow = typeof runs.$inferSelect;
export type RunInsert = typeof runs.$inferInsert;

export class ProfileRepo {
  constructor(private readonly db: AppDb) {}
  async get(): Promise<MeiProfile | undefined> {
    const [row] = await this.db.select().from(profile).where(eq(profile.id, "default"));
    return row?.data;
  }
  async upsert(data: MeiProfile): Promise<void> {
    await this.db.insert(profile).values({ id: "default", data }).onConflictDoUpdate({ target: profile.id, set: { data } });
  }
}

export class LedgerRepo {
  constructor(private readonly db: AppDb) {}
  notas(): Promise<NotaRegistrada[]> { return this.db.select().from(notas) as Promise<NotaRegistrada[]>; }
  despesas(): Promise<DespesaRegistrada[]> { return this.db.select().from(despesas) as Promise<DespesaRegistrada[]>; }
  async findNota(id: string): Promise<NotaRegistrada | undefined> {
    const [row] = await this.db.select().from(notas).where(eq(notas.id, id));
    return row as NotaRegistrada | undefined;
  }
  async setPago(id: string, pago: boolean): Promise<void> {
    await this.db.update(notas).set({ pago }).where(eq(notas.id, id));
  }
  async insertNotas(rows: NotaRegistrada[]): Promise<void> {
    if (rows.length) await this.db.insert(notas).values(rows).onConflictDoNothing();
  }
  async insertDespesas(rows: DespesaRegistrada[]): Promise<void> {
    if (rows.length) await this.db.insert(despesas).values(rows).onConflictDoNothing();
  }
  async clear(): Promise<void> {
    await this.db.delete(notas);
    await this.db.delete(despesas);
  }
}

export class RunRepo {
  constructor(private readonly db: AppDb) {}
  async exists(id: string): Promise<boolean> {
    const [row] = await this.db.select({ id: runs.id }).from(runs).where(eq(runs.id, id));
    return !!row;
  }
  async insert(row: RunInsert): Promise<void> { await this.db.insert(runs).values(row); }
  async get(id: string): Promise<RunRow | undefined> {
    const [row] = await this.db.select().from(runs).where(eq(runs.id, id));
    return row;
  }
  list(limit: number): Promise<RunRow[]> {
    return this.db.select().from(runs).orderBy(desc(runs.createdAt)).limit(limit);
  }
  /** Marca a confirmação só na primeira vez. */
  async markConfirmed(id: string): Promise<void> {
    await this.db.update(runs).set({ confirmedAt: new Date() }).where(and(eq(runs.id, id), isNull(runs.confirmedAt)));
  }
  all(): Promise<RunRow[]> { return this.db.select().from(runs) as Promise<RunRow[]>; }
  async clear(): Promise<void> { await this.db.delete(runs); }
}
