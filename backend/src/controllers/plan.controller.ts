// Planos (público) e assinatura da conta. Sem pagamento: POST /api/subscription é um checkout simulado.
import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";
import { uid } from "./actor.js";

const subscribeBody = z.object({ plan: z.string().trim().min(1).max(40) }).strict();

export const planController = (s: Services) => ({
  /** Catálogo no formato da landing: { slug, name, price, per, priceCents, interval, lead, features[], limits }. */
  list: async (_req: FastifyRequest, reply: FastifyReply) => reply.header("cache-control", "public, max-age=300").send(await s.plans.catalog()),
  current: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.plans.summary(uid(req))),
  /** Uso de IA: perguntas (mês, semana, dia, extras), arquivos, créditos, por fonte e as últimas 8 semanas. */
  uso: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.usoIa.resumo(uid(req))),
  /** Checkout simulado do pacote avulso (200 perguntas extras até o fim do mês). */
  buyPack: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.plans.buyPack(uid(req), s.usoIa)),
  subscribe: async (req: FastifyRequest, reply: FastifyReply) => {
    const { plan } = parse(subscribeBody, req.body);
    return reply.send(await s.plans.subscribe(uid(req), plan));
  },
  cancel: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.plans.cancel(uid(req))),
});
