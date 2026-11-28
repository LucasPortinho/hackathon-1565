// Aba Documentos: os arquivos da conta (do chat ou enviados direto), salvos ou não. Tudo só da dona (outra conta recebe 404).
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Services } from "../container.js";
import { chatRequestSchema } from "../chat/contract.js";
import { CATEGORIAS } from "../services/anexo.service.js";
import { parse } from "./parse.js";
import { requirePrivacy, uid } from "./actor.js";

const categoria = z.enum(CATEGORIAS);
const listSchema = z.object({
  filtro: z.enum(["salvos", "todos"]).default("salvos"),
  categoria: z.union([categoria, z.literal("sem")]).optional().or(z.literal("").transform(() => undefined)),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).default(0),
});
const patchSchema = z.object({
  salvo: z.boolean().optional(),
  titulo: z.string().trim().max(200).nullable().optional().transform((v) => (v === "" ? null : v)),
  categoria: categoria.nullable().optional(),
  observacao: z.string().trim().max(1000).nullable().optional().transform((v) => (v === "" ? null : v)),
}).strict();
const uploadSchema = z.object({
  // Mesmo formato do anexo do chat (foto, PDF ou arquivo em base64), sem texto colado nem XML colado.
  anexo: chatRequestSchema.shape.anexo.unwrap().refine((a) => a.kind === "image" || a.kind === "pdf" || a.kind === "file", "envie foto, PDF ou arquivo"),
  titulo: z.string().trim().max(200).optional(),
  categoria: categoria.optional(),
  observacao: z.string().trim().max(1000).optional(),
});

export const documentosController = (s: Services) => ({
  list: async (req: FastifyRequest) => s.anexos.library(uid(req), parse(listSchema, req.query)),
  upload: async (req: FastifyRequest, reply: FastifyReply) => {
    requirePrivacy(req);
    const b = parse(uploadSchema, req.body);
    return reply.code(201).send({ documento: await s.anexos.upload(uid(req), b.anexo, b) });
  },
  patch: async (req: FastifyRequest<{ Params: { id: string } }>) => ({ documento: await s.anexos.patch(uid(req), req.params.id, parse(patchSchema, req.body)) }),
  remove: async (req: FastifyRequest<{ Params: { id: string } }>) => { await s.anexos.remove(uid(req), req.params.id); return { ok: true }; },
});
