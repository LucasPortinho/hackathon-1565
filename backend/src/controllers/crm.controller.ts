import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { dateString, parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";
import { nowOverride, uid } from "./actor.js";
import { IdempotencyCache } from "../services/idempotency.js";

const nowQuery = z.object({ now: dateString.optional() });
/** Campos opcionais aceitam "" ou null para apagar o valor. O documento é validado (CPF/CNPJ) no serviço. */
const opt = (max: number) => z.string().trim().max(max).nullable().optional();
const clienteBody = z.object({
  nome: z.string().trim().min(2).max(200),
  documento: opt(20),
  telefone: z.string().trim().max(30).regex(/^[0-9()+\-\s]*$/, "use só números, espaço, +, ( ) e -").nullable().optional(),
  email: z.union([z.literal(""), z.email().max(200)]).nullable().optional(),
  observacao: opt(500),
}).strict();
const clienteCreate = clienteBody.extend({ chave: z.string().trim().min(1).max(80).optional() }).strict();
const clientePatch = clienteBody.partial().strict().refine((p) => Object.keys(p).length > 0, "Nada para alterar");

export const crmController = (s: Services) => {
  const idem = new IdempotencyCache();
  return {
  clients: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    return reply.send(await s.crm.clients(uid(req), await resolveNow(nowOverride(req, q.now), s.settings)));
  },
  cobranca: async (req: FastifyRequest<{ Params: { key: string } }>, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    await s.plans.require(uid(req), "cobrancaWhatsapp");
    return reply.send(await s.crm.cobranca(uid(req), req.params.key, await resolveNow(nowOverride(req, q.now), s.settings)));
  },
  create: async (req: FastifyRequest, reply: FastifyReply) => {
    const { chave, ...body } = parse(clienteCreate, req.body);
    return reply.code(201).send(await idem.run(uid(req), "cliente", chave, async () => s.crm.createClient(uid(req), body, await resolveNow(undefined, s.settings))));
  },
  update: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const body = parse(clientePatch, req.body);
    return reply.send(await s.crm.updateClient(uid(req), req.params.id, body, await resolveNow(undefined, s.settings)));
  },
  remove: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) =>
    reply.send(await s.crm.deleteClient(uid(req), req.params.id, await resolveNow(undefined, s.settings))),
};
};
