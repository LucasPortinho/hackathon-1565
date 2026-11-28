import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import type { ToolName } from "../contracts/index.js";
import { cnaeBodySchema } from "../services/config.service.js";
import { parse } from "./parse.js";

const valueBody = z.object({ value: z.unknown() });
const activeBody = z.object({ active: z.boolean() });
const legalBody = z.object({ citacao: z.string().min(1), texto: z.string().min(1), active: z.boolean().optional() });
const textBody = z.object({ value: z.string().min(1) });
const idsBody = z.object({ value: z.array(z.string()) });

export const configController = (s: Services) => ({
  get: async (_req: FastifyRequest, reply: FastifyReply) => reply.send(await s.config.listConfig()),

  setParameter: async (req: FastifyRequest<{ Params: { name: string } }>, reply: FastifyReply) => {
    const b = parse(valueBody, req.body);
    return reply.send(await s.config.setParameter(req.params.name, b.value));
  },
  setSystemPrompt: async (req: FastifyRequest, reply: FastifyReply) => {
    const b = parse(textBody, req.body);
    return reply.send(await s.config.setPrompt("system", b.value));
  },
  setToolPrompt: async (req: FastifyRequest<{ Params: { tool: string } }>, reply: FastifyReply) => {
    const b = parse(textBody, req.body);
    return reply.send(await s.config.setPrompt(req.params.tool as ToolName, b.value));
  },
  upsertCnae: async (req: FastifyRequest<{ Params: { cnae: string } }>, reply: FastifyReply) => {
    const b = parse(cnaeBodySchema, req.body);
    return reply.send(await s.config.upsertCnae(req.params.cnae, b));
  },
  deleteCnae: async (req: FastifyRequest<{ Params: { cnae: string } }>, reply: FastifyReply) => {
    await s.config.deleteCnae(req.params.cnae);
    return reply.code(204).send();
  },
  setTerm: async (req: FastifyRequest<{ Params: { term: string } }>, reply: FastifyReply) => {
    const b = parse(activeBody, req.body);
    return reply.send(await s.config.setTerm(req.params.term, b.active));
  },
  setLegal: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const b = parse(legalBody, req.body);
    return reply.send(await s.config.setLegal(req.params.id, b));
  },
  setFundamentos: async (req: FastifyRequest, reply: FastifyReply) => {
    const b = parse(idsBody, req.body);
    return reply.send(await s.config.setFundamentos(b.value));
  },
});
