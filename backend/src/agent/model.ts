// src/agent/model.ts — ModelClient: Anthropic (live) ou roteiro gravado (replay).
import Anthropic from "@anthropic-ai/sdk";

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown };

export interface AnthropicMessageLike {
  content: ContentBlock[];
  stop_reason: "tool_use" | "end_turn" | "max_tokens" | string;
  usage?: { input_tokens: number; output_tokens: number };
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
  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }
  async createMessage(params: Record<string, unknown>): Promise<AnthropicMessageLike> {
    const r = await this.client.messages.create(params as unknown as Anthropic.MessageCreateParamsNonStreaming);
    return {
      content: r.content.flatMap((b): ContentBlock[] => {
        if (b.type === "text") return [{ type: "text", text: b.text }];
        if (b.type === "tool_use") return [{ type: "tool_use", id: b.id, name: b.name, input: b.input }];
        return [];
      }),
      stop_reason: r.stop_reason ?? "end_turn",
      usage: { input_tokens: r.usage.input_tokens, output_tokens: r.usage.output_tokens },
    };
  }
}
