import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";
import { uid } from "./actor.js";

const anoQuery = z.object({ ano: z.coerce.number().int().optional() });
const date = z.iso.date();
const cents = z.number().int().positive().max(100_000_000);
const notaPatch = z.object({ valor: cents, dataEmissao: date, tomadorNome: z.string().trim().min(1).max(200), descricao: z.string().trim().min(1).max(400), vencimento: date })
  .partial().strict().refine((p) => Object.keys(p).length > 0, "Nada para alterar");
const despesaPatch = z.object({ valor: cents, data: date, fornecedorNome: z.string().trim().min(1).max(200), descricao: z.string().trim().min(1).max(400) })
  .partial().strict().refine((p) => Object.keys(p).length > 0, "Nada para alterar");
const paidBody = z.object({ pago: z.boolean().default(true) });

export const ledgerController = (s: Services) => ({
  list: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(anoQuery, req.query);
    const ano = q.ano ?? Number((await resolveNow(undefined, s.settings)).slice(0, 4));
    return reply.send(await s.ledger.list(uid(req), ano));
  },
  markPaid: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { pago } = parse(paidBody, req.body ?? {});
    return reply.send(await s.ledger.setPaid(uid(req), req.params.id, pago));
  },
  updateNota: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) =>
    reply.send(await s.ledger.updateNota(uid(req), req.params.id, parse(notaPatch, req.body))),
  updateDespesa: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) =>
    reply.send(await s.ledger.updateDespesa(uid(req), req.params.id, parse(despesaPatch, req.body))),
  removeNota: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await s.ledger.remove(uid(req), "nota", req.params.id);
    return reply.send({ ok: true });
  },
  removeDespesa: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await s.ledger.remove(uid(req), "despesa", req.params.id);
    return reply.send({ ok: true });
  },
});
