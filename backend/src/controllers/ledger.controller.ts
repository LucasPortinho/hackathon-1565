import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";
import { uid } from "./actor.js";
import { IdempotencyCache } from "../services/idempotency.js";

const anoQuery = z.object({ ano: z.coerce.number().int().optional() });
const date = z.iso.date();
const cents = z.number().int().positive().max(100_000_000);
const nome = z.string().trim().min(1).max(200);
const descricao = z.string().trim().min(1).max(400);
const docField = z.string().trim().max(20).nullable();
const cnae = z.string().trim().regex(/^\d{4}-?\d\/?\d{2}$/, "CNAE no formato 0000-0/00");
const notaPatch = z.object({ valor: cents, dataEmissao: date, tomadorNome: nome, tomadorDoc: docField, descricao, vencimento: date, cnae })
  .partial().strict().refine((p) => Object.keys(p).length > 0, "Nada para alterar");
const despesaPatch = z.object({ valor: cents, data: date, fornecedorNome: nome, fornecedorDoc: docField, descricao })
  .partial().strict().refine((p) => Object.keys(p).length > 0, "Nada para alterar");
/** `chave` da proposta do chat: repetir o POST com a mesma chave devolve o primeiro resultado (24 h). */
const dup = { permitirDuplicata: z.boolean().optional(), chave: z.string().trim().min(1).max(80).optional() };
const notaBody = z.object({
  dataEmissao: date, clienteId: z.string().min(1).max(80).optional(), tomadorNome: nome.optional(), tomadorDoc: docField.optional(),
  descricao, valor: cents, vencimento: date.optional(), cnae: cnae.optional(), pago: z.boolean().optional(), ...dup,
}).strict().refine((b) => b.clienteId || b.tomadorNome, { message: "informe clienteId ou tomadorNome", path: ["tomadorNome"] });
const despesaBody = z.object({ data: date, fornecedorNome: nome, fornecedorDoc: docField.optional(), descricao, valor: cents, ...dup }).strict();
const paidBody = z.object({ pago: z.boolean().default(true) });

export const ledgerController = (s: Services) => {
  const idem = new IdempotencyCache();
  return {
  list: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(anoQuery, req.query);
    const ano = q.ano ?? Number((await resolveNow(undefined, s.settings)).slice(0, 4));
    return reply.send(await s.ledger.list(uid(req), ano));
  },
  markPaid: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { pago } = parse(paidBody, req.body ?? {});
    return reply.send(await s.ledger.setPaid(uid(req), req.params.id, pago));
  },
  /** Nota já emitida, lançada à mão. Devolve a nota e o teto atualizado. */
  createNota: async (req: FastifyRequest, reply: FastifyReply) => {
    const { permitirDuplicata, chave, ...input } = parse(notaBody, req.body);
    const out = await idem.run(uid(req), "nota", chave, async () => {
      const nota = await s.ledger.createNota(uid(req), input, { permitirDuplicata });
      return { nota, limite: await s.treasury.limit(uid(req), await resolveNow(undefined, s.settings)) };
    });
    return reply.code(201).send(out);
  },
  createDespesa: async (req: FastifyRequest, reply: FastifyReply) => {
    const { permitirDuplicata, chave, ...input } = parse(despesaBody, req.body);
    return reply.code(201).send(await idem.run(uid(req), "despesa", chave, async () => ({ despesa: await s.ledger.createDespesa(uid(req), input, { permitirDuplicata }) })));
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
};
};
