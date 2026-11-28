// Boas-vindas: CNPJ → dados públicos → confirmação. Ou pular e preencher o perfil depois, em Conta.
import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";
import { uid } from "./actor.js";
import { publico } from "../services/onboarding.service.js";

const completeBody = z.object({
  cnpj: z.string().trim().min(14).max(18),
  nome: z.string().trim().min(2).max(120).optional(),
  tipoAtividade: z.enum(["SERVICOS", "COMERCIO_INDUSTRIA", "AMBOS"]),
});

export const onboardingController = (s: Services) => ({
  cnpj: async (req: FastifyRequest<{ Params: { cnpj: string } }>, reply: FastifyReply) => {
    uid(req);
    return reply.send(publico(await s.onboarding.lookup(req.params.cnpj)));
  },
  complete: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.onboarding.complete(uid(req), parse(completeBody, req.body))),
  skip: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.onboarding.skip(uid(req))),
});
