// src/agent/graph.ts — loop agêntico em LangGraph (FLOW-01 §4).
// Nós: model (Haiku) → tools (cada tool_use passa pelo Harness) → finalize (entregável + trace).
// O loop não valida nada: toda decisão é de harness.handleToolCall.
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { AgentRunRequest, AgentRunResponse, AuditEvent, LedgerSnapshot, MeiProfile, ToolName } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";
import type { RunContext } from "../harness/context.js";
import { handleToolCall, initialRunState, isRunComplete, finalizeRun } from "../harness/index.js";
import { decisionToEvents, finalEvents } from "../harness/trace.js";
import { buildTools } from "./tools.js";
import { applyMathDrift } from "./fault.js";
import { modelOptions, type AnthropicMessageLike, type ContentBlock, type ModelClient } from "./model.js";

type Message = { role: "user" | "assistant"; content: unknown };
type ToolUse = Extract<ContentBlock, { type: "tool_use" }>;
type Final = ReturnType<typeof finalizeRun>;

const TOOL_CALL_TITLE: Record<ToolName, string> = {
  classify_and_extract_document: "Haiku → extrair documento",
  audit_rio_fiscal_compliance: "Haiku → auditar enquadramento",
  sync_crm_and_treasury: "Haiku → registrar no caixa",
};

const GraphState = Annotation.Root({
  messages: Annotation<Message[]>({ reducer: (_a, b) => b, default: () => [] }),
  ctx: Annotation<RunContext>({ reducer: (_a, b) => b }),
  trace: Annotation<AuditEvent[]>({ reducer: (a, b) => [...a, ...b], default: () => [] }),
  step: Annotation<number>({ reducer: (_a, b) => b, default: () => 0 }),
  pendingToolUses: Annotation<ToolUse[]>({ reducer: (_a, b) => b, default: () => [] }),
  faultPending: Annotation<boolean>({ reducer: (_a, b) => b, default: () => false }),
  stepLimitHit: Annotation<boolean>({ reducer: (_a, b) => b, default: () => false }),
  final: Annotation<Final | null>({ reducer: (_a, b) => b, default: () => null }),
});

export interface RunDeps {
  rules: Rules;
  model: ModelClient;
  now: string;
  runId: string;
  clock?: () => number;
}

/** O que o modelo precisa do perfil para ler o documento. Chave Pix e nome da pessoa física não vão (LGPD, SPEC §7.2 CA-LGPD-3). */
export function profileForModel(p: MeiProfile) {
  return { nomeEmpresarial: p.nomeEmpresarial, cnpj: p.cnpj, cnaePrincipal: p.cnaePrincipal, tipoAtividade: p.tipoAtividade, bairro: p.bairro, municipio: p.municipio, uf: p.uf };
}

export function buildUserContent(input: AgentRunRequest["input"], profile: MeiProfile): Message {
  const perfil = `PERFIL DO MEI:\n${JSON.stringify(profileForModel(profile))}`;
  if (input.kind === "text") {
    return { role: "user", content: [{ type: "text", text: `${input.text}\n\n${perfil}` }] };
  }
  // PDF vai como bloco "document" (a API lê texto e páginas); imagem como "image".
  const file = input.kind === "pdf"
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: input.base64 } }
    : { type: "image", source: { type: "base64", media_type: input.mediaType, data: input.base64 } };
  const pedido = input.caption ?? (input.kind === "pdf" ? "Analise o documento em PDF." : "Analise o documento da imagem.");
  return { role: "user", content: [file, { type: "text", text: `${pedido}\n\n${perfil}` }] };
}

export async function runAgent(req: AgentRunRequest, deps: RunDeps): Promise<AgentRunResponse> {
  const clock = deps.clock ?? (() => Date.now());
  const startedAt = clock();
  const runId = deps.runId;
  const rawInputText = req.input.kind === "text" ? req.input.text : (req.input.caption ?? "");
  const usage = { modelCalls: 0, inputTokens: 0, outputTokens: 0 };
  const tsMs = () => clock() - startedAt;

  const rules = deps.rules;
  const tools = buildTools(rules);
  const initialCtx: RunContext = {
    runId, profile: req.profile, ledger: req.ledger as LedgerSnapshot, now: deps.now, rawInputText, state: initialRunState(), rules,
  };

  const modelNode = async (s: typeof GraphState.State): Promise<Partial<typeof GraphState.State>> => {
    const step = s.step + 1;
    if (step > rules.params.maxSteps) return { step, pendingToolUses: [], stepLimitHit: true };

    const resp: AnthropicMessageLike = await deps.model.createMessage({
      model: rules.params.modelId,
      ...modelOptions(rules.params.modelId, rules.params.maxTokens),
      system: rules.prompts.system,
      tools,
      tool_choice: step === 1 ? { type: "tool", name: "classify_and_extract_document" } : { type: "auto" },
      messages: s.messages,
    });
    usage.modelCalls += 1;
    usage.inputTokens += resp.usage?.input_tokens ?? 0;
    usage.outputTokens += resp.usage?.output_tokens ?? 0;

    const toolUses = resp.content.filter((b): b is ToolUse => b.type === "tool_use");
    const planText = resp.content.find((b): b is Extract<ContentBlock, { type: "text" }> => b.type === "text")?.text.trim();
    const events: AuditEvent[] = [];
    if (planText) {
      const firstLine = planText.split("\n")[0];
      events.push(makeEvent(runId, s.trace.length, step, tsMs(), {
        type: "AGENT_PLAN", status: "INFO", title: clip60(firstLine), message: planText,
      }));
    }
    return {
      step,
      messages: [...s.messages, { role: "assistant", content: resp.content }],
      pendingToolUses: toolUses,
      trace: events,
    };
  };

  const toolsNode = async (s: typeof GraphState.State): Promise<Partial<typeof GraphState.State>> => {
    let ctx = s.ctx;
    let messages = s.messages;
    let faultPending = s.faultPending;
    const events: AuditEvent[] = [];
    const results: ContentBlock[] = [];
    const baseSeq = s.trace.length;
    let blockedThisTurn = false;

    for (const tu of s.pendingToolUses) {
      const toolName = tu.name as ToolName;
      if (blockedThisTurn) {
        results.push({ type: "tool_result", tool_use_id: tu.id, content: "Corrija a ferramenta anterior primeiro.", is_error: true } as unknown as ContentBlock);
        continue;
      }
      events.push(makeEvent(runId, baseSeq + events.length, s.step, tsMs(), {
        type: "TOOL_CALL", status: "INFO", tool: toolName, title: TOOL_CALL_TITLE[toolName] ?? tu.name,
        message: `Chamada ${tu.name}`,
      }));

      let input = tu.input;
      // Chaos: só na 1ª extração do run, e reescreve o tool_use no histórico para o modelo ver a própria saída errada.
      if (toolName === "classify_and_extract_document" && faultPending) {
        faultPending = false;
        if (req.faultInjection === "MATH_DRIFT_FIRST_CALL") {
          const mutated = applyMathDrift(input);
          if (mutated) {
            input = mutated;
            messages = rewriteToolUseInput(messages, tu.id, mutated);
            events.push(makeEvent(runId, baseSeq + events.length, s.step, tsMs(), {
              type: "FAULT_INJECTED", status: "INFO", tool: toolName, title: "🧪 Chaos: +R$ 50,00 no item 1",
              message: "Injeção de falha de aritmética na 1ª extração (teste do Harness).",
            }));
          }
        }
      }

      const previouslyBlocked = (ctx.state.blockedAttempts[toolName] ?? 0) > 0;
      const decision = handleToolCall(tu.name, input, ctx);
      events.push(...decisionToEvents(decision, {
        runId, step: s.step, seqStart: baseSeq + events.length, tsMs: tsMs(), previouslyBlocked,
      }));
      ctx = { ...ctx, state: decision.nextState };
      results.push({ type: "tool_result", tool_use_id: tu.id, content: decision.toolResultContent, is_error: decision.isError } as unknown as ContentBlock);

      if (decision.status === "BLOCKED") blockedThisTurn = true;
      if (decision.status === "HARD_STOP") break;
    }

    return {
      ctx,
      messages: results.length ? [...messages, { role: "user", content: results }] : messages,
      trace: events,
      faultPending,
      pendingToolUses: [],
    };
  };

  const finalizeNode = async (s: typeof GraphState.State): Promise<Partial<typeof GraphState.State>> => {
    const fin = s.stepLimitHit
      ? ({ status: "NEEDS_REVIEW", deliverable: null, ledgerDelta: null, errorMessage: "Limite de passos do agente atingido." } as Final)
      : finalizeRun(s.ctx);
    const events = finalEvents(fin, { runId, seqStart: s.trace.length, tsMs: tsMs() });
    return { final: fin, trace: events };
  };

  const afterModel = (s: typeof GraphState.State) =>
    s.stepLimitHit || s.pendingToolUses.length === 0 ? "finalize" : "tools";

  const afterTools = (s: typeof GraphState.State) => {
    const st = s.ctx.state;
    const exceeded = (Object.keys(st.blockedAttempts) as ToolName[]).some(
      (t) => st.blockedAttempts[t] > rules.params.maxBlockedAttemptsPerTool,
    );
    return st.hardStop || isRunComplete(st) || exceeded ? "finalize" : "model";
  };

  const graph = new StateGraph(GraphState)
    .addNode("model", modelNode)
    .addNode("tools", toolsNode)
    .addNode("finalize", finalizeNode)
    .addEdge(START, "model")
    .addConditionalEdges("model", afterModel, ["tools", "finalize"])
    .addConditionalEdges("tools", afterTools, ["model", "finalize"])
    .addEdge("finalize", END)
    .compile();

  const init = {
    messages: [buildUserContent(req.input, req.profile)],
    ctx: initialCtx,
    trace: [] as AuditEvent[],
    step: 0,
    pendingToolUses: [] as ToolUse[],
    faultPending: req.faultInjection === "MATH_DRIFT_FIRST_CALL",
    stepLimitHit: false,
    final: null as Final | null,
  };

  try {
    const out = await graph.invoke(init, { recursionLimit: 50 });
    const fin = out.final!;
    return buildResponse(runId, out.ctx, req.mode, fin, out.trace, usage, clock() - startedAt);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const errEvent = makeEvent(runId, 0, usage.modelCalls, tsMs(), {
      type: "ERROR", status: "INFO", title: clip60(message), message,
    });
    return {
      runId, status: "ERROR", caso: null, mode: req.mode, deliverable: null, ledgerDelta: null,
      trace: [errEvent], errorMessage: message,
      metrics: { modelCalls: usage.modelCalls, toolCalls: 0, blocks: 0, selfCorrections: 0,
        inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, latencyMs: clock() - startedAt },
    };
  }
}

function buildResponse(
  runId: string, ctx: RunContext, mode: "live" | "replay",
  fin: Final, trace: AuditEvent[], usage: { modelCalls: number; inputTokens: number; outputTokens: number }, latencyMs: number,
): AgentRunResponse {
  const count = (t: AuditEvent["type"]) => trace.filter((e) => e.type === t).length;
  return {
    runId,
    status: fin.status,
    caso: ctx.state.caso,
    mode,
    deliverable: fin.deliverable,
    ledgerDelta: fin.ledgerDelta,
    trace,
    metrics: {
      modelCalls: usage.modelCalls,
      toolCalls: count("TOOL_CALL"),
      blocks: count("HARNESS_BLOCK"),
      selfCorrections: count("SELF_CORRECTION"),
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      latencyMs,
    },
    ...(fin.errorMessage ? { errorMessage: fin.errorMessage } : {}),
  };
}

function rewriteToolUseInput(messages: Message[], toolUseId: string, newInput: unknown): Message[] {
  return messages.map((m) => {
    if (m.role !== "assistant" || !Array.isArray(m.content)) return m;
    const content = (m.content as ContentBlock[]).map((b) =>
      b.type === "tool_use" && b.id === toolUseId ? { ...b, input: newInput } : b,
    );
    return { ...m, content };
  });
}

function makeEvent(runId: string, seq: number, step: number, tsMs: number,
  e: Pick<AuditEvent, "type" | "status" | "title"> & Partial<Pick<AuditEvent, "tool" | "guard" | "message" | "details">>): AuditEvent {
  return { id: `${runId}-${seq}`, runId, seq, step, tsMs, message: e.message ?? e.title, ...e };
}

const clip60 = (s: string) => (s.length > 60 ? s.slice(0, 59) + "…" : s);
