// Mede os tokens de entrada de um turno típico do chat, com a contagem oficial da API (messages.countTokens).
// countTokens não gera texto e não cobra como uma chamada ao modelo. Nenhuma chamada de geração é feita aqui.
// Uso: npx tsx eval/tokens.ts   (precisa de ANTHROPIC_API_KEY em backend/.env)
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import type { AnthropicMessageLike, ModelClient } from "../src/agent/model.js";
import { runChatTurn } from "../src/chat/loop.js";
import { CHAT_TOOLS } from "../src/chat/tools/index.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { createHttpClient } from "../src/integrations/http.js";

const NOW = "2026-11-28";
const HISTORICO = Array.from({ length: 5 }, (_, i) => [
  { papel: "usuario" as const, texto: ["posso contratar um funcionário?", "e o que acontece com o DAS se eu contratar?", "preciso de inscrição estadual para vender produto?", "como funciona o perdão da dívida do INSS?", "qual o prazo da declaração anual?"][i] },
  { papel: "assistente" as const, texto: "Sim, o MEI pode ter um empregado que receba um salário mínimo ou o piso da categoria. Você continua pagando o DAS normal e passa a recolher também o INSS do empregado e o FGTS, e precisa informar o eSocial todo mês. Se quiser, posso explicar cada obrigação em detalhe e o que muda no seu caso." },
]).flat();

/** Roteiro: consulta teto, DAS e legislação no 1º passo; o 2º passo só é gravado (a geração não é chamada). */
function recorder(calls: Record<string, unknown>[]): ModelClient {
  return {
    async createMessage(params): Promise<AnthropicMessageLike> {
      calls.push(params);
      if (calls.length === 1) {
        return { stop_reason: "tool_use", content: [
          { type: "tool_use", id: "t1", name: "buscar_legislacao", input: { consulta: "contratar funcionário empregado MEI" } },
          { type: "tool_use", id: "t2", name: "consultar_teto_mei", input: {} },
          { type: "tool_use", id: "t3", name: "calcular_das", input: {} },
        ] };
      }
      throw new Error("fim do roteiro");
    },
  };
}

export async function montarPedidos() {
  const calls: Record<string, unknown>[] = [];
  const rules = defaultRules();
  await runChatTurn({ mensagem: "posso contratar um funcionário e quanto falta pro teto?", historico: HISTORICO }, {
    model: recorder(calls), rules, tools: CHAT_TOOLS, now: NOW, profile: DEMO_PROFILE, ledger: buildDemoLedger(),
    http: createHttpClient(async () => { throw new Error("sem rede"); }),
  });
  return { calls, modelId: rules.params.modelId };
}

async function main() {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) throw new Error("ANTHROPIC_API_KEY ausente");
  const client = new Anthropic({ apiKey: key });
  const { calls, modelId } = await montarPedidos();
  const count = async (p: Record<string, unknown>, only?: "tools" | "system") => {
    const body: Record<string, unknown> = { model: modelId, messages: only ? [{ role: "user", content: "x" }] : p.messages };
    if (only !== "tools" && p.system) body.system = p.system;
    if (only !== "system" && p.tools) body.tools = p.tools;
    if (only === "tools") delete body.system;
    if (only === "system") delete body.tools;
    return (await client.messages.countTokens(body as unknown as Anthropic.MessageCountTokensParams)).input_tokens;
  };
  const base = await client.messages.countTokens({ model: modelId, messages: [{ role: "user", content: "x" }] });
  const tools = (await count(calls[0], "tools")) - base.input_tokens;
  const system = (await count(calls[0], "system")) - base.input_tokens;
  const passo1 = await count(calls[0]);
  const passo2 = await count(calls[1]);
  // Custo em "tokens de entrada equivalentes" (leitura de cache 0,1x; escrita 1,25x; normal 1x), com o cache do prefixo
  // (ferramentas + instruções) já quente ou frio. O 2º passo lê o 1º inteiro e grava só o que é novo.
  const prefixo = tools + system;
  const quente = prefixo * 0.1 + (passo1 - prefixo) * 1.25 + passo1 * 0.1 + (passo2 - passo1) * 1.25;
  const frio = passo1 * 1.25 + passo1 * 0.1 + (passo2 - passo1) * 1.25;
  const out = { modelo: modelId, tools, system, passo1, passo2, totalDoTurno: passo1 + passo2, prefixoFixo: prefixo, equivalenteCacheQuente: Math.round(quente), equivalenteCacheFrio: Math.round(frio) };
  console.log(JSON.stringify(out, null, 2));
}
if (process.argv[1]?.endsWith("tokens.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
