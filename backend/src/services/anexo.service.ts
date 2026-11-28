// Arquivos anexados no chat: guardados por conversa, só a dona vê, saem junto com a conversa (LGPD).
// Os bytes vão para o armazenamento (src/storage); aqui ficam as regras: tipo, cota por conta e posse.
import { createHash, randomBytes } from "node:crypto";
import type { Repositories } from "../repositories/index.js";
import type { FileStore } from "../storage/index.js";
import type { ChatRequest } from "../chat/contract.js";
import { HttpError, isMissingTable, notFound } from "./errors.js";

/** Espaço por conta (margem de segurança do plano grátis do armazenamento). */
export const LIMITE_ARMAZENAMENTO = 200 * 1024 * 1024;

export interface AnexoMeta { id: string; nome: string; mime: string; tamanho: number }
export interface ArquivoParaGuardar { nome: string; mime: string; bytes: Buffer }

const MIME_POR_EXTENSAO: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv", txt: "text/plain", md: "text/markdown", json: "application/json", xml: "application/xml",
};
const INLINE = new Set(["image/jpeg", "image/png", "application/pdf"]);

const newId = () => "an_" + randomBytes(12).toString("hex");
export const anexoKey = (userId: string, conversationId: string, id: string) => `u/${userId}/c/${conversationId}/${id}`;

/** Tamanho em bytes de um base64, sem decodificar. */
export function base64Bytes(b64: string): number {
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
}

/** O arquivo do pedido, se há um que valha guardar (foto, PDF e arquivos). Texto colado e XML colado não são arquivos. */
export function arquivoDoPedido(anexo: ChatRequest["anexo"]): ArquivoParaGuardar | null {
  if (!anexo) return null;
  if (anexo.kind === "image") return { nome: anexo.nome?.trim() || "foto.jpg", mime: anexo.mediaType, bytes: Buffer.from(anexo.base64, "base64") };
  if (anexo.kind === "pdf") return { nome: anexo.nome?.trim() || "documento.pdf", mime: "application/pdf", bytes: Buffer.from(anexo.base64, "base64") };
  if (anexo.kind === "file") {
    const ext = anexo.nome.split(".").pop()?.toLowerCase() ?? "";
    return { nome: anexo.nome, mime: MIME_POR_EXTENSAO[ext] ?? "application/octet-stream", bytes: Buffer.from(anexo.base64, "base64") };
  }
  return null;
}

/** Tamanho aproximado do arquivo do pedido (para a cota, antes de gastar com o modelo). */
export function tamanhoDoPedido(anexo: ChatRequest["anexo"]): number {
  if (!anexo || (anexo.kind !== "image" && anexo.kind !== "pdf" && anexo.kind !== "file")) return 0;
  return base64Bytes(anexo.base64);
}

/** Banco ainda sem a tabela (migração não aplicada): o chat segue sem guardar arquivos, em vez de cair. */
async function semTabela<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try { return await fn(); } catch (err) { if (isMissingTable(err, "anexos")) return fallback; throw err; }
}

export class AnexoService {
  constructor(private readonly repos: Repositories, private readonly store: FileStore) {}

  /** 413 se guardar este arquivo passaria do limite da conta. */
  async checkQuota(userId: string, bytes: number): Promise<void> {
    if (bytes <= 0) return;
    const usado = await semTabela(() => this.repos.anexos.usedBytes(userId), 0);
    if (usado + bytes > LIMITE_ARMAZENAMENTO) {
      throw new HttpError(413, "STORAGE_FULL", "Você chegou ao limite de 200 MB de arquivos guardados. Apague conversas antigas para liberar espaço e envie de novo.");
    }
  }

  /** Guarda o arquivo (bytes + linha). Chamado com a conversa já criada. */
  async save(userId: string, conversationId: string, messageId: string, file: ArquivoParaGuardar): Promise<AnexoMeta> {
    const id = newId();
    const storageKey = anexoKey(userId, conversationId, id);
    await this.store.put(storageKey, file.bytes, file.mime);
    try {
      await this.repos.anexos.insert({
        id, userId, conversationId, messageId, nome: file.nome.slice(0, 200), mime: file.mime, tamanho: file.bytes.length,
        sha256: createHash("sha256").update(file.bytes).digest("hex"), storageKey,
      });
    } catch (err) {
      await this.store.del(storageKey).catch(() => undefined);
      throw err;
    }
    return { id, nome: file.nome.slice(0, 200), mime: file.mime, tamanho: file.bytes.length };
  }

  /** Só a dona abre. Outra conta (ou id que não existe) recebe 404. */
  async open(userId: string, id: string) {
    const row = await semTabela(() => this.repos.anexos.get(userId, id), undefined);
    if (!row) throw notFound("Arquivo não encontrado.");
    const f = await this.store.get(row.storageKey);
    if (!f) throw notFound("Arquivo não encontrado.");
    return { nome: row.nome, mime: row.mime, bytes: f.bytes, inline: INLINE.has(row.mime) };
  }

  async removeConversation(userId: string, conversationId: string): Promise<void> {
    await this.store.delPrefix(`u/${userId}/c/${conversationId}/`);
    await semTabela(() => this.repos.anexos.deleteByConversation(userId, conversationId), undefined);
  }
  async removeAll(userId: string): Promise<void> {
    await this.store.delPrefix(`u/${userId}/`);
    await semTabela(() => this.repos.anexos.deleteAll(userId), undefined);
  }
  /** Só os arquivos (a linha sai em cascata com a conversa). Usado pela retenção. */
  async removeFilesOfConversation(userId: string, conversationId: string): Promise<void> {
    await this.store.delPrefix(`u/${userId}/c/${conversationId}/`);
  }

  async list(userId: string) { return semTabela(() => this.repos.anexos.list(userId), []); }
}
