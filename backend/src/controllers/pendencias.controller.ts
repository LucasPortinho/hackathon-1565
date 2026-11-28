// DAS por competência e alertas (SPEC Parte II, §7.5).
import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { dateString, parse } from "./parse.js";
import { resolveNow } from "../services/clock.js";
import { nowOverride, uid } from "./actor.js";

const dasQuery = z.object({ ano: z.coerce.number().int().min(2008).max(2100).optional(), now: dateString.optional() });
const nowQuery = z.object({ now: dateString.optional() });
const pagoBody = z.object({ pagoEm: z.iso.date().optional() });

export const pendenciasController = (s: Services) => ({
  das: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(dasQuery, req.query);
    return reply.send(await s.pendencias.das(uid(req), await resolveNow(nowOverride(req, q.now), s.settings), q.ano));
  },
  marcarDas: async (req: FastifyRequest<{ Params: { competencia: string } }>, reply: FastifyReply) => {
    const { pagoEm } = parse(pagoBody, req.body ?? {});
    return reply.send(await s.pendencias.marcarDas(uid(req), req.params.competencia, await resolveNow(undefined, s.settings), pagoEm));
  },
  desmarcarDas: async (req: FastifyRequest<{ Params: { competencia: string } }>, reply: FastifyReply) =>
    reply.send(await s.pendencias.desmarcarDas(uid(req), req.params.competencia, await resolveNow(undefined, s.settings))),
  alertas: async (req: FastifyRequest, reply: FastifyReply) => {
    const q = parse(nowQuery, req.query);
    return reply.send(await s.pendencias.alertas(uid(req), await resolveNow(nowOverride(req, q.now), s.settings)));
  },
  dispensar: async (req: FastifyRequest<{ Params: { chave: string } }>, reply: FastifyReply) => {
    await s.pendencias.dispensar(uid(req), req.params.chave);
    return reply.send({ ok: true });
  },
});
