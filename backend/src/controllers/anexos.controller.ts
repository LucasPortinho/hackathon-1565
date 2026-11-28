// Arquivos anexados no chat: só a dona abre.
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import { uid } from "./actor.js";

/** Nome seguro para o cabeçalho (RFC 6266): versão ASCII e versão UTF-8. */
const filenameHeader = (nome: string) => {
  const ascii = nome.replace(/[^\x20-\x7e]|["\;]/g, "_");
  return `filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nome).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`;
};

export const anexosController = (s: Services) => ({
  get: async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const f = await s.anexos.open(uid(req), req.params.id);
    return reply
      .header("content-type", f.mime)
      .header("content-length", f.bytes.length)
      .header("content-disposition", `${f.inline ? "inline" : "attachment"}; ${filenameHeader(f.nome)}`)
      .header("cache-control", "private, max-age=3600")
      .header("x-content-type-options", "nosniff")
      .send(f.bytes);
  },
});
