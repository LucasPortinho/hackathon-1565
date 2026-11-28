// Entrada serverless (Vercel, com "Root Directory" = backend). O boot fica em cache entre chamadas.
// Migração e seed NÃO rodam aqui: rode `npm run db:setup` uma vez contra o banco.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { createDb } from "../src/db/client.js";
import { createContainer } from "../src/container.js";
import { buildApp } from "../src/app.js";

let booting: Promise<FastifyInstance> | undefined;

async function boot() {
  const url = process.env.DATABASE_URL;
  if (!url || url.startsWith("pglite:")) throw new Error("Na hospedagem, DATABASE_URL precisa ser um Postgres (Neon).");
  const app = buildApp(createContainer(createDb(url).db));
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
