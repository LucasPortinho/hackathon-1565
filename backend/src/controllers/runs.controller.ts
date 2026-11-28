import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";
import { uid } from "./actor.js";
import { redactRun } from "../services/plan.service.js";

const listQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).default(20) });

const confirmBody = z.object({ permitirDuplicata: z.boolean().optional() });

export const runsController = (s: Services) => ({
  list: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(listQuery, req.query);
    const plano = await s.plans.features(uid(req));
    return reply.send((await s.runs.list(uid(req), q.limit)).map((r) => redactRun(r, plano)));
  },
  get: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    return reply.send(redactRun(await s.runs.get(uid(req), req.params.id), await s.plans.features(uid(req))));
  },
  confirm: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const body = parse(confirmBody, req.body ?? {});
    return reply.send(await s.runs.confirm(uid(req), req.params.id, body));
  },
  undo: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => reply.send(await s.runs.undo(uid(req), req.params.id)),
  audit: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.runs.audit(uid(req))),
});
