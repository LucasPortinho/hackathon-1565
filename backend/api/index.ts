// Entrada serverless (Vercel, com "Root Directory" = backend). O app sobe uma vez por instância e é reaproveitado.
// Migração NÃO roda aqui: use `npm run db:setup` contra o banco. Seed só com SEED_ON_BOOT=1 (idempotente, uma vez por instância).
// Retenção (LGPD): sem timer aqui; agende POST /api/admin/retencao. Em produção o caminho principal é src/server.ts (npm start).
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { createDb } from "../src/db/client.js";
import { createContainer } from "../src/container.js";
import { buildApp } from "../src/app.js";
import { seedDefaults } from "../src/db/seed.js";

let booting: Promise<FastifyInstance> | undefined;

async function boot() {
  const url = process.env.DATABASE_URL;
  if (!url || url.startsWith("pglite:")) throw new Error("Na hospedagem, DATABASE_URL precisa ser um Postgres (Neon).");
  const container = createContainer((await createDb(url)).db);
  if (process.env.SEED_ON_BOOT === "1") {
    // Idempotente (onConflictDoNothing); se duas instâncias frias correrem juntas, uma falha sem derrubar o boot.
    await seedDefaults(container.repos).catch((err) => console.error("seed no boot falhou:", err instanceof Error ? err.message : err));
  }
  const app = buildApp(container);
  await app.ready();
  return app;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await (booting ??= boot());
    app.server.emit("request", req, res);
  } catch (err) {
    booting = undefined;
    console.error(err);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "BOOT_FAILED" }));
  }
}
