// Fastify: plugins, handler de erros e rotas. Não contém regra de negócio.
import Fastify from "fastify";
import cors from "@fastify/cors";
import type { Container } from "./container.js";
import { registerRoutes } from "./routes/index.js";
import { HttpError } from "./services/errors.js";
import { securityFromEnv, securityHook, type SecurityOptions } from "./security.js";

/** TRUST_PROXY = número de proxies confiáveis na frente (1 = um proxy, como na Vercel). Vazio ou 0 = não confia em x-forwarded-for. */
export function trustProxyFromEnv(v: string | undefined): number | false {
  const n = /^\d+$/.test(v?.trim() ?? "") ? Number(v!.trim()) : 0;
  return n > 0 ? n : false;
}

export function buildApp(c: Container, options: SecurityOptions = {}) {
  const security = { ...securityFromEnv(), ...options };
  // bodyLimit: a Vercel recusa corpos acima de ~4,5 MB antes de chegar aqui (arquivos: 3 MB, ~4 MB em base64).
  // trustProxy: atrás do proxy da hospedagem, o IP real vem em x-forwarded-for.
  const app = Fastify({ logger: false, bodyLimit: 4.5 * 1024 * 1024, trustProxy: trustProxyFromEnv(process.env.TRUST_PROXY) as unknown as boolean });
  app.register(cors, { origin: security.corsOrigins });
  app.addHook("onRequest", securityHook(security, c.services.auth, (userId, dia) => c.repos.usage.hit(userId, dia), (userId, dia) => c.repos.usage.release(userId, dia).then(() => 0)));

  app.setErrorHandler((err: unknown, req, reply) => {
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code, message: err.message, ...err.details });
    const e = err as { statusCode?: number; message?: string };
    const status = e.statusCode ?? 500;
    if (status >= 500) {
      // O texto real (SQL, driver) fica no log do servidor; o cliente recebe uma mensagem genérica.
      console.error("erro interno:", req.method, req.url, err);
      return reply.code(status).send({ error: "INTERNAL", message: "Erro interno. Tente de novo em instantes." });
    }
    if (status === 413) return reply.code(413).send({ error: "PAYLOAD_TOO_LARGE", message: "O envio é grande demais. Use um arquivo de até 3 MB." });
    return reply.code(status).send({ error: "REQUEST_ERROR", message: e.message ?? "erro" });
  });

  registerRoutes(app, c.services);
  return app;
}
