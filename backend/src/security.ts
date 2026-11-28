// Acesso à API: sessão de login em todas as rotas /api, token de administração nas escritas de regras e no reset,
// e limites de uso (rotas que gastam a chave da Anthropic e tentativas de login).
import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { SESSION_COOKIE, type AuthService, type SessionUser } from "./services/auth.service.js";
import { HttpError } from "./services/errors.js";
import { todaySP } from "./services/clock.js";

declare module "fastify" {
  interface FastifyRequest {
    user?: SessionUser; isAdmin?: boolean;
    /** Conta o pedido na cota diária da conta (402/429 se passou). Chamado pelo handler depois de validar o corpo e a privacidade. */
    countMessage?: () => Promise<void>;
  }
}

export interface SecurityOptions {
  adminToken?: string;                // vazio = escritas de administração desligadas
  corsOrigins?: string[];
  /** perMinute: por IP, em memória. perDay: por conta, no banco (vale entre instâncias). globalPerDay: trava de segurança da instância. */
  limits?: { perMinute: number; perDay: number; globalPerDay?: number };
  loginPerMinute?: number;
  /** Consultas de CNPJ (onboarding) por conta e por minuto. */
  cnpjPerMinute?: number;
}

export function securityFromEnv(env: NodeJS.ProcessEnv = process.env): Required<SecurityOptions> {
  return {
    adminToken: env.ADMIN_TOKEN?.trim() ?? "",
    corsOrigins: (env.CORS_ORIGINS ?? "http://localhost:3000").split(",").map((s) => s.trim()).filter(Boolean),
    limits: { perMinute: Number(env.LIMIT_PER_MINUTE ?? 20), perDay: Number(env.LIMIT_PER_DAY ?? 1000), globalPerDay: Number(env.LIMIT_GLOBAL_PER_DAY ?? 5000) },
    loginPerMinute: Number(env.LOGIN_PER_MINUTE ?? 10),
    cnpjPerMinute: Number(env.CNPJ_PER_MINUTE ?? 10),
  };
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Pela rota já resolvida (não pelo texto da URL), para variações de caminho não escaparem. */
function isAdminRoute(method: string, route: string): boolean {
  if (route.startsWith("/api/config")) return method === "PUT" || method === "DELETE";
  if (route.startsWith("/api/admin/")) return true;
  return route === "/api/demo/reset";
}
const PUBLIC = new Set(["/health", "/api/auth/login", "/api/auth/logout", "/api/auth/signup", "/api/auth/forgot", "/api/auth/reset", "/api/privacy", "/api/plans"]);
/** Rotas de conta que aceitam senha ou e-mail sem sessão: o mesmo limite por IP e por minuto do login. */
const AUTH_LIMITED = new Set(["/api/auth/login", "/api/auth/signup", "/api/auth/forgot", "/api/auth/reset"]);
const SPENDS = new Set(["/api/chat", "/api/agent"]);

export function readCookie(req: FastifyRequest, name: string): string | undefined {
  for (const part of String(req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return undefined; } // cookie malformado: sem sessão (401), não 500
    }
  }
  return undefined;
}

export function sessionCookie(token: string, maxAgeSeconds: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

/** Janela deslizante de um minuto por chave. Em memória: vale por instância. Chaves ociosas saem do mapa a cada minuto. */
function windowCounter(limit: () => number) {
  const hits = new Map<string, number[]>();
  let lastPrune = Date.now();
  return (key: string): boolean => {
    const now = Date.now();
    if (now - lastPrune >= 60_000) {
      lastPrune = now;
      for (const [k, ts] of hits) if (!ts.length || now - ts[ts.length - 1] >= 60_000) hits.delete(k);
    }
    const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= limit()) { hits.set(key, recent); return false; }
    hits.set(key, [...recent, now]);
    return true;
  };
}

/** Conta uma chamada da conta no dia e devolve o total (UsageRepo.hit). */
export type UsageCounter = (userId: string, dia: string) => Promise<number>;
/** Limite diário de mensagens do plano da conta. maiorPlano: não há plano acima para oferecer. */
export type PlanQuota = (userId: string) => Promise<{ limite: number; planoId: string; maiorPlano: boolean }>;

export function securityHook(opts: Required<SecurityOptions>, auth: AuthService, usage?: UsageCounter, quota?: PlanQuota, refund?: UsageCounter) {
  const spendMinute = windowCounter(() => opts.limits.perMinute);
  const loginMinute = windowCounter(() => opts.loginPerMinute);
  const cnpjMinute = windowCounter(() => opts.cnpjPerMinute);
  let day = { key: "", count: 0 };
  return async (req: FastifyRequest, reply: FastifyReply) => {
    if (req.method === "OPTIONS") return; // preflight do CORS
    const route = req.routeOptions.url ?? "";
    const token = String(req.headers["x-admin-token"] ?? "");
    req.isAdmin = !!opts.adminToken && same(token, opts.adminToken);

    if (isAdminRoute(req.method, route)) {
      if (!req.isAdmin) return reply.code(401).send({ error: "UNAUTHORIZED", message: "Envie o cabeçalho x-admin-token." });
      req.user = (await auth.userForToken(readCookie(req, SESSION_COOKIE))) ?? (await auth.demoUser()) ?? undefined;
    } else if (route.startsWith("/api/") && !PUBLIC.has(route)) {
      // Só o token de administração (scripts e testes): age como a conta da demonstração.
      const user = (await auth.userForToken(readCookie(req, SESSION_COOKIE))) ?? (req.isAdmin ? await auth.demoUser() : null);
      if (user) req.user = user;
      else if (!req.isAdmin) return reply.code(401).send({ error: "UNAUTHENTICATED", message: "Entre na sua conta para continuar." });
    }

    if (req.method === "POST" && AUTH_LIMITED.has(route) && !loginMinute(req.ip)) {
      return reply.code(429).send({ error: "RATE_LIMITED", message: "Muitas tentativas. Espere um minuto e tente de novo." });
    }
    if (req.method === "GET" && route === "/api/onboarding/cnpj/:cnpj" && !cnpjMinute(req.user?.id ?? req.ip)) {
      return reply.code(429).send({ error: "RATE_LIMITED", message: "Muitas consultas de CNPJ. Espere um minuto e tente de novo." });
    }
    if (req.method === "POST" && SPENDS.has(route)) {
      const today = todaySP();
      if (day.key !== today) day = { key: today, count: 0 };
      const global = opts.limits.globalPerDay ?? Infinity;
      if (day.count >= global || !spendMinute(req.ip)) {
        return reply.code(429).send({ error: "RATE_LIMITED", message: "Muitos pedidos. Espere um pouco e tente de novo." });
      }
      // Cota por conta, no banco: uma pessoa não esgota a cota das outras, e várias instâncias somam juntas.
      // O limite é o do plano da conta, nunca acima de LIMIT_PER_DAY (trava de quem opera a instância).
      // A contagem acontece no handler (req.countMessage), depois de validar o corpo e o aviso de privacidade:
      // pedido inválido ou recusado não gasta a cota.
      if (usage && req.user && !req.isAdmin) {
        const userId = req.user.id;
        req.countMessage = async () => {
          const plano = quota ? await quota(userId) : null;
          const limite = Math.min(opts.limits.perDay, plano?.limite ?? Number.POSITIVE_INFINITY);
          const usadas = await usage(userId, today);
          if (usadas <= limite) return;
          await refund?.(userId, today); // a tentativa recusada não conta
          if (plano && plano.limite <= opts.limits.perDay && !plano.maiorPlano) {
            throw new HttpError(402, "PLAN_LIMIT", `Você usou as ${plano.limite} mensagens de hoje do plano Grátis. No Pro são 300 por dia; ou volte amanhã. Assine em Conta › Plano (nesta demonstração, sem cobrança).`,
              { recurso: "mensagens", limite: plano.limite, plano: "pro" });
          }
          throw new HttpError(429, "RATE_LIMITED", "Você chegou ao limite de pedidos de hoje. Volte amanhã.");
        };
      }
      day.count += 1;
    }
  };
}
