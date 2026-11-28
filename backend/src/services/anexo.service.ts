// Arquivos anexados no chat: guardados por conversa, só a dona vê, saem junto com a conversa (LGPD).
// Os bytes vão para o armazenamento (src/storage); aqui ficam as regras: tipo, cota por conta e posse.
import { createHash, randomBytes } from "node:crypto";
import type { Repositories } from "../repositories/index.js";
import type { AnexoRow } from "../repositories/account.repo.js";
import type { FileStore } from "../storage/index.js";
import type { ChatRequest } from "../chat/contract.js";
import type { AgentRunResponse } from "../contracts/index.js";
import { formatBrl } from "../engines/treasury.js";
import { MAX_FILE_BYTES } from "../engines/arquivos.js";
import { HttpError, badRequest, isMissingTable, notFound } from "./errors.js";

/** Espaço por conta (margem de segurança do plano grátis do armazenamento). */
export const LIMITE_ARMAZENAMENTO = 200 * 1024 * 1024;

export interface AnexoMeta { id: string; nome: string; mime: string; tamanho: number }
export const CATEGORIAS = ["nota_emitida", "nota_recebida", "recibo", "carta_notificacao", "das_comprovante", "contrato", "outro"] as const;
export type Categoria = (typeof CATEGORIAS)[number];
/** Título e categoria sugeridos pelo código (sem IA) a partir do que a análise do documento produziu. */
export interface MetaDocumento { titulo?: string | null; categoria?: Categoria | null }
export interface ArquivoParaGuardar { nome: string; mime: string; bytes: Buffer }

const MIME_POR_EXTENSAO: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv", txt: "text/plain", md: "text/markdown", json: "application/json", xml: "application/xml",
};
const INLINE = new Set(["image/jpeg", "image/png", "application/pdf"]);

const newId = () => "an_" + randomBytes(12).toString("hex");
export const anexoKey = (userId: string, conversationId: string | null, id: string) =>
  conversationId ? `u/${userId}/c/${conversationId}/${id}` : `u/${userId}/d/${id}`;

const curto = (t: string, n = 40) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);

/** Categoria e título a partir do resultado do turno (NOTA_LIDA, NOTA_IMPORTADA, PETICAO). Sem resultado reconhecido: nada (usa-se o nome do arquivo). */
export function metaDoDocumento(doc: AgentRunResponse | undefined): MetaDocumento {
  const d = doc?.deliverable;
  if (!d) return {};
  const partes = (...p: (string | null | undefined)[]) => p.filter(Boolean).join(" · ");
  if (d.kind === "NOTA_LIDA") {
    const l = d.lida;
    const categoria: Categoria | null = l.papel === "EMITIDA_PELO_MEI" ? "nota_emitida" : l.papel === "RECEBIDA_PELO_MEI" || l.papel === "DE_TERCEIROS" ? "nota_recebida" : null;
    const outra = l.papel === "EMITIDA_PELO_MEI" ? l.nota.tomador.nome : l.nota.emitente.nome;
    const titulo = partes(l.nota.numero ? `NFS-e ${l.nota.numero}` : "Nota fiscal", outra && curto(outra), l.valor !== null ? formatBrl(l.valor) : null);
    return { categoria, titulo };
  }
  if (d.kind === "NOTA_IMPORTADA") {
    return { categoria: d.papel === "RECEITA" ? "nota_emitida" : "nota_recebida",
      titulo: partes(d.numero ? `NFS-e ${d.numero}` : "Nota fiscal", curto(d.contraparte.nome), formatBrl(d.valor)) };
  }
  if (d.kind === "PETICAO_ADMINISTRATIVA") {
    const p = d.peticao;
    return { categoria: "carta_notificacao", titulo: partes(p.numeroAuto ? `Notificação ${p.numeroAuto}` : "Notificação", p.valorContestado ? formatBrl(p.valorContestado) : null) };
  }
  return {};
}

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

  /** Guarda o arquivo (bytes + linha). Chamado com a conversa já criada, ou sem conversa no envio direto pela aba Documentos. */
  async save(userId: string, conversationId: string | null, messageId: string | null, file: ArquivoParaGuardar, extra: MetaDocumento & { salvo?: boolean; origem?: "chat" | "upload"; observacao?: string | null } = {}): Promise<AnexoMeta> {
    const id = newId();
    const storageKey = anexoKey(userId, conversationId, id);
    await this.store.put(storageKey, file.bytes, file.mime);
    try {
      await this.repos.anexos.insert({
        id, userId, conversationId, messageId, nome: file.nome.slice(0, 200), mime: file.mime, tamanho: file.bytes.length,
        sha256: createHash("sha256").update(file.bytes).digest("hex"), storageKey,
        salvo: extra.salvo ?? false, origem: extra.origem ?? "chat", titulo: extra.titulo?.slice(0, 200) ?? null,
        categoria: extra.categoria ?? null, observacao: extra.observacao?.slice(0, 1000) ?? null,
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

  /** Conversa apagada: saem os arquivos e linhas dos NÃO salvos. Os salvos ficam, sem conversa. */
  async removeConversation(userId: string, conversationId: string): Promise<void> {
    await this.removeRows(userId, await semTabela(() => this.repos.anexos.unsavedOfConversation(userId, conversationId), []));
  }
  /** Todas as conversas apagadas de uma vez: mesma regra (salvos ficam). */
  async removeUnsaved(userId: string): Promise<void> {
    await this.removeRows(userId, await semTabela(() => this.repos.anexos.unsavedOfUser(userId), []));
  }
  /** Conta apagada: tudo sai, salvos inclusive. */
  async removeAll(userId: string): Promise<void> {
    await this.store.delPrefix(`u/${userId}/`);
    await semTabela(() => this.repos.anexos.deleteAll(userId), undefined);
  }
  /** Retenção de conversa parada: arquivos e linhas dos não salvos, antes de a conversa sair. */
  async removeFilesOfConversation(userId: string, conversationId: string): Promise<void> {
    await this.removeConversation(userId, conversationId);
  }
  private async removeRows(userId: string, rows: { id: string; storageKey: string }[]) {
    for (const r of rows) await this.store.del(r.storageKey).catch(() => undefined);
    await this.repos.anexos.deleteByIds(userId, rows.map((r) => r.id));
  }

  // ───── Aba Documentos ─────
  async library(userId: string, o: { filtro: "salvos" | "todos"; categoria?: string; q?: string; limit: number; offset: number }) {
    const { rows, total } = await semTabela(() => this.repos.anexos.library(userId, { salvos: o.filtro === "salvos", categoria: o.categoria, q: o.q, limit: o.limit, offset: o.offset }), { rows: [], total: 0 });
    return { documentos: rows.map(({ a, conversationTitle }) => ({ ...toDocumento(a), conversationTitle })), total, limit: o.limit, offset: o.offset };
  }

  async patch(userId: string, id: string, p: { salvo?: boolean; titulo?: string | null; categoria?: Categoria | null; observacao?: string | null }) {
    if (p.salvo === false) {
      const atual = await this.repos.anexos.get(userId, id);
      if (atual?.origem === "upload") throw badRequest("Documento enviado direto fica salvo. Para tirar da lista, apague.");
    }
    const row = await this.repos.anexos.update(userId, id, p);
    if (!row) throw notFound("Documento não encontrado.");
    const conversa = row.conversationId ? await this.repos.conversations.get(userId, row.conversationId) : undefined;
    return { ...toDocumento(row), conversationTitle: conversa?.title ?? null };
  }

  async remove(userId: string, id: string): Promise<void> {
    const row = await this.repos.anexos.get(userId, id);
    if (!row) throw notFound("Documento não encontrado.");
    await this.store.del(row.storageKey).catch(() => undefined);
    await this.repos.anexos.delete(userId, id);
  }

  /** Envio direto para a biblioteca: já nasce salvo. Mesmas regras do chat (formatos, 3 MB por arquivo, 200 MB por conta). */
  async upload(userId: string, anexo: ChatRequest["anexo"], extra: { titulo?: string | null; categoria?: Categoria | null; observacao?: string | null }) {
    const arquivo = arquivoDoPedido(anexo);
    if (!arquivo) throw badRequest("Envie uma foto, PDF ou arquivo.");
    if (arquivo.bytes.length === 0) throw badRequest("Arquivo vazio.");
    if (arquivo.bytes.length > MAX_FILE_BYTES) throw badRequest("Arquivo grande demais: o limite é 3 MB.");
    const ext = arquivo.nome.split(".").pop()?.toLowerCase() ?? "";
    if (anexo?.kind === "file" && !MIME_POR_EXTENSAO[ext]) throw badRequest("Formato não aceito. Envie foto, PDF, DOCX, XLSX, CSV, TXT ou XML.");
    await this.checkQuota(userId, arquivo.bytes.length);
    const meta = await this.save(userId, null, null, arquivo, { ...extra, salvo: true, origem: "upload" });
    const row = await this.repos.anexos.get(userId, meta.id);
    return { ...toDocumento(row!), conversationTitle: null };
  }

  async list(userId: string) { return semTabela(() => this.repos.anexos.list(userId), []); }

  // ───── Documentos citados no chat (@) e lidos pelas ferramentas ─────
  /** Metadados de documentos da conta, na ordem pedida. 404 se algum não for dela (ou não existir). */
  async metas(userId: string, ids: string[]): Promise<DocumentoMeta[]> {
    const out: DocumentoMeta[] = [];
    for (const id of [...new Set(ids)]) {
      const row = await semTabela(() => this.repos.anexos.get(userId, id), undefined);
      if (!row) throw notFound("Documento não encontrado.");
      out.push(toDocumentoMeta(row));
    }
    return out;
  }

  /** Metadados e bytes de um documento da conta. 404 se não for dela. */
  async read(userId: string, id: string): Promise<{ meta: DocumentoMeta; bytes: Buffer }> {
    const row = await semTabela(() => this.repos.anexos.get(userId, id), undefined);
    const f = row ? await this.store.get(row.storageKey) : null;
    if (!row || !f) throw notFound("Documento não encontrado.");
    return { meta: toDocumentoMeta(row), bytes: f.bytes };
  }

  /** Documentos para o modelo escolher: os salvos primeiro, depois os mais recentes. */
  async search(userId: string, o: { busca?: string; categoria?: string; limit: number }): Promise<DocumentoMeta[]> {
    const { rows } = await semTabela(() => this.repos.anexos.library(userId, { salvos: false, categoria: o.categoria, q: o.busca, limit: 50, offset: 0 }), { rows: [], total: 0 });
    const lista = rows.map(({ a }) => toDocumentoMeta(a));
    return [...lista.filter((d) => d.salvo), ...lista.filter((d) => !d.salvo)].slice(0, o.limit);
  }

  /**
   * Documentos que já foram pagos na cota de arquivos desta conversa: os citados com @, os lidos por ferramenta
   * (registrados na resposta) e os enviados nela. Ler de novo não gasta outra unidade.
   */
  async jaPagos(userId: string, conversationId: string | undefined): Promise<Set<string>> {
    const pagos = new Set<string>();
    if (!conversationId) return pagos;
    const conv = await this.repos.conversations.get(userId, conversationId);
    if (!conv) return pagos;
    for (const m of await this.repos.conversations.messages(conv.id)) {
      const d = m.data as { documentos?: { id?: string }[]; documentosLidos?: string[] } | null;
      for (const x of d?.documentos ?? []) if (x?.id) pagos.add(x.id);
      for (const id of d?.documentosLidos ?? []) pagos.add(id);
    }
    for (const a of await semTabela(() => this.repos.anexos.forConversation(conv.id), [])) pagos.add(a.id);
    return pagos;
  }
}

/** Documento citado no chat: o que fica na mensagem da pessoa e o que o modelo recebe de cabeçalho. */
export interface DocumentoMeta { id: string; titulo: string; nome: string; mime: string; categoria: Categoria | null; salvo: boolean; data: string }
export function toDocumentoMeta(a: AnexoRow): DocumentoMeta {
  return { id: a.id, titulo: a.titulo?.trim() || a.nome, nome: a.nome, mime: a.mime, categoria: a.categoria ?? null, salvo: a.salvo, data: a.createdAt.toISOString().slice(0, 10) };
}

/** O documento como a aba Documentos recebe. */
export function toDocumento(a: AnexoRow) {
  return {
    id: a.id, titulo: a.titulo, nome: a.nome, mime: a.mime, tamanho: a.tamanho, categoria: a.categoria, observacao: a.observacao,
    salvo: a.salvo, origem: a.origem, conversationId: a.conversationId, created_at: a.createdAt,
  };
}
