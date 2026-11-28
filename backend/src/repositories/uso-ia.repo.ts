// Uso de IA por chamada ao modelo. Semana e mês saem de SUM sobre um intervalo de ocorreu_em.
import { and, eq, gt, gte, inArray, lt, sql } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { pacotesPerguntas, usoIa } from "../db/schema.js";

export type UsoIaRow = typeof usoIa.$inferSelect;
export type UsoIaInsert = typeof usoIa.$inferInsert;

/** Modelo das linhas de reserva: a pergunta conta na cota do mês, ou é uma pergunta extra do pacote. */
export type PerguntaTipo = "pergunta" | "pergunta_extra";

export interface Soma { creditos: number; tokens: number; turnos: number }

export class UsoIaRepo {
  constructor(private readonly db: AppDb) {}

  async insert(row: UsoIaInsert): Promise<void> { await this.db.insert(usoIa).values(row); }

  private range(userId: string, de: Date, ate: Date) {
    return and(eq(usoIa.userId, userId), gte(usoIa.ocorreuEm, de), lt(usoIa.ocorreuEm, ate));
  }

  /** Créditos, tokens e turnos (chat e documento, uma vez por ref_id; o título não é turno) no intervalo [de, ate). */
  async sum(userId: string, de: Date, ate: Date): Promise<Soma> {
    const [r] = await this.db.select({
      creditos: sql<number>`coalesce(sum(${usoIa.creditos}), 0)::int`,
      tokens: sql<number>`coalesce(sum(${usoIa.tokensIn} + ${usoIa.tokensOut} + ${usoIa.cacheWrite} + ${usoIa.cacheRead}), 0)::int`,
      turnos: sql<number>`count(distinct ${usoIa.refId}) filter (where ${usoIa.fonte} <> 'titulo')::int`,
    }).from(usoIa).where(this.range(userId, de, ate));
    return { creditos: r?.creditos ?? 0, tokens: r?.tokens ?? 0, turnos: r?.turnos ?? 0 };
  }

  async creditos(userId: string, de: Date, ate: Date): Promise<number> {
    const [r] = await this.db.select({ c: sql<number>`coalesce(sum(${usoIa.creditos}), 0)::int` }).from(usoIa).where(this.range(userId, de, ate));
    return r?.c ?? 0;
  }

  async porFonte(userId: string, de: Date, ate: Date): Promise<{ fonte: string; creditos: number }[]> {
    return this.db.select({ fonte: usoIa.fonte, creditos: sql<number>`coalesce(sum(${usoIa.creditos}), 0)::int` })
      .from(usoIa).where(this.range(userId, de, ate)).groupBy(usoIa.fonte);
  }

  /** Perguntas (linhas de reserva dos tipos dados) no intervalo [de, ate). */
  async perguntas(userId: string, de: Date, ate: Date, modelos: PerguntaTipo[]): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`count(*)::int` }).from(usoIa)
      .where(and(this.range(userId, de, ate), inArray(usoIa.modelo, modelos)));
    return r?.n ?? 0;
  }
  async removeReserva(id: string): Promise<void> { await this.db.delete(usoIa).where(eq(usoIa.id, id)); }

  /** Total por semana (segunda-feira de São Paulo, YYYY-MM-DD) no intervalo [de, ate): créditos e perguntas. */
  async porSemana(userId: string, de: Date, ate: Date): Promise<{ semana: string; creditos: number; perguntas: number }[]> {
    const semana = sql<string>`to_char(date_trunc('week', ${usoIa.ocorreuEm} at time zone 'America/Sao_Paulo'), 'YYYY-MM-DD')`;
    return this.db.select({ semana, creditos: sql<number>`coalesce(sum(${usoIa.creditos}), 0)::int`,
      perguntas: sql<number>`count(*) filter (where ${usoIa.modelo} in ('pergunta', 'pergunta_extra'))::int` })
      .from(usoIa).where(this.range(userId, de, ate)).groupBy(semana);
  }

  all(userId: string): Promise<UsoIaRow[]> {
    return this.db.select().from(usoIa).where(eq(usoIa.userId, userId)).orderBy(usoIa.ocorreuEm);
  }
  async clear(userId: string): Promise<void> { await this.db.delete(usoIa).where(eq(usoIa.userId, userId)); }
  async purgeBefore(antes: Date): Promise<void> { await this.db.delete(usoIa).where(lt(usoIa.ocorreuEm, antes)); }
}

export type PacoteRow = typeof pacotesPerguntas.$inferSelect;

export class PacoteRepo {
  constructor(private readonly db: AppDb) {}
  async insert(row: typeof pacotesPerguntas.$inferInsert): Promise<PacoteRow> {
    const [r] = await this.db.insert(pacotesPerguntas).values(row).returning();
    return r;
  }
  /** Perguntas extras compradas e ainda dentro da validade. */
  async validas(userId: string, agora: Date): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`coalesce(sum(${pacotesPerguntas.quantidade}), 0)::int` }).from(pacotesPerguntas)
      .where(and(eq(pacotesPerguntas.userId, userId), gt(pacotesPerguntas.expiraEm, agora)));
    return r?.n ?? 0;
  }
  all(userId: string): Promise<PacoteRow[]> {
    return this.db.select().from(pacotesPerguntas).where(eq(pacotesPerguntas.userId, userId)).orderBy(pacotesPerguntas.compradoEm);
  }
  async clear(userId: string): Promise<void> { await this.db.delete(pacotesPerguntas).where(eq(pacotesPerguntas.userId, userId)); }
}
