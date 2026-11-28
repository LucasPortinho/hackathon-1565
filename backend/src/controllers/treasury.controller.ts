import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { dateString, parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";
import { nowOverride, uid } from "./actor.js";

const nowQuery = z.object({ now: dateString.optional() });
const selicQuery = z.object({
  now: dateString.optional(),
  meses: z.coerce.number().int().min(1).max(120).optional(),
  selicAnual: z.coerce.number().min(0).max(1).optional(),
  aporteMensal: z.coerce.number().int().min(0).optional(),
});

export const treasuryController = (s: Services) => ({
  limit: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    return reply.send(await s.treasury.limit(uid(req), await resolveNow(nowOverride(req, q.now), s.settings)));
  },
  das: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.treasury.das(uid(req))),
  aporte: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    await s.plans.require(uid(req), "reservaSelic");
    return reply.send({ aporteMensal: await s.treasury.aporte(uid(req), await resolveNow(nowOverride(req, q.now), s.settings)) });
  },
  selic: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(selicQuery, req.query);
    await s.plans.require(uid(req), "reservaSelic");
    const now = await resolveNow(nowOverride(req, q.now), s.settings);
    return reply.send(await s.treasury.selic(uid(req), { ...q, now }));
  },
});
