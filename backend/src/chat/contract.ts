// Contrato HTTP do chat (POST /api/chat). O frontend consome exatamente isto.
import { z } from "zod";
import type { AgentRunResponse, AuditEvent } from "../contracts/index.js";
import type { Fact, SourceRef } from "./types.js";

export const chatRequestSchema = z.object({
  mensagem: z.string().trim().min(1).max(4000),
  anexo: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("image"), mediaType: z.enum(["image/jpeg", "image/png"]), base64: z.string().min(1) }),
    z.object({ kind: z.literal("text"), texto: z.string().min(1).max(6000) }),
  ]).optional(),
  // O servidor não guarda a conversa. O histórico dá contexto, mas nunca serve de evidência.
  historico: z.array(z.object({ papel: z.enum(["usuario", "assistente"]), texto: z.string().max(4000) })).max(40).optional(),
  now: z.iso.date().optional(),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export interface ChatResponse {
  turnId: string;
  status: "OK" | "RESERVA" | "FORA_DO_ESCOPO" | "DOCUMENTO";
  resposta: { texto: string; paragrafos: { texto: string; evidencias: string[] }[]; perguntas: string[]; avisos: string[] };
  fatos: Fact[];
  fontes: SourceRef[];
  acoesPropostas: { tipo: "CONFIRMAR_REGISTRO"; runId: string; rotulo: string }[];
  /** Presente quando a mensagem passou pelo pipeline de documento (cartões e conferência). */
  documento?: AgentRunResponse;
  trace: AuditEvent[];
  metrics: { modelCalls: number; toolCalls: number; blocks: number; fallbacks: number; latencyMs: number; inputTokens: number; outputTokens: number; modelId: string };
}
