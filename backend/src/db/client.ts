// Cliente do banco. DATABASE_URL:
//   postgres://... (Neon)       → driver HTTP serverless do Neon
//   pglite:memory | pglite:DIR  → PGlite local (testes e dev offline)
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { schema } from "./schema.js";

export type AppDb = PgDatabase<any, typeof schema>; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface DbHandle {
  db: AppDb;
  kind: "neon" | "pglite";
  migrate(): Promise<void>;
  close(): Promise<void>;
}

const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), "migrations");

export function createDb(url: string): DbHandle {
  if (url.startsWith("pglite:")) {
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
