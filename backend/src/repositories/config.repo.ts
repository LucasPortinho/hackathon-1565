// Repositório: tabela `config` (chave/valor). Só SQL, sem regra de negócio.
import { eq } from "drizzle-orm";
import type { AppDb } from "../db/client.js";
import { config } from "../db/schema.js";

export interface ConfigRow { key: string; value: unknown; description: string | null }

export class ConfigRepo {
  constructor(private readonly db: AppDb) {}

  all(): Promise<ConfigRow[]> {
    return this.db.select().from(config) as Promise<ConfigRow[]>;
  }

  async get(key: string): Promise<unknown> {
    const [row] = await this.db.select().from(config).where(eq(config.key, key));
    return row?.value;
  }

  async upsert(key: string, value: unknown, description?: string): Promise<void> {
    await this.db.insert(config).values({ key, value, description: description ?? null })
      .onConflictDoUpdate({ target: config.key, set: { value, ...(description ? { description } : {}) } });
  }

  /** Só insere as chaves que faltam (seed idempotente: não sobrescreve edições do usuário). */
  async insertMissing(rows: { key: string; value: unknown; description: string }[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(config).values(rows).onConflictDoNothing();
  }
}
