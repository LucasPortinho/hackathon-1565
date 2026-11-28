// Confere o cache de prompt com UM turno ao vivo (várias requisições da mesma pergunta): o 1º passo grava o prefixo
// (ferramentas + instruções), os seguintes leem. Gasta centavos. Uso: npx tsx eval/cache-live.ts
// Roda só o loop do chat com dados de demonstração; não toca em banco nem sobe o servidor.
import "dotenv/config";
import { AnthropicModelClient, type AnthropicMessageLike, type ModelClient } from "../src/agent/model.js";
import { runChatTurn } from "../src/chat/loop.js";
import { CHAT_TOOLS } from "../src/chat/tools/index.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { createHttpClient } from "../src/integrations/http.js";

const key = process.env.ANTHROPIC_API_KEY?.trim();
if (!key) throw new Error("ANTHROPIC_API_KEY ausente");
const real = new AnthropicModelClient(key, { timeoutMs: 40_000 });
const linhas: string[] = [];
const model: ModelClient = {
  async createMessage(params): Promise<AnthropicMessageLike> {
    const r = await real.createMessage(params);
    const u = r.usage!;
    linhas.push(`requisição ${linhas.length + 1}: input=${u.input_tokens} cache_creation=${u.cache_creation_input_tokens} cache_read=${u.cache_read_input_tokens} output=${u.output_tokens} stop=${r.stop_reason}`);
    return r;
  },
};
const res = await runChatTurn({ mensagem: "posso contratar um funcionário sendo MEI?" }, {
  model, rules: defaultRules(), tools: CHAT_TOOLS, now: "2026-11-28", profile: DEMO_PROFILE, ledger: buildDemoLedger(), http: createHttpClient(),
});
console.log(linhas.join("\n"));
console.log("status:", res.status, "| modelCalls:", res.metrics.modelCalls, "| blocks:", res.metrics.blocks);
console.log("total: input", res.metrics.inputTokens, "| cache_write", res.metrics.cacheWriteTokens, "| cache_read", res.metrics.cacheReadTokens, "| output", res.metrics.outputTokens);
console.log(res.resposta.texto.slice(0, 300));
