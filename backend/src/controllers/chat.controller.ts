import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { chatRequestSchema } from "../chat/contract.js";
import { parse } from "./parse.js";
import { requirePrivacy, uid } from "./actor.js";

export const chatController = (s: Services) => ({
  send: async (req: FastifyRequest, reply: FastifyReply) => {
    const body = parse(chatRequestSchema, req.body);
    // O histórico vem do banco, não do navegador.
    const userId = uid(req);
    requirePrivacy(req);
    const historico = await s.conversations.history(userId, body.conversationId);
    // Conversa nova: o título é gerado em paralelo com a resposta, sem somar espera.
    const title = body.conversationId ? null : s.conversations.suggestTitle(body.mensagem).catch(() => null);
    const res = await s.chat.handle({ ...body, historico }, userId);
    const saved = await s.conversations.appendTurn(userId, body.conversationId, body, res, (await title) ?? undefined);
    // A análise do documento fica ligada à conversa: apagar a conversa apaga o que não foi confirmado.
    if (res.documento) await s.runs.linkConversation(userId, res.documento.runId, saved.conversationId);
    return reply.send({ ...res, ...saved });
  },
});
