import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { dateString, parse } from "./parse.js";
import { validateCnpj } from "../harness/validators.js";
import { uid } from "./actor.js";
import { HttpError } from "../services/errors.js";

const profileBody = z.object({
  nome: z.string().min(1), nomeEmpresarial: z.string().min(1), cnpj: z.string().regex(/^[0-9A-Z]{14}$/).refine(validateCnpj, "CNPJ com dígito verificador inválido"),
  cnaePrincipal: z.string().min(1), tipoAtividade: z.enum(["SERVICOS", "COMERCIO_INDUSTRIA", "AMBOS"]),
  dataAbertura: dateString, optanteSimeiDesde: dateString, bairro: z.string(),
  municipio: z.literal("Rio de Janeiro"), uf: z.literal("RJ"), chavePix: z.string(),
});

export const profileController = (s: Services) => ({
  get: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.profile.get(uid(req))),
  update: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.profile.update(uid(req), parse(profileBody, req.body))),
});

export const settingsController = (s: Services) => ({
  get: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.settings.get(uid(req))),
  update: async (req: FastifyRequest, reply: FastifyReply) => {
    // demoNow muda a data da aplicação para todas as contas: só com o token de administração (scripts e testes).
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ("demoNow" in body && !req.isAdmin) {
      throw new HttpError(401, "UNAUTHORIZED", "Data de referência só com o cabeçalho x-admin-token.");
    }
    return reply.send(await s.settings.update(body, uid(req)));
  },
});

export const demoController = (s: Services) => ({
  reset: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.demo.reset(uid(req))),
});
