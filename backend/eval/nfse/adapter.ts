// PONTOS DE IMPORTAÇÃO do eval. Se a extração for renomeada/movida, ajuste só este arquivo.
// Cada ponto tenta o código atual do app e cai num fallback; `source` informa o que foi usado (vai para o relatório).
import { z } from "zod";

export const EXTRACT_TOOL = process.env.NFSE_EXTRACT_TOOL ?? "classify_and_extract_document";

export interface Setup {
  system: string;
  tools: Array<{ name: string; description: string; input_schema: Record<string, unknown> }>;
  buildUserContent: (input: { kind: "image"; mediaType: "image/jpeg" | "image/png"; base64: string; caption?: string }) => { role: "user"; content: unknown };
  modelOptions: (model: string, maxTokens: number) => Record<string, unknown>;
  maxTokens: number;
  profile: { cnpj: string; nome: string; nomeEmpresarial: string };
  source: Record<string, string>;
}

async function tryImport<T>(label: string, source: Record<string, string>, fn: () => Promise<T>): Promise<T | null> {
  try { const v = await fn(); source[label] = "app"; return v; } catch (e) { source[label] = `fallback (${String((e as Error).message).slice(0, 80)})`; return null; }
}

export async function loadSetup(): Promise<Setup> {
  const source: Record<string, string> = {};
  const demo = (await import("../../src/defaults/demo.js")).DEMO_PROFILE; // perfil do MEI da demonstração (Rafael)

  // 1) prompt + tools como o app monta (agent/tools.buildTools + rules.prompts via defaultRules)
  let system = ""; let tools: Setup["tools"] = []; let maxTokens = 1500;
  const rules = await tryImport("rules(defaultRules)", source, async () => (await import("../../src/rules/from-defaults.js")).defaultRules());
  if (rules) { system = rules.prompts.system; maxTokens = rules.params.maxTokens; }
  const built = rules && await tryImport("tools(agent/tools.buildTools)", source, async () => (await import("../../src/agent/tools.js")).buildTools(rules));
  if (built) tools = built as unknown as Setup["tools"];
  if (!tools.length) {
    const t = await tryImport("tools(harness/schemas+defaults/prompts)", source, async () => {
      const { TOOL_SCHEMAS } = await import("../../src/harness/schemas.js");
      const { TOOL_DESCRIPTIONS_DEFAULT, SYSTEM_PROMPT_DEFAULT } = await import("../../src/defaults/prompts.js");
      if (!system) system = SYSTEM_PROMPT_DEFAULT;
      return Object.entries(TOOL_SCHEMAS).map(([name, schema]) => {
        const json = z.toJSONSchema(schema as z.ZodType, { io: "input" }) as Record<string, unknown>; delete json.$schema;
        return { name, description: (TOOL_DESCRIPTIONS_DEFAULT as Record<string, string>)[name] ?? name, input_schema: json };
      });
    });
    if (t) tools = t as Setup["tools"];
  }
  if (!tools.some((t) => t.name === EXTRACT_TOOL)) throw new Error(`ferramenta ${EXTRACT_TOOL} não encontrada (ajuste eval/nfse/adapter.ts ou NFSE_EXTRACT_TOOL)`);

  // 2) mensagem do usuário (agent/graph.buildUserContent: imagem + legenda + PERFIL DO MEI)
  const graphBuild = await tryImport("buildUserContent(agent/graph)", source, async () => (await import("../../src/agent/graph.js")).buildUserContent);
  const buildUserContent: Setup["buildUserContent"] = graphBuild
    ? (i) => graphBuild(i as never, demo) as never
    : (i) => ({ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: i.mediaType, data: i.base64 } },
        { type: "text", text: `${i.caption ?? "Analise o documento da imagem."}\n\nPERFIL DO MEI:\n${JSON.stringify({ nomeEmpresarial: demo.nomeEmpresarial, cnpj: demo.cnpj, cnaePrincipal: demo.cnaePrincipal, tipoAtividade: demo.tipoAtividade, bairro: demo.bairro, municipio: demo.municipio, uf: demo.uf })}` }] });

  // 3) opções por modelo (agent/model.modelOptions)
  const mo = await tryImport("modelOptions(agent/model)", source, async () => (await import("../../src/agent/model.js")).modelOptions);
  const modelOptions: Setup["modelOptions"] = mo ? (m, t) => mo(m, t) : (_m, t) => ({ max_tokens: t });

  return { system, tools, buildUserContent, modelOptions, maxTokens, profile: demo, source };
}
