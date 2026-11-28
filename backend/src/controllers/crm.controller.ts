import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { isoDate, parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";

const nowQuery = z.object({ now: z.string().regex(isoDate).optional() });

export const crmController = (s: Services) => ({
  clients: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    return reply.send(await s.crm.clients(await resolveNow(q.now, s.settings)));
  },
  cobranca: async (req: FastifyRequest<{ Params: { key: string } }>, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    return reply.send(await s.crm.cobranca(req.params.key, await resolveNow(q.now, s.settings)));
  },
});
