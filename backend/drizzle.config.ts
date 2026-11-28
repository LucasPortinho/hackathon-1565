import { defineConfig } from "drizzle-kit";

// Só gera SQL de migração. A conexão é feita em runtime (src/db/client.ts).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
});
