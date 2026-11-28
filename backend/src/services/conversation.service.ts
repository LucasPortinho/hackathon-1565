// Conversas do chat, por usuário. Cada turno grava a pergunta e a resposta; o histórico do modelo sai daqui.
import { randomBytes } from "node:crypto";
import type { Repositories } from "../repositories/index.js";
import type { MessageRow } from "../repositories/account.repo.js";
import type { ChatRequest, ChatResponse } from "../chat/contract.js";
import { CHAT_LIMITS } from "../chat/loop.js";
import { notFound } from "./errors.js";
import type { UsoIaService } from "./uso-ia.service.js";
import { AnthropicModelClient, type ModelClient } from "../agent/model.js";
import { generateTitle } from "../chat/title.js";
import type { ConfigService } from "./config.service.js";
import { arquivoDoPedido, metaDoDocumento, type AnexoMeta, type AnexoService, type DocumentoMeta } from "./anexo.service.js";

const id = (p: string) => p + randomBytes(8).toString("hex");

export function titleFrom(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 60 ? t.slice(0, 58).trimEnd() + "…" : t || "Nova conversa";
}

/** Mensagem como o frontend recebe. */
/** Documento citado com @ na mensagem da pessoa: o que fica gravado (id e dados do momento do envio). */
export type DocumentoCitado = Pick<DocumentoMeta, "id" | "titulo" | "nome" | "mime" | "categoria">;

export const toMessage = (m: MessageRow) => ({
  id: m.id, role: m.role, text: m.text, data: m.data ?? null,
  /** Arquivo anexado à mensagem do usuário (o conteúdo vem de GET /api/anexos/:id). */
  anexo: m.role === "user" ? ((m.data as { anexo?: AnexoMeta } | null)?.anexo ?? null) : null,
  /** Documentos citados com @ (o conteúdo vem de GET /api/anexos/:id). */
  documentos: m.role === "user" ? ((m.data as { documentos?: DocumentoCitado[] } | null)?.documentos ?? []) : [], decided: m.decided ?? {}, hasAttachment: m.hasAttachment, createdAt: m.createdAt,
});

export class ConversationService {
  constructor(private readonly repos: Repositories, private readonly opts: { config?: ConfigService; titleModel?: () => ModelClient | null; usoIa?: UsoIaService; anexos?: AnexoService } = {}) {}

  /** Título curto gerado pelo modelo a partir da primeira mensagem. Sem chave ou com falha: a própria mensagem, cortada. */
  async suggestTitle(mensagem: string, userId?: string): Promise<string> {
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    const base = this.opts.titleModel ? this.opts.titleModel() : key ? new AnthropicModelClient(key, { timeoutMs: 6000 }) : null;
    const model = base && userId && this.opts.usoIa ? this.opts.usoIa.wrap(base, { userId, fonte: "titulo", refId: null }) : base;
    if (!model || !this.opts.config) return titleFrom(mensagem);
    const rules = await this.opts.config.loadRules();
    return (await generateTitle(model, rules.params.modelId, mensagem)) ?? titleFrom(mensagem);
  }

  list(userId: string) { return this.repos.conversations.list(userId); }

  async get(userId: string, conversationId: string) {
    const conv = await this.repos.conversations.get(userId, conversationId);
    if (!conv) throw notFound("Conversa não encontrada.");
    // O anexo da mensagem é uma foto do momento do envio; "salvo" vem do estado atual (aba Documentos).
    const salvos = new Map((await this.repos.anexos.forConversation(conv.id).catch(() => [])).map((a) => [a.id, a.salvo]));
    const messages = (await this.repos.conversations.messages(conv.id)).map(toMessage).map((m) => (m.anexo ? { ...m, anexo: { ...m.anexo, salvo: salvos.get(m.anexo.id) ?? false } } : m));
    return { id: conv.id, title: conv.title, updatedAt: conv.updatedAt, messages };
  }

  /** Apaga a conversa e as análises não confirmadas dela (LGPD). Registros confirmados ficam no ledger. */
  async remove(userId: string, conversationId: string) {
    await this.repos.runs.deleteUnconfirmedOfConversation(userId, conversationId);
    await this.opts.anexos?.removeConversation(userId, conversationId);
    await this.repos.conversations.delete(userId, conversationId);
  }
  async removeAll(userId: string) {
    for (const c of await this.repos.conversations.list(userId, 10_000)) await this.repos.runs.deleteUnconfirmedOfConversation(userId, c.id);
    await this.opts.anexos?.removeUnsaved(userId); // os salvos na aba Documentos ficam
    await this.repos.conversations.deleteAll(userId);
  }

  /** Histórico para o modelo, montado do banco (o servidor é a fonte, não o navegador). */
  async history(userId: string, conversationId: string | undefined): Promise<NonNullable<ChatRequest["historico"]>> {
    if (!conversationId) return [];
    const conv = await this.repos.conversations.get(userId, conversationId);
    if (!conv) throw notFound("Conversa não encontrada.");
    const rows = await this.repos.conversations.messages(conv.id);
    return rows.slice(-CHAT_LIMITS.historyTurns).map((m) => ({ papel: m.role === "user" ? "usuario" : "assistente", texto: m.text.slice(0, 3000) }));
  }

  /** Grava a pergunta e a resposta juntas, só depois que o turno deu certo. Cria a conversa no primeiro turno. */
  async appendTurn(userId: string, conversationId: string | undefined, req: ChatRequest, res: ChatResponse, title?: string) {
    let convId = conversationId;
    if (!convId) {
      convId = id("cv_");
      await this.repos.conversations.insert({ id: convId, userId, title: title ?? titleFrom(req.mensagem) });
    }
    const userMsg: { id: string; conversationId: string; role: "user"; text: string; hasAttachment: boolean; data?: { anexo?: AnexoMeta; documentos?: DocumentoCitado[] } } =
      { id: id("m_"), conversationId: convId, role: "user", text: req.mensagem, hasAttachment: !!req.anexo };
    // Documentos citados com @: ids e dados ficam na mensagem, como o anexo. Já foram conferidos (da pessoa) no turno.
    let documentos: DocumentoCitado[] = [];
    if (req.documentos?.length && this.opts.anexos) {
      try {
        documentos = (await this.opts.anexos.metas(userId, req.documentos)).map(({ id, titulo, nome, mime, categoria }) => ({ id, titulo, nome, mime, categoria }));
        if (documentos.length) userMsg.data = { documentos };
      } catch (err) {
        console.error("documentos citados não gravados:", err instanceof Error ? err.message : err);
      }
    }
    // O arquivo original fica guardado, ligado a esta mensagem. Se não der para guardar, a conversa segue sem ele.
    let anexo: AnexoMeta | undefined;
    const arquivo = arquivoDoPedido(req.anexo);
    if (arquivo && this.opts.anexos) {
      try {
        anexo = await this.opts.anexos.save(userId, convId, userMsg.id, arquivo, metaDoDocumento(res.documento));
        userMsg.data = { ...userMsg.data, anexo };
      } catch (err) {
        console.error("anexo não guardado:", err instanceof Error ? err.message : err);
      }
    }
    const aiMsg = { id: id("m_"), conversationId: convId, role: "assistant" as const, text: res.resposta.texto, data: res };
    // created_at do usuário antes do da resposta, mesmo se gravados no mesmo milissegundo.
    const now = Date.now();
    await this.repos.conversations.insertMessages([{ ...userMsg, createdAt: new Date(now) }, { ...aiMsg, createdAt: new Date(now + 1) }]);
    await this.repos.conversations.touch(convId);
    return { conversationId: convId, userMessageId: userMsg.id, messageId: aiMsg.id, ...(anexo ? { anexo } : {}), ...(documentos.length ? { documentos } : {}) };
  }

  /** "open" apaga a decisão (ex.: a pessoa desfez a confirmação). */
  async decide(userId: string, conversationId: string, messageId: string, runId: string, state: "done" | "skipped" | "open") {
    const conv = await this.repos.conversations.get(userId, conversationId);
    if (!conv) throw notFound("Conversa não encontrada.");
    const msg = await this.repos.conversations.message(conv.id, messageId);
    if (!msg) throw notFound("Mensagem não encontrada.");
    const { [runId]: _old, ...rest } = msg.decided ?? {};
    await this.repos.conversations.setDecided(msg.id, state === "open" ? rest : { ...rest, [runId]: state });
  }
}
