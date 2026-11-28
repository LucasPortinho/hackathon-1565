// Repositórios de contas, sessões e conversas.
import { and, asc, desc, eq, gt, lt, sql } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { conversations, messages, sessions, users, usoDiario } from "../db/schema.js";

export type UserRow = typeof users.$inferSelect;
export type ConversationRow = typeof conversations.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;

export class UserRepo {
  constructor(private readonly db: AppDb) {}
  async byEmail(email: string): Promise<UserRow | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email));
    return row;
  }
  async byId(id: string): Promise<UserRow | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id));
    return row;
  }
  async insert(row: typeof users.$inferInsert): Promise<void> {
    await this.db.insert(users).values(row).onConflictDoNothing();
  }
  async setPrivacy(id: string, version: string, at: Date): Promise<void> {
    await this.db.update(users).set({ privacyVersion: version, privacyAcceptedAt: at }).where(eq(users.id, id));
  }
  /** Sessões e conversas (com mensagens) saem junto, pelas chaves estrangeiras. */
  async delete(id: string): Promise<void> { await this.db.delete(users).where(eq(users.id, id)); }
}

export class SessionRepo {
  constructor(private readonly db: AppDb) {}
  async insert(row: typeof sessions.$inferInsert): Promise<void> { await this.db.insert(sessions).values(row); }
  async active(id: string, now: Date): Promise<{ userId: string } | undefined> {
    const [row] = await this.db.select({ userId: sessions.userId }).from(sessions).where(and(eq(sessions.id, id), gt(sessions.expiresAt, now)));
    return row;
  }
  async delete(id: string): Promise<void> { await this.db.delete(sessions).where(eq(sessions.id, id)); }
  async deleteExpired(now: Date): Promise<number> {
    return (await this.db.delete(sessions).where(lt(sessions.expiresAt, now)).returning({ id: sessions.id })).length;
  }
}

export class ConversationRepo {
  constructor(private readonly db: AppDb) {}
  list(userId: string, limit = 100) {
    return this.db.select({ id: conversations.id, title: conversations.title, updatedAt: conversations.updatedAt })
      .from(conversations).where(eq(conversations.userId, userId)).orderBy(desc(conversations.updatedAt)).limit(limit);
  }
  /** Só devolve a conversa se for desta pessoa. */
  async get(userId: string, id: string): Promise<ConversationRow | undefined> {
    const [row] = await this.db.select().from(conversations).where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
    return row;
  }
  async insert(row: typeof conversations.$inferInsert): Promise<void> { await this.db.insert(conversations).values(row); }
  async touch(id: string): Promise<void> { await this.db.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, id)); }
  async delete(userId: string, id: string): Promise<void> {
    await this.db.delete(conversations).where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
  }
  async deleteAll(userId: string): Promise<void> { await this.db.delete(conversations).where(eq(conversations.userId, userId)); }
  /** Retenção: conversas sem atividade desde a data (as mensagens saem em cascata). */
  async purgeInactive(before: Date): Promise<number> {
    return (await this.db.delete(conversations).where(lt(conversations.updatedAt, before)).returning({ id: conversations.id })).length;
  }

  messages(conversationId: string): Promise<MessageRow[]> {
    return this.db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(asc(messages.createdAt), asc(messages.id));
  }
  async insertMessages(rows: (typeof messages.$inferInsert)[]): Promise<void> {
    if (rows.length) await this.db.insert(messages).values(rows);
  }
  async message(conversationId: string, id: string): Promise<MessageRow | undefined> {
    const [row] = await this.db.select().from(messages).where(and(eq(messages.id, id), eq(messages.conversationId, conversationId)));
    return row;
  }
  async setDecided(id: string, decided: Record<string, "done" | "skipped">): Promise<void> {
    await this.db.update(messages).set({ decided }).where(eq(messages.id, id));
  }
}

export class UsageRepo {
  constructor(private readonly db: AppDb) {}
  /** Soma uma chamada e devolve o total do dia, numa operação só (sem corrida entre instâncias). */
  async hit(userId: string, dia: string): Promise<number> {
    const [row] = await this.db.insert(usoDiario).values({ userId, dia, chamadas: 1 })
      .onConflictDoUpdate({ target: [usoDiario.userId, usoDiario.dia], set: { chamadas: sql`${usoDiario.chamadas} + 1` } })
      .returning({ chamadas: usoDiario.chamadas });
    return row.chamadas;
  }
  async purgeBefore(dia: string): Promise<void> { await this.db.delete(usoDiario).where(lt(usoDiario.dia, dia)); }
}
