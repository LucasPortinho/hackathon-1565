// Fastify: plugins, handler de erros e rotas. Não contém regra de negócio.
import Fastify from "fastify";
import cors from "@fastify/cors";
import type { Container } from "./container.js";
import { registerRoutes } from "./routes/index.js";
import { HttpError } from "./services/errors.js";
import { securityFromEnv, securityHook, type SecurityOptions } from "./security.js";

export function buildApp(c: Container, options: SecurityOptions = {}) {
  const security = { ...securityFromEnv(), ...options };
  // trustProxy: atrás do proxy da hospedagem, o IP real vem em x-forwarded-for.
  const app = Fastify({ logger: false, bodyLimit: 5 * 1024 * 1024, trustProxy: process.env.TRUST_PROXY === "1" });
  app.register(cors, { origin: security.corsOrigins });
  app.addHook("onRequest", securityHook(security, c.services.auth, (userId, dia) => c.repos.usage.hit(userId, dia)));

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code, message: err.message });
    const e = err as { statusCode?: number; message?: string };
    const status = e.statusCode ?? 500;
    return reply.code(status).send({ error: status === 500 ? "INTERNAL" : "REQUEST_ERROR", message: e.message ?? "erro" });
  });

  registerRoutes(app, c.services);
  return app;
}
