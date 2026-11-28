// Token de administração nas escritas e limite de uso nas rotas que gastam a chave da Anthropic.
import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

export interface SecurityOptions {
  adminToken?: string;                // vazio = escritas de administração desligadas
  corsOrigins?: string[];
  limits?: { perMinute: number; perDay: number };
}

export function securityFromEnv(env: NodeJS.ProcessEnv = process.env): Required<SecurityOptions> {
  return {
    adminToken: env.ADMIN_TOKEN?.trim() ?? "",
    corsOrigins: (env.CORS_ORIGINS ?? "http://localhost:3000").split(",").map((s) => s.trim()).filter(Boolean),
    limits: { perMinute: Number(env.LIMIT_PER_MINUTE ?? 20), perDay: Number(env.LIMIT_PER_DAY ?? 600) },
  };
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Pela rota já resolvida (não pelo texto da URL), para variações de caminho não escaparem. */
function isAdminRoute(method: string, route: string): boolean {
  if (route.startsWith("/api/config")) return method === "PUT" || method === "DELETE";
  if (route === "/api/profile" || route === "/api/settings") return method === "PUT";
  return route === "/api/demo/reset";
}
const SPENDS = new Set(["/api/chat", "/api/agent"]);

export function securityHook(opts: Required<SecurityOptions>) {
  const minute = new Map<string, number[]>();
  let day = { key: "", count: 0 };
  // Contadores em memória: valem por instância. O teto de gasto no console da Anthropic continua necessário.
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const route = req.routeOptions.url ?? "";
    if (isAdminRoute(req.method, route)) {
      const token = String(req.headers["x-admin-token"] ?? "");
      if (!opts.adminToken || !same(token, opts.adminToken)) {
        return reply.code(401).send({ error: "UNAUTHORIZED", message: "Envie o cabeçalho x-admin-token." });
      }
    }
    if (req.method === "POST" && SPENDS.has(route)) {
      const now = Date.now();
      const today = new Date(now).toISOString().slice(0, 10);
      if (day.key !== today) day = { key: today, count: 0 };
      const recent = (minute.get(req.ip) ?? []).filter((t) => now - t < 60_000);
      if (recent.length >= opts.limits.perMinute || day.count >= opts.limits.perDay) {
        return reply.code(429).send({ error: "RATE_LIMITED", message: "Muitos pedidos. Espere um pouco e tente de novo." });
      }
      minute.set(req.ip, [...recent, now]);
      day.count += 1;
    }
  };
}
