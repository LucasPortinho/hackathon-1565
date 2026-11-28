// Fastify: plugins, handler de erros e rotas. Não contém regra de negócio.
import Fastify from "fastify";
import cors from "@fastify/cors";
import type { Container } from "./container.js";
import { registerRoutes } from "./routes/index.js";
import { HttpError } from "./services/errors.js";

export function buildApp(c: Container) {
  const app = Fastify({ logger: false, bodyLimit: 5 * 1024 * 1024 });
  app.register(cors, { origin: true });

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code, message: err.message });
    const e = err as { statusCode?: number; message?: string };
    const status = e.statusCode ?? 500;
    return reply.code(status).send({ error: status === 500 ? "INTERNAL" : "REQUEST_ERROR", message: e.message ?? "erro" });
  });

  registerRoutes(app, c.services);
  return app;
}
