// Repositórios de contas, sessões e conversas.
import { and, asc, desc, eq, gt, ilike, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { anexos, conversations, messages, passwordResets, sessions, users, usoDiario } from "../db/schema.js";

export type UserRow = typeof users.$inferSelect;
export type ConversationRow = typeof conversations.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;

/** Colunas lidas sempre. onboarding_skipped_at fica de fora: é lida à parte e tolera banco sem a migração 0009. */
const USER_COLS = {
  id: users.id, email: users.email, nome: users.nome, passwordHash: users.passwordHash,
  privacyAcceptedAt: users.privacyAcceptedAt, privacyVersion: users.privacyVersion, createdAt: users.createdAt,
};
export type UserBase = Omit<UserRow, "onboardingSkippedAt">;

export class UserRepo {
  constructor(private readonly db: AppDb) {}
  async byEmail(email: string): Promise<UserBase | undefined> {
    const [row] = await this.db.select(USER_COLS).from(users).where(eq(users.email, email));
    return row;
  }
  async byId(id: string): Promise<UserBase | undefined> {
    const [row] = await this.db.select(USER_COLS).from(users).where(eq(users.id, id));
    return row;
  }
  /** Quando a pessoa pulou o passo do CNPJ. null = não pulou. Banco sem a coluna (antes da 0009): null. */
  async onboardingSkippedAt(id: string): Promise<Date | null> {
    try {
      const [row] = await this.db.select({ at: users.onboardingSkippedAt }).from(users).where(eq(users.id, id));
      return row?.at ?? null;
    } catch (err) {
      const e = err as { code?: string; cause?: { code?: string } };
      if (e.code === "42703" || e.cause?.code === "42703") return null;
      throw err;
    }
  }
  async skipOnboarding(id: string, at: Date): Promise<void> {
    await this.db.update(users).set({ onboardingSkippedAt: at }).where(eq(users.id, id));
  }
  async insert(row: typeof users.$inferInsert): Promise<void> {
    await this.db.insert(users).values(row).onConflictDoNothing();
  }
  async setPrivacy(id: string, version: string, at: Date): Promise<void> {
    await this.db.update(users).set({ privacyVersion: version, privacyAcceptedAt: at }).where(eq(users.id, id));
  }
  async setPassword(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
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
  /** Nova senha: todas as sessões abertas da conta caem. */
  async deleteForUser(userId: string): Promise<void> { await this.db.delete(sessions).where(eq(sessions.userId, userId)); }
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
  /** Conversas sem atividade desde a data (para a retenção apagar os arquivos delas antes). */
  inactive(before: Date) {
    return this.db.select({ id: conversations.id, userId: conversations.userId }).from(conversations).where(lt(conversations.updatedAt, before));
  }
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

export type AnexoRow = typeof anexos.$inferSelect;

export class AnexoRepo {
  constructor(private readonly db: AppDb) {}
  async insert(row: typeof anexos.$inferInsert): Promise<void> { await this.db.insert(anexos).values(row); }
  /** Só devolve o anexo se for desta pessoa. */
  async get(userId: string, id: string): Promise<AnexoRow | undefined> {
    const [row] = await this.db.select().from(anexos).where(and(eq(anexos.id, id), eq(anexos.userId, userId)));
    return row;
  }
  forConversation(conversationId: string): Promise<AnexoRow[]> {
    return this.db.select().from(anexos).where(eq(anexos.conversationId, conversationId)).orderBy(asc(anexos.createdAt));
  }
  list(userId: string): Promise<AnexoRow[]> {
    return this.db.select().from(anexos).where(eq(anexos.userId, userId)).orderBy(asc(anexos.createdAt));
  }
  /** Espaço usado pela conta, em bytes. */
  async usedBytes(userId: string): Promise<number> {
    const [row] = await this.db.select({ total: sql<string>`coalesce(sum(${anexos.tamanho}), 0)` }).from(anexos).where(eq(anexos.userId, userId));
    return Number(row?.total ?? 0);
  }
  /** Os que não foram salvos: saem junto com a conversa. Os salvos ficam (conversation_id vira null). */
  unsavedOfConversation(userId: string, conversationId: string): Promise<AnexoRow[]> {
    return this.db.select().from(anexos).where(and(eq(anexos.userId, userId), eq(anexos.conversationId, conversationId), eq(anexos.salvo, false)));
  }
  unsavedOfUser(userId: string): Promise<AnexoRow[]> {
    return this.db.select().from(anexos).where(and(eq(anexos.userId, userId), eq(anexos.salvo, false), eq(anexos.origem, "chat")));
  }
  async deleteByIds(userId: string, ids: string[]): Promise<void> {
    if (ids.length) await this.db.delete(anexos).where(and(eq(anexos.userId, userId), inArray(anexos.id, ids)));
  }
  async update(userId: string, id: string, patch: Partial<Pick<AnexoRow, "salvo" | "titulo" | "categoria" | "observacao">>): Promise<AnexoRow | undefined> {
    if (Object.keys(patch).length === 0) return this.get(userId, id);
    const [row] = await this.db.update(anexos).set(patch).where(and(eq(anexos.id, id), eq(anexos.userId, userId))).returning();
    return row;
  }
  async delete(userId: string, id: string): Promise<void> { await this.db.delete(anexos).where(and(eq(anexos.id, id), eq(anexos.userId, userId))); }
  /** Biblioteca: salvos (ou todos), com filtro por categoria e busca no título e no nome. Traz o título da conversa de origem. */
  async library(userId: string, o: { salvos: boolean; categoria?: string; q?: string; limit: number; offset: number }) {
    const conds = [eq(anexos.userId, userId)];
    if (o.salvos) conds.push(eq(anexos.salvo, true));
    if (o.categoria === "sem") conds.push(isNull(anexos.categoria));
    else if (o.categoria) conds.push(eq(anexos.categoria, o.categoria as AnexoRow["categoria"] & string));
    if (o.q) {
      const like = `%${o.q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
      conds.push(or(ilike(anexos.titulo, like), ilike(anexos.nome, like))!);
    }
    const where = and(...conds);
    const rows = await this.db.select({ a: anexos, conversationTitle: conversations.title }).from(anexos)
      .leftJoin(conversations, eq(conversations.id, anexos.conversationId)).where(where)
      .orderBy(desc(anexos.createdAt), desc(anexos.id)).limit(o.limit).offset(o.offset);
    const [t] = await this.db.select({ n: sql<string>`count(*)` }).from(anexos).where(where);
    return { rows, total: Number(t?.n ?? 0) };
  }
  async deleteAll(userId: string): Promise<void> { await this.db.delete(anexos).where(eq(anexos.userId, userId)); }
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
  /** Desfaz uma chamada contada (pedido recusado depois de contar). Nunca abaixo de zero. */
  async release(userId: string, dia: string): Promise<void> {
    await this.db.update(usoDiario).set({ chamadas: sql`greatest(${usoDiario.chamadas} - 1, 0)` }).where(and(eq(usoDiario.userId, userId), eq(usoDiario.dia, dia)));
  }
  async get(userId: string, dia: string): Promise<number> {
    const [row] = await this.db.select({ chamadas: usoDiario.chamadas }).from(usoDiario).where(and(eq(usoDiario.userId, userId), eq(usoDiario.dia, dia)));
    return row?.chamadas ?? 0;
  }
  async purgeBefore(dia: string): Promise<void> { await this.db.delete(usoDiario).where(lt(usoDiario.dia, dia)); }
}

export class PasswordResetRepo {
  constructor(private readonly db: AppDb) {}
  async insert(row: typeof passwordResets.$inferInsert): Promise<void> { await this.db.insert(passwordResets).values(row); }
  /** Marca como usado e devolve a conta, numa operação só: o mesmo link não serve duas vezes. */
  async consume(id: string, now: Date): Promise<string | null> {
    const [row] = await this.db.update(passwordResets).set({ usedAt: now })
      .where(and(eq(passwordResets.id, id), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, now)))
      .returning({ userId: passwordResets.userId });
    return row?.userId ?? null;
  }
  /** Um pedido novo invalida os anteriores ainda abertos. */
  async invalidateForUser(userId: string, now: Date): Promise<void> {
    await this.db.update(passwordResets).set({ usedAt: now }).where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));
  }
  async purgeExpired(now: Date): Promise<void> { await this.db.delete(passwordResets).where(lt(passwordResets.expiresAt, now)); }
}
