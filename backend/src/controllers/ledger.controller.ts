import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";

const anoQuery = z.object({ ano: z.coerce.number().int().optional() });

export const ledgerController = (s: Services) => ({
  list: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(anoQuery, req.query);
    const ano = q.ano ?? Number((await resolveNow(undefined, s.settings)).slice(0, 4));
    return reply.send(await s.ledger.list(ano));
  },
  markPaid: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    return reply.send(await s.ledger.markPaid(req.params.id));
  },
});
