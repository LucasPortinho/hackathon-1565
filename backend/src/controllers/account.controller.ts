// Login, sessão e conversas da pessoa logada.
import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { parse } from "./parse.js";
import { HttpError } from "../services/errors.js";
import { SESSION_COOKIE, SESSION_DAYS } from "../services/auth.service.js";
import { readCookie, sessionCookie } from "../security.js";

const loginBody = z.object({ email: z.string().trim().min(3).max(200), password: z.string().min(1).max(200) });
const deleteBody = z.object({ password: z.string().min(1).max(200), confirmacao: z.literal("APAGAR") });
const privacyBody = z.object({ versao: z.string().min(1).max(40) });
const decisionBody = z.object({ runId: z.string().min(1).max(80), state: z.enum(["done", "skipped", "open"]) });

function userOf(req: FastifyRequest) {
  if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Entre na sua conta para continuar.");
  return req.user;
}

export const authController = (s: Services) => ({
  login: async (req: FastifyRequest, reply: FastifyReply) => {
    const { email, password } = parse(loginBody, req.body);
    const { token, user } = await s.auth.login(email, password);
    return reply.header("set-cookie", sessionCookie(token, SESSION_DAYS * 86_400)).send({ user });
  },
  logout: async (req: FastifyRequest, reply: FastifyReply) => {
    await s.auth.logout(readCookie(req, SESSION_COOKIE));
    return reply.header("set-cookie", sessionCookie("", 0)).send({ ok: true });
  },
  me: async (req: FastifyRequest, reply: FastifyReply) => reply.send({ user: userOf(req) }),
});

export const conversationsController = (s: Services) => ({
  list: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.conversations.list(userOf(req).id)),
  get: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) =>
    reply.send(await s.conversations.get(userOf(req).id, req.params.id)),
  remove: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    await s.conversations.remove(userOf(req).id, req.params.id);
    return reply.send({ ok: true });
  },
  removeAll: async (req: FastifyRequest, reply: FastifyReply) => {
    await s.conversations.removeAll(userOf(req).id);
    return reply.send({ ok: true });
  },
  decide: async (req: FastifyRequest<{ Params: { id: string; messageId: string } }>, reply: FastifyReply) => {
    const { runId, state } = parse(decisionBody, req.body);
    await s.conversations.decide(userOf(req).id, req.params.id, req.params.messageId, runId, state);
    return reply.send({ ok: true });
  },
});

/** LGPD: aviso de privacidade, exportação e exclusão da conta (SPEC Parte II, §7.2). */
export const accountController = (s: Services) => ({
  privacy: async (_req: FastifyRequest, reply: FastifyReply) => reply.send(s.account.notice()),
  acceptPrivacy: async (req: FastifyRequest, reply: FastifyReply) => {
    const { versao } = parse(privacyBody, req.body);
    return reply.send(await s.account.acceptPrivacy(userOf(req).id, versao));
  },
  export: async (req: FastifyRequest, reply: FastifyReply) =>
    reply.header("content-disposition", 'attachment; filename="emprio-meus-dados.json"').send(await s.account.export(userOf(req).id)),
  remove: async (req: FastifyRequest, reply: FastifyReply) => {
    const { password } = parse(deleteBody, req.body);
    const user = userOf(req);
    await s.auth.checkPassword(user.id, password);
    await s.account.delete(user.id);
    return reply.header("set-cookie", sessionCookie("", 0)).send({ ok: true });
  },
  purge: async (_req: FastifyRequest, reply: FastifyReply) => reply.send(await s.account.purge()),
});
