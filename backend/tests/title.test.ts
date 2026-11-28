// Título da conversa gerado pelo modelo, com queda para a mensagem cortada.
import { describe, expect, it } from "vitest";
import type { AnthropicMessageLike } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { cleanTitle, generateTitle } from "../src/chat/title.js";

const text = (t: string): AnthropicMessageLike => ({ content: [{ type: "text", text: t }], stop_reason: "end_turn" });

describe("título da conversa", () => {
  it("limpa aspas, pontuação final e linhas extras", () => {
    expect(cleanTitle('"Valor do DAS de novembro."\nexplicação')).toBe("Valor do DAS de novembro");
    expect(cleanTitle("  **Cobrança de cliente**  ")).toBe("Cobrança de cliente");
    expect(cleanTitle("")).toBeNull();
  });
  it("usa o modelo, com a mensagem como dado, e devolve o título limpo", async () => {
    const model = new ReplayModelClient([text("Apresentação e ajuda")]);
    expect(await generateTitle(model, "claude-haiku-5-5", "Ola tudo bem? quem é vc?")).toBe("Apresentação e ajuda");
    const sent = JSON.stringify(model.calls[0].messages);
    expect(sent).toContain("<mensagem>");
    expect(model.calls[0]).not.toHaveProperty("tools");
  });
  it("falha ou recusa → null (o chamador usa a mensagem cortada)", async () => {
    expect(await generateTitle(new ReplayModelClient([]), "claude-haiku-5-5", "oi")).toBeNull();
    expect(await generateTitle(new ReplayModelClient([{ content: [], stop_reason: "refusal" }]), "claude-haiku-5-5", "oi")).toBeNull();
  });
  it("demora → null, sem segurar a resposta", async () => {
    const slow = { createMessage: () => new Promise<AnthropicMessageLike>((r) => setTimeout(() => r(text("tarde")), 200)) };
    expect(await generateTitle(slow, "claude-haiku-5-5", "oi", 20)).toBeNull();
  });
});
