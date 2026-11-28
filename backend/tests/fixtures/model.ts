// ModelClient roteirizado: devolve as respostas em ordem. Só para testes.
import type { AnthropicMessageLike, ModelClient } from "../../src/agent/model.js";

/** Acabou o roteiro → lança REPLAY_EXHAUSTED. Guarda os params recebidos. */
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
