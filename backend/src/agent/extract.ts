// Extração isolada: só a 1ª ferramenta (classify_and_extract_document), com os mesmos guards do harness.
// Usada pela avaliação de precisão (eval) e útil para depurar leituras sem rodar o grafo inteiro.
import type { AgentRunRequest, ExtractionInput, GuardResult, LedgerSnapshot, MeiProfile, NormalizedExtraction, PapelNota } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";
import { handleToolCall, initialRunState } from "../harness/index.js";
import { buildTools } from "./tools.js";
import { buildUserContent } from "./graph.js";
import { modelOptions, type ContentBlock, type ModelClient } from "./model.js";
import { comRotacao, flagRotacionado, motivosDeEscalonamento, NUDGE_ESCALONAMENTO, pendenciasDaLeitura, proximoPasse } from "./escalation.js";

/** Perfil sem CNPJ: o papel da nota sai INDEFINIDO. Passe o perfil real para medir a detecção de papel. */
export const PERFIL_NEUTRO: MeiProfile = {
  nome: "", nomeEmpresarial: "", cnpj: "", cnaePrincipal: "", tipoAtividade: "SERVICOS", dataAbertura: "2020-01-01",
  optanteSimeiDesde: "2020-01-01", bairro: "", municipio: "Rio de Janeiro", uf: "RJ", chavePix: "", incompleto: true,
};

export interface ExtractDocumentResult {
  /** A extração passou nos guards? */
  ok: boolean;
  /** O input do modelo na leitura aceita (valores em reais, como o modelo mandou). */
  input: ExtractionInput | null;
  normalized: NormalizedExtraction | null;
  papel: PapelNota | null;
  /** Resultado dos guards da leitura aceita. */
  guardResults: GuardResult[];
  /** Chamadas ao modelo. */
  attempts: number;
  usage: { inputTokens: number; outputTokens: number };
  /** Modelo de cada chamada, em ordem (o 2º aparece quando houve escalonamento). */
  modelos: string[];
  /** Releituras: motivo e rotação aplicada. */
  escalonamentos: { motivos: string[]; rotacao: number }[];
}

/**
 * extractDocument(input, rules, model, opts?)
 * Leitura em duas passadas, como o grafo: 1) modelo padrão (`rules.params.modelId`, ferramenta forçada); o harness confere
 * (schema, soma, líquido, Módulo 11, citação) e o código confere campos obrigatórios, confiança >= 0.75 e chave de acesso;
 * 2) se algo falhar numa imagem/PDF, relê com `rules.params.modelIdVisao` (tool_choice auto + lembrete), girando a imagem
 * se o modelo disse que o documento está rotacionado. Texto digitado: sem escalonamento, só nova tentativa após bloqueio.
 */
export async function extractDocument(
  input: AgentRunRequest["input"], rules: Rules, model: ModelClient,
  opts: { profile?: MeiProfile; ledger?: LedgerSnapshot; now?: string; maxAttempts?: number } = {},
): Promise<ExtractDocumentResult> {
  const profile = opts.profile ?? PERFIL_NEUTRO;
  const now = opts.now ?? new Date().toISOString().slice(0, 10);
  const ctx = {
    runId: "r_extract", profile, ledger: opts.ledger ?? { ano: Number(now.slice(0, 4)), notas: [], despesas: [] }, now,
    rawInputText: input.kind === "text" ? input.text : (input.caption ?? ""), inputKind: input.kind, state: initialRunState(), rules,
  };
  const tools = buildTools(rules);
  let messages: { role: "user" | "assistant"; content: unknown }[] = [buildUserContent(input, profile)];
  const usage = { inputTokens: 0, outputTokens: 0 };
  const modelos: string[] = [];
  const escalonamentos: ExtractDocumentResult["escalonamentos"] = [];
  const max = opts.maxAttempts ?? 5;
  const vazio = (attempts: number): ExtractDocumentResult => ({ ok: false, input: null, normalized: null, papel: null, guardResults: [], attempts, usage, modelos, escalonamentos });
  let best: ExtractDocumentResult | null = null;
  let last = vazio(0);
  let passe = 0, rotacao: 0 | 90 | 270 = 0, rotFlag = false, melhorN = Infinity;
  for (let attempt = 1; attempt <= max; attempt++) {
    const modelId = passe > 0 ? rules.params.modelIdVisao : rules.params.modelId;
    modelos.push(modelId);
    const resp = await model.createMessage({
      model: modelId, ...modelOptions(modelId, rules.params.maxTokens),
      system: passe > 0 ? `${rules.prompts.system}\n${NUDGE_ESCALONAMENTO}` : rules.prompts.system, tools,
      tool_choice: passe > 0 ? { type: "auto" } : { type: "tool", name: "classify_and_extract_document" }, messages,
    });
    usage.inputTokens += resp.usage?.input_tokens ?? 0;
    usage.outputTokens += resp.usage?.output_tokens ?? 0;
    const tu = resp.content.find((b): b is Extract<ContentBlock, { type: "tool_use" }> => b.type === "tool_use" && b.name === "classify_and_extract_document");
    if (!tu) return best ?? { ...last, attempts: attempt };
    const decision = handleToolCall("classify_and_extract_document", tu.input, ctx);
    last = {
      ok: decision.status === "PASS", input: tu.input as ExtractionInput,
      normalized: decision.nextState.extraction, papel: decision.nextState.extraction?.papel ?? null,
      guardResults: decision.guardResults, attempts: attempt, usage, modelos, escalonamentos,
    };
    const motivos = motivosDeEscalonamento(tu.input, decision);
    // Girada 90° e o modelo ainda vê o documento deitado: era para o outro lado.
    if (passe === 1 && rotacao === 90 && flagRotacionado(tu.input)) motivos.push("documento ainda rotacionado");
    if (passe === 0) rotFlag = flagRotacionado(tu.input);
    // Fica com a leitura que passou e tem menos pendências (empate: a mais recente).
    const pend = pendenciasDaLeitura(motivos, decision);
    if (last.ok && pend <= melhorN) { best = last; melhorN = pend; }
    const proximo = proximoPasse({ kind: input.kind, passe, rotacionado: rotFlag, rotacaoAtual: rotacao, motivos });
    if (proximo) {
      const girada = await comRotacao(input, proximo.rotacao);
      rotacao = girada ? proximo.rotacao : 0;
      escalonamentos.push({ motivos, rotacao });
      passe += 1;
      messages = [buildUserContent(girada ?? input, profile)];
      continue;
    }
    if (decision.status !== "BLOCKED") return best ?? last;
    messages = [...messages, { role: "assistant", content: resp.content },
      { role: "user", content: [{ type: "tool_result", tool_use_id: tu.id, content: decision.toolResultContent, is_error: true }] }];
  }
  return best ?? last;
}
