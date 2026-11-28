// Contrato HTTP do chat (POST /api/chat). O frontend consome exatamente isto.
import { z } from "zod";
import type { AgentRunResponse, AuditEvent } from "../contracts/index.js";
import type { AcaoChat, Fact, SourceRef } from "./types.js";

export const chatRequestSchema = z.object({
  mensagem: z.string().trim().min(1).max(4000),
  anexo: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("image"), mediaType: z.enum(["image/jpeg", "image/png"]), base64: z.string().min(1), nome: z.string().max(200).optional() }),
    z.object({ kind: z.literal("text"), texto: z.string().min(1).max(6000) }),
    // PDF: tipo real, tamanho e páginas são conferidos no servidor (engines/arquivos.ts).
    z.object({ kind: z.literal("pdf"), base64: z.string().min(1), nome: z.string().max(200).optional() }),
    // Outros arquivos (DOCX, XLSX, CSV, TXT, MD, JSON): o texto é extraído no servidor (chat/files.ts).
    z.object({ kind: z.literal("file"), nome: z.string().trim().min(1).max(200), base64: z.string().min(1) }),
    // XML de NFS-e nacional ou NF-e: lido sem o modelo (engines/nota-xml.ts).
    z.object({ kind: z.literal("xml"), texto: z.string().min(1).max(1_000_000) }),
  ]).optional(),
  // O servidor não guarda a conversa. O histórico dá contexto, mas nunca serve de evidência.
  historico: z.array(z.object({ papel: z.enum(["usuario", "assistente"]), texto: z.string().max(4000) })).max(40).optional(),
  now: z.iso.date().optional(),
  /** Conversa em andamento. Sem ela, o primeiro turno cria uma nova. */
  conversationId: z.string().regex(/^cv_[0-9a-f]{16}$/).optional(),
  /** Documentos da pessoa citados com @ (ids de anexos). No máximo 3; todos precisam ser dela. */
  documentos: z.array(z.string().trim().min(1).max(40)).max(3).optional(),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export interface ChatResponse {
  turnId: string;
  status: "OK" | "RESERVA" | "FORA_DO_ESCOPO" | "DOCUMENTO";
  resposta: { texto: string; paragrafos: { texto: string; evidencias: string[] }[]; perguntas: string[]; avisos: string[] };
  fatos: Fact[];
  fontes: SourceRef[];
  acoesPropostas: AcaoChat[];
  /** Mensagens de cobrança prontas (texto do código). Nada é enviado: a pessoa abre o link. */
  cobrancas?: { cliente: string; mensagem: string; waLink: string }[];
  /** Presente quando a mensagem passou pelo pipeline de documento (cartões e conferência). */
  documento?: AgentRunResponse;
  /** Documentos que o modelo abriu sozinho neste turno (ler_documento). Já pagos na cota desta conversa. */
  documentosLidos?: string[];
  trace: AuditEvent[];
  metrics: { modelCalls: number; toolCalls: number; blocks: number; fallbacks: number; latencyMs: number; inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number; modelId: string };
}
