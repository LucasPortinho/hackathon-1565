// Planos, assinaturas e uso mensal. Tudo por conta (userId), menos o catálogo de planos.
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { plans, subscriptions, usoMensal } from "../db/schema.js";

export type PlanRow = typeof plans.$inferSelect;
export type SubscriptionRow = typeof subscriptions.$inferSelect;

export class PlanRepo {
  constructor(private readonly db: AppDb) {}
  list(onlyActive = true): Promise<PlanRow[]> {
    const q = this.db.select().from(plans);
    return (onlyActive ? q.where(eq(plans.active, true)) : q).orderBy(asc(plans.sortOrder));
  }
  async get(id: string): Promise<PlanRow | undefined> {
    const [row] = await this.db.select().from(plans).where(eq(plans.id, id));
    return row;
  }
  /** Seed: grava ou atualiza o catálogo a partir do código. */
  async upsert(rows: (typeof plans.$inferInsert)[]): Promise<void> {
    for (const r of rows) await this.db.insert(plans).values(r).onConflictDoUpdate({ target: plans.id, set: { ...r, id: undefined } });
  }
}

export class SubscriptionRepo {
  constructor(private readonly db: AppDb) {}
  async active(userId: string): Promise<SubscriptionRow | undefined> {
    const [row] = await this.db.select().from(subscriptions).where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "ACTIVE")));
    return row;
  }
  history(userId: string): Promise<SubscriptionRow[]> {
    return this.db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).orderBy(desc(subscriptions.startedAt));
  }
  async cancelActive(userId: string, at: Date): Promise<void> {
    await this.db.update(subscriptions).set({ status: "CANCELED", canceledAt: at }).where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "ACTIVE")));
  }
  async insert(row: typeof subscriptions.$inferInsert): Promise<SubscriptionRow> {
    const [r] = await this.db.insert(subscriptions).values(row).returning();
    return r;
  }
  async setPeriodEnd(id: string, end: Date): Promise<void> {
    await this.db.update(subscriptions).set({ currentPeriodEnd: end }).where(eq(subscriptions.id, id));
  }
}

export class MonthlyUsageRepo {
  constructor(private readonly db: AppDb) {}
  async get(userId: string, mes: string, recurso: string): Promise<number> {
    const [row] = await this.db.select({ q: usoMensal.quantidade }).from(usoMensal)
      .where(and(eq(usoMensal.userId, userId), eq(usoMensal.mes, mes), eq(usoMensal.recurso, recurso)));
    return row?.q ?? 0;
  }
  async hit(userId: string, mes: string, recurso: string): Promise<number> {
    const [row] = await this.db.insert(usoMensal).values({ userId, mes, recurso, quantidade: 1 })
      .onConflictDoUpdate({ target: [usoMensal.userId, usoMensal.mes, usoMensal.recurso], set: { quantidade: sql`${usoMensal.quantidade} + 1` } })
      .returning({ q: usoMensal.quantidade });
    return row.q;
  }
  /** Devolve uma unidade reservada (a leitura falhou ou passou do limite). Nunca abaixo de zero. */
  async release(userId: string, mes: string, recurso: string): Promise<void> {
    await this.db.update(usoMensal).set({ quantidade: sql`greatest(${usoMensal.quantidade} - 1, 0)` })
      .where(and(eq(usoMensal.userId, userId), eq(usoMensal.mes, mes), eq(usoMensal.recurso, recurso)));
  }
}
