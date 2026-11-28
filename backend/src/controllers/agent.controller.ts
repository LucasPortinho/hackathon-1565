import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { dateString, parse } from "./parse.js";
import { nowOverride, requirePrivacy, uid } from "./actor.js";
import { redactRun } from "../services/plan.service.js";

const runBody = z.object({
  input: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("text"), text: z.string().min(1) }),
    z.object({ kind: z.literal("image"), mediaType: z.enum(["image/jpeg", "image/png"]), base64: z.string().min(1), caption: z.string().optional() }),
    z.object({ kind: z.literal("pdf"), base64: z.string().min(1), caption: z.string().optional() }),
  ]),
  now: dateString.optional(),
});

export const agentController = (s: Services) => ({
  run: async (req: FastifyRequest, reply: FastifyReply) => {
    const body = parse(runBody, req.body);
    requirePrivacy(req);
    const userId = uid(req);
    await req.countMessage?.();
    // Cota de arquivos reservada antes da chamada ao modelo e devolvida se a análise falhar.
    // Texto vai ao modelo: conta como pergunta. Arquivo: conta na cota de arquivos (não também como pergunta).
    const arquivo = body.input.kind !== "text";
    if (!req.isAdmin && arquivo) await s.usoIa.assertCap(userId);
    const pergunta = !req.isAdmin && !arquivo ? await s.usoIa.countQuestion(userId, "documento") : null;
    const mes = arquivo && !req.isAdmin ? await s.plans.reserveFile(userId) : undefined;
    let res;
    try {
      res = await s.runs.execute({ input: body.input, userId, now: nowOverride(req, body.now) });
    } catch (err) {
      if (mes) await s.plans.releaseFile(userId, mes).catch(() => undefined);
      await s.usoIa.desfazer(pergunta).catch(() => undefined);
      throw err;
    }
    return reply.send(redactRun(res, await s.plans.features(userId)));
  },
});
