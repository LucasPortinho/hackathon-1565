import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { dateString, parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";
import { uid } from "./actor.js";

const nowQuery = z.object({ now: dateString.optional() });

export const crmController = (s: Services) => ({
  clients: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    return reply.send(await s.crm.clients(uid(req), await resolveNow(q.now, s.settings)));
  },
  cobranca: async (req: FastifyRequest<{ Params: { key: string } }>, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    return reply.send(await s.crm.cobranca(uid(req), req.params.key, await resolveNow(q.now, s.settings)));
  },
});
