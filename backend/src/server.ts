// Boot: lê o .env, conecta no banco (Neon ou PGlite), migra (só com MIGRATE_ON_BOOT=1), faz seed idempotente e sobe a API.
import "dotenv/config";
import { createDb } from "./db/client.js";
import { seedDefaults } from "./db/seed.js";
import { createContainer } from "./container.js";
import { buildApp } from "./app.js";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL ausente. Use a connection string do Neon ou pglite:./.data (ver .env.example).");
  process.exit(1);
}

const handle = await createDb(url);
// Migração automática só com MIGRATE_ON_BOOT=1 (já aplicou migrações no Neon de produção sem querer). Use `npm run db:setup`.
if (process.env.MIGRATE_ON_BOOT === "1") await handle.migrate();
const container = createContainer(handle.db);
await seedDefaults(container.repos);
const port = Number(process.env.PORT ?? 3333);
const app = buildApp(container);
await app.listen({ port, host: "0.0.0.0" });
console.log(`Emprio backend em http://localhost:${port} (banco: ${handle.kind})`);

// Retenção (LGPD): no boot e a cada 24 h. Na hospedagem serverless, agende POST /api/admin/retencao.
const purge = () => container.services.account.purge()
  .then((r) => console.log("retenção:", JSON.stringify(r)))
  .catch((err) => console.error("retenção falhou:", err instanceof Error ? err.message : err));
void purge();
const timer = setInterval(purge, 86_400_000);
timer.unref();

// Desligamento limpo (SIGTERM do host em cada deploy): para de aceitar, termina pedidos em andamento e fecha o banco.
let stopping = false;
const shutdown = async (sinal: string) => {
  if (stopping) return;
  stopping = true;
  console.log(`${sinal}: encerrando...`);
  clearInterval(timer);
  setTimeout(() => process.exit(1), 10_000).unref();
  try { await app.close(); await handle.close(); } catch (err) { console.error("erro ao encerrar:", err); }
  process.exit(0);
};
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
