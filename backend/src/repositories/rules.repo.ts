// Repositórios das tabelas de regras: CNAEs, termos vedados e fundamentos legais.
import { eq } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { cnaeRules, legalBasis, restrictedTerms } from "../db/schema.js";

export type CnaeRow = typeof cnaeRules.$inferSelect;
export type LegalRow = typeof legalBasis.$inferSelect;
export type TermRow = typeof restrictedTerms.$inferSelect;

export class CnaeRepo {
  constructor(private readonly db: AppDb) {}
  all(): Promise<CnaeRow[]> { return this.db.select().from(cnaeRules) as Promise<CnaeRow[]>; }
  async upsert(row: CnaeRow): Promise<void> {
    await this.db.insert(cnaeRules).values(row).onConflictDoUpdate({ target: cnaeRules.cnae, set: row });
  }
  async insertMissing(rows: CnaeRow[]): Promise<void> {
    if (rows.length) await this.db.insert(cnaeRules).values(rows).onConflictDoNothing();
  }
  async delete(cnae: string): Promise<void> { await this.db.delete(cnaeRules).where(eq(cnaeRules.cnae, cnae)); }
}

export class TermRepo {
  constructor(private readonly db: AppDb) {}
  all(): Promise<TermRow[]> { return this.db.select().from(restrictedTerms) as Promise<TermRow[]>; }
  async upsert(row: TermRow): Promise<void> {
    await this.db.insert(restrictedTerms).values(row).onConflictDoUpdate({ target: restrictedTerms.term, set: { active: row.active } });
  }
  async insertMissing(rows: TermRow[]): Promise<void> {
    if (rows.length) await this.db.insert(restrictedTerms).values(rows).onConflictDoNothing();
  }
}

export class LegalRepo {
  constructor(private readonly db: AppDb) {}
  all(): Promise<LegalRow[]> { return this.db.select().from(legalBasis) as Promise<LegalRow[]>; }
  async upsert(row: LegalRow): Promise<void> {
    await this.db.insert(legalBasis).values(row).onConflictDoUpdate({ target: legalBasis.id, set: row });
  }
  async insertMissing(rows: LegalRow[]): Promise<void> {
    if (rows.length) await this.db.insert(legalBasis).values(rows).onConflictDoNothing();
  }
}
