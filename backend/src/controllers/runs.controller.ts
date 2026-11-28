import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";

const listQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).default(20) });

export const runsController = (s: Services) => ({
  list: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(listQuery, req.query);
    return reply.send(await s.runs.list(q.limit));
  },
  get: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    return reply.send(await s.runs.get(req.params.id));
  },
  audit: async (_req: FastifyRequest, reply: FastifyReply) => reply.send(await s.runs.audit()),
});
