import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { chatRequestSchema } from "../chat/contract.js";
import { parse } from "./parse.js";

export const chatController = (s: Services) => ({
  send: async (req: FastifyRequest, reply: FastifyReply) => reply.send(await s.chat.handle(parse(chatRequestSchema, req.body))),
});
