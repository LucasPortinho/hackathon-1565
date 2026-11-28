import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { dateString, parse } from "./parse.js";
import { validateCnpj } from "../harness/validators.js";

const profileBody = z.object({
  nome: z.string().min(1), nomeEmpresarial: z.string().min(1), cnpj: z.string().regex(/^[0-9A-Z]{14}$/).refine(validateCnpj, "CNPJ com dígito verificador inválido"),
  cnaePrincipal: z.string().min(1), tipoAtividade: z.enum(["SERVICOS", "COMERCIO_INDUSTRIA", "AMBOS"]),
  dataAbertura: dateString, optanteSimeiDesde: dateString, bairro: z.string(),
  municipio: z.literal("Rio de Janeiro"), uf: z.literal("RJ"), chavePix: z.string(),
});

export const profileController = (s: Services) => ({
  get: async (_req: FastifyRequest, reply: FastifyReply) => reply.send(await s.profile.get()),
  update: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.profile.update(parse(profileBody, req.body))),
});

export const settingsController = (s: Services) => ({
  get: async (_req: FastifyRequest, reply: FastifyReply) => reply.send(await s.settings.get()),
  update: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.settings.update(req.body)),
});

export const demoController = (s: Services) => ({
  reset: async (_req: FastifyRequest, reply: FastifyReply) => reply.send(await s.demo.reset()),
});
