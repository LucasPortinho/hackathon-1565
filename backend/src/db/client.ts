// Cliente do banco. DATABASE_URL:
//   postgres://... (Neon)       → driver HTTP serverless do Neon
//   pglite:memory | pglite:DIR  → PGlite local (testes e dev offline)
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import { schema } from "./schema.js";

export type AppDb = PgDatabase<any, typeof schema>; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface DbHandle {
  db: AppDb;
  kind: "neon" | "pglite";
  migrate(): Promise<void>;
  close(): Promise<void>;
}

const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), "migrations");

/** PGlite só é carregado (import dinâmico) para URLs pglite:, para não entrar no pacote da função serverless. */
export async function createDb(url: string): Promise<DbHandle> {
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle: drizzlePglite } = await import("drizzle-orm/pglite");
    const { migrate: migratePglite } = await import("drizzle-orm/pglite/migrator");
    const dir = url.slice("pglite:".length);
    const client = new PGlite(dir === "memory" || dir === "" ? undefined : dir);
    const db = drizzlePglite(client, { schema });
    return {
      db: db as unknown as AppDb,
      kind: "pglite",
      migrate: () => migratePglite(db, { migrationsFolder }),
      close: () => client.close(),
    };
  }
  const sql = neon(url);
  const db = drizzleNeon(sql, { schema });
  return {
    db: db as unknown as AppDb,
    kind: "neon",
    migrate: () => migrateNeon(db, { migrationsFolder }),
    close: async () => {},
  };
}
