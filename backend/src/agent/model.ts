// src/agent/model.ts — ModelClient: Anthropic (live) ou roteiro gravado (replay).
import Anthropic from "@anthropic-ai/sdk";

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  // Haiku 5.5 raciocina por padrão: estes blocos precisam voltar intactos no histórico do loop.
  | { type: "thinking"; thinking: string; signature: string }
  | { type: "redacted_thinking"; data: string };

/** Ajustes por modelo. `effort` só existe do Haiku 5.5 em diante (no 4.5 a API recusa). */
export function modelOptions(modelId: string, maxTokens: number): { max_tokens: number; output_config?: { effort: "low" } } {
  if (!/^claude-haiku-5/.test(modelId)) return { max_tokens: maxTokens };
  // O raciocínio conta no max_tokens, então há folga; "low" mantém a latência curta.
  return { max_tokens: Math.max(maxTokens, 4000), output_config: { effort: "low" } };
}

export interface AnthropicMessageLike {
  content: ContentBlock[];
  stop_reason: "tool_use" | "end_turn" | "max_tokens" | "refusal" | "pause_turn" | string;
  /** Só vem preenchido quando stop_reason é "refusal". */
  stop_details?: { category?: string | null; explanation?: string | null } | null;
  usage?: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
}

export interface ModelClient {
  createMessage(params: Record<string, unknown>): Promise<AnthropicMessageLike>;
}

/** Devolve as respostas em ordem. Acabou → lança REPLAY_EXHAUSTED. Guarda os params recebidos (útil em testes). */
export class ReplayModelClient implements ModelClient {
  private i = 0;
  readonly calls: Record<string, unknown>[] = [];
  constructor(private readonly responses: AnthropicMessageLike[]) {}
  async createMessage(params: Record<string, unknown>): Promise<AnthropicMessageLike> {
    this.calls.push(params);
    if (this.i >= this.responses.length) throw new Error("REPLAY_EXHAUSTED");
    return this.responses[this.i++];
  }
}

export class AnthropicModelClient implements ModelClient {
  private readonly client: Anthropic;
  constructor(apiKey: string, opts: { timeoutMs?: number } = {}) {
    // Uma nova tentativa só: o padrão do SDK (2) pode triplicar a espera.
    this.client = new Anthropic({ apiKey, maxRetries: 1, ...(opts.timeoutMs ? { timeout: opts.timeoutMs } : {}) });
  }
  async createMessage(params: Record<string, unknown>): Promise<AnthropicMessageLike> {
    const r = await this.client.messages.create(params as unknown as Anthropic.MessageCreateParamsNonStreaming);
    return {
      content: r.content.flatMap((b): ContentBlock[] => {
        if (b.type === "text") return [{ type: "text", text: b.text }];
        if (b.type === "tool_use") return [{ type: "tool_use", id: b.id, name: b.name, input: b.input }];
        if (b.type === "thinking") return [{ type: "thinking", thinking: b.thinking, signature: b.signature }];
        if (b.type === "redacted_thinking") return [{ type: "redacted_thinking", data: b.data }];
        return [];
      }),
      stop_reason: r.stop_reason ?? "end_turn",
      stop_details: r.stop_reason === "refusal" ? ((r as unknown as { stop_details?: AnthropicMessageLike["stop_details"] }).stop_details ?? null) : null,
      usage: {
        input_tokens: r.usage.input_tokens, output_tokens: r.usage.output_tokens,
        cache_read_input_tokens: r.usage.cache_read_input_tokens ?? 0, cache_creation_input_tokens: r.usage.cache_creation_input_tokens ?? 0,
      },
    };
  }
}
