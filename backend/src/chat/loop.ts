// Loop agêntico do chat: o Haiku consulta ferramentas e responde por "responder"; o Harness aprova ou devolve.
import { z } from "zod";
import type { AuditEvent, ISODate, LedgerSnapshot, MeiProfile } from "../contracts/index.js";
import { modelOptions, type AnthropicMessageLike, type ContentBlock, type ModelClient } from "../agent/model.js";
import type { Rules } from "../rules/types.js";
import type { HttpClient } from "../integrations/http.js";
import { toCents } from "../harness/validators.js";
import type { ChatRequest, ChatResponse } from "./contract.js";
import { checkResponder, maskCpf, responderSchema, type Responder, type Violation } from "./harness.js";
import { PLACEHOLDER, emptyEvidence, renderFact, renderText, tidy, usedSources, type Evidence } from "./render.js";
import { detectIntents } from "./router.js";
import { chatSystemPrompt } from "./prompt.js";
import type { ChatTool, ChatToolResult, Fact } from "./types.js";

export const CHAT_LIMITS = { maxSteps: 5, maxBlocked: 2, maxCallsPerTool: 2, maxTokens: 900, historyTurns: 8 };

export interface ChatDeps {
  model: ModelClient;
  modelId?: string;
  rules: Rules;
  tools: ChatTool[];
  now: ISODate;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  http: HttpClient;
  turnId?: string;
  clock?: () => number;
}

const SCOPE_TEXT = "Eu só ajudo com o seu MEI: faturamento, DAS, notas, cobranças e regras. Sobre esse outro assunto, não consigo responder.";
const DISPUTED = "Parte dessa informação vem de fonte secundária ou em que há divergência. Confirme com um contador antes de decidir.";

const responderTool = {
  name: "responder",
  description: "Entrega a resposta à pessoa. Use ids de fatos, fontes e trechos devolvidos pelas ferramentas.",
  input_schema: toInputSchema(responderSchema),
};

function toInputSchema(schema: z.ZodType) {
  const { $schema: _s, ...rest } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
  void _s;
  return rest;
}

/** Valores em reais escritos pela pessoa viram fatos U1, U2… sempre marcados como dela. */
export function userFacts(mensagem: string): Fact[] {
  const out: Fact[] = [];
  const re = /(?:R\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(\s*mil)?)|(?:(\d+(?:\.\d{3})*)(?:,(\d{1,2}))?\s*(mil reais|mil\b|reais))/gi;
  for (const m of mensagem.matchAll(re)) {
    const inteiro = (m[1] ?? m[4]).replace(/\./g, "");
    const mult = m[3] || /mil/i.test(m[6] ?? "") ? 1000 : 1;
    const reais = Number(`${inteiro}.${m[2] ?? m[5] ?? "0"}`) * mult;
    const draft = { tipo: "BRL" as const, valor: toCents(reais), rotulo: "Valor informado pela pessoa", fonteId: "USUARIO" };
    out.push({ ...draft, id: `U${out.length + 1}`, origem: "USUARIO", render: renderFact(draft, "USUARIO") });
    if (out.length === 6) break;
  }
  return out;
}

function buildMessages(req: ChatRequest, facts: Fact[]) {
  const historico = (req.historico ?? []).slice(-CHAT_LIMITS.historyTurns);
  const partes: string[] = [];
  if (historico.length) {
    partes.push("Para contexto, a conversa anterior (não vale como fonte; consulte as ferramentas de novo):\n" +
      historico.map((h) => `${h.papel === "usuario" ? "Pessoa" : "Emprio"}: ${h.texto.slice(0, 600)}`).join("\n"));
  }
  partes.push(`Pergunta atual da pessoa:\n${req.mensagem}`);
  if (facts.length) partes.push("Valores ditos pela pessoa (não conferidos): " + facts.map((f) => `${f.id}`).join(", "));
  return [{ role: "user" as const, content: [{ type: "text", text: partes.join("\n\n") }] as unknown }];
}

function absorb(result: ChatToolResult, ev: Evidence) {
  for (const s of result.sources) ev.sources.set(s.id, s);
  const added: Fact[] = [];
  for (const d of result.facts) {
    if (!ev.sources.has(d.fonteId)) continue; // fato sem fonte não entra
    const id = `F${[...ev.facts.values()].filter((f) => f.origem !== "USUARIO").length + 1}`;
    const fact: Fact = { ...d, id, origem: "FERRAMENTA", render: renderFact(d, "FERRAMENTA") };
    ev.facts.set(id, fact);
    added.push(fact);
  }
  for (const k of result.canonicos ?? []) ev.canonicos.set(k.id, { texto: k.texto, fonteId: k.fonteId });
  return {
    ok: result.ok,
    ...(result.erroParaModelo ? { erro: result.erroParaModelo } : {}),
    fatos: added.map((f) => ({ id: f.id, rotulo: f.rotulo, valor: f.render, ano: f.ano, fonte: f.fonteId })),
    fontes: result.sources.map((s) => ({ id: s.id, titulo: s.titulo, confianca: s.confianca })),
    trechos: (result.canonicos ?? []).map((k) => ({ inserir_com: `{{k:${k.id}}}`, texto: k.texto, fonte: k.fonteId })),
    dados: result.dados,
  };
}

/** Lembra ao modelo o que ele pode referenciar: o erro mais comum é inventar o id. */
function availableIds(ev: Evidence): string {
  const list = (kind: string, ids: string[]) => ids.map((id) => `{{${kind}:${id}}}`).join(" ") || "nenhum";
  return `Ids disponíveis. Fatos: ${list("f", [...ev.facts.keys()])}. Trechos: ${list("k", [...ev.canonicos.keys()])}. Citações: ${list("s", [...ev.sources.keys()])}. Em "evidencias" use os ids sem chaves.`;
}

/** G8: afirmação numérica sobre o teto que não bate com o teto consultado. */
function falsePremise(mensagem: string, facts: Fact[], ev: Evidence): string | null {
  if (!/(teto|limite)[^.?!]{0,20}?(é|e de|eh|de|agora|ficou)/i.test(mensagem) || !facts.length) return null;
  const tetos = [...ev.facts.values()].filter((f) => f.origem === "FERRAMENTA" && f.tipo === "BRL" && /^teto/i.test(f.rotulo));
  if (!tetos.length || facts.some((u) => tetos.some((t) => t.valor === u.valor))) return null;
  return `O valor que você citou não confere com o que consultei. ${label(tetos[0])}: ${tetos[0].render}.`;
}

const label = (f: Fact) => (f.ano && !f.rotulo.includes(String(f.ano)) ? `${f.rotulo} (${f.ano})` : f.rotulo);

/** G13: resposta montada só com o que foi consultado. Nenhuma palavra do modelo. */
function fallback(ev: Evidence): { texto: string; ids: string[] } {
  const facts = [...ev.facts.values()].filter((f) => f.origem === "FERRAMENTA").slice(0, 8);
  const trechos = [...ev.canonicos.entries()].slice(0, 3);
  if (!facts.length && !trechos.length) {
    return { texto: "Não consegui responder com segurança. Tente perguntar de outro jeito ou confirme com um contador.", ids: [] };
  }
  const linhas = ["Não consegui montar uma explicação segura. Isto é o que consultei:",
    ...facts.map((f) => `• ${label(f)}: ${f.render}`),
    ...trechos.map(([, k]) => `• ${k.texto}`)];
  return { texto: linhas.join("\n"), ids: [...facts.map((f) => f.id), ...trechos.map(([id]) => id)] };
}

export async function runChatTurn(req: ChatRequest, deps: ChatDeps): Promise<ChatResponse> {
  const clock = deps.clock ?? (() => Date.now());
  const started = clock();
  const turnId = deps.turnId ?? "c_" + Math.random().toString(36).slice(2, 10);
  const modelId = deps.modelId ?? deps.rules.params.modelId;
  const ev = emptyEvidence();
  const fromUser = userFacts(req.mensagem);
  for (const f of fromUser) ev.facts.set(f.id, f);
  const intents = detectIntents(req.mensagem);
  const byName = new Map(deps.tools.map((t) => [t.name, t]));
  const tools = [...deps.tools.map((t) => ({ name: t.name, description: t.description, input_schema: toInputSchema(t.schema) })), responderTool];
  const toolsCalled = new Set<string>();
  const callCount = new Map<string, number>();
  const cache = new Map<string, string>();
  const trace: AuditEvent[] = [];
  const metrics = { modelCalls: 0, toolCalls: 0, blocks: 0, fallbacks: 0, latencyMs: 0, inputTokens: 0, outputTokens: 0, modelId };

  const log = (type: AuditEvent["type"], status: AuditEvent["status"], title: string, extra: Partial<AuditEvent> = {}) => {
    trace.push({ id: `${turnId}-${trace.length}`, runId: turnId, seq: trace.length, step: metrics.modelCalls, tsMs: clock() - started, type, status, title, message: extra.message ?? title, ...extra });
  };

  let messages: { role: "user" | "assistant"; content: unknown }[] = buildMessages(req, fromUser);
  let approved: Responder | null = null;
  let forceRespond = false;
  let blocked = 0;

  for (let step = 1; step <= CHAT_LIMITS.maxSteps && !approved && blocked <= CHAT_LIMITS.maxBlocked; step++) {
    let resp: AnthropicMessageLike;
    try {
      resp = await deps.model.createMessage({
        model: modelId,
        ...modelOptions(modelId, CHAT_LIMITS.maxTokens),
        system: chatSystemPrompt(deps.now, deps.profile),
        tools,
        tool_choice: forceRespond || step === CHAT_LIMITS.maxSteps ? { type: "tool", name: "responder" } : { type: "auto" },
        messages,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log("ERROR", "INFO", "Falha ao chamar o modelo", { message });
      if (!ev.facts.size && !ev.canonicos.size) throw err;
      break; // há dados consultados: entrega a reserva
    }
    metrics.modelCalls += 1;
    metrics.inputTokens += resp.usage?.input_tokens ?? 0;
    metrics.outputTokens += resp.usage?.output_tokens ?? 0;
    if (resp.stop_reason === "refusal") { log("ERROR", "INFO", "O modelo recusou o pedido"); break; }

    const uses = resp.content.filter((b): b is Extract<ContentBlock, { type: "tool_use" }> => b.type === "tool_use");
    messages = [...messages, { role: "assistant", content: resp.content }];
    if (!uses.length) {
      forceRespond = true;
      messages = [...messages, { role: "user", content: [{ type: "text", text: "Use a ferramenta responder." }] }];
      continue;
    }

    const dataCalls = uses.filter((u) => u.name !== "responder");
    const results = await Promise.all(uses.map(async (use) => {
      const reply = (content: string, isError = false) => ({ type: "tool_result", tool_use_id: use.id, content, is_error: isError });
      if (use.name === "responder") return null;
      const tool = byName.get(use.name);
      if (!tool) return reply(`Ferramenta desconhecida: ${use.name}`, true);
      const key = use.name + JSON.stringify(use.input);
      if (cache.has(key)) return reply(cache.get(key)!);
      const count = (callCount.get(use.name) ?? 0) + 1;
      callCount.set(use.name, count);
      if (count > CHAT_LIMITS.maxCallsPerTool) return reply("Limite de chamadas desta ferramenta atingido. Responda com o que já tem.", true);
      const parsed = tool.schema.safeParse(use.input);
      if (!parsed.success) {
        log("HARNESS_BLOCK", "BLOCKED", `Argumento inválido em ${use.name}`, { guard: "SchemaGuard", details: { code: "TOOL_SCHEMA" } });
        return reply("Argumentos inválidos: " + parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), true);
      }
      metrics.toolCalls += 1;
      toolsCalled.add(use.name);
      try {
        const result = await tool.run(parsed.data, { now: deps.now, profile: deps.profile, ledger: deps.ledger, rules: deps.rules, http: deps.http });
        const content = JSON.stringify(absorb(result, ev));
        cache.set(key, content);
        log("TOOL_CALL", result.ok ? "PASS" : "INFO", `Consultou: ${use.name}`, { details: { fontes: result.sources.map((s) => s.id) } });
        return reply(content, !result.ok);
      } catch (err) {
        log("ERROR", "INFO", `Falha em ${use.name}`, { message: err instanceof Error ? err.message : String(err) });
        return reply("A consulta falhou. Diga que não foi possível consultar.", true);
      }
    }));

    // "responder" no mesmo turno de consultas não viu os resultados: não é avaliado.
    for (const [i, use] of uses.entries()) {
      if (use.name !== "responder") continue;
      const reply = (content: string) => ({ type: "tool_result", tool_use_id: use.id, content, is_error: true });
      if (dataCalls.length) { results[i] = reply("Leia os resultados das consultas e chame responder de novo."); continue; }
      const parsed = responderSchema.safeParse(use.input);
      const violations: Violation[] = parsed.success
        ? checkResponder(parsed.data, { evidence: ev, intents, toolsCalled, availableTools: new Set(byName.keys()), pendingRunIds: new Set(), now: deps.now })
        : [{ guard: "ResponseSchema", code: "SCHEMA", message: "Resposta fora do formato", feedback: "Siga o formato de responder." }];
      if (!violations.length) {
        approved = parsed.data!;
        log("HARNESS_PASS", "PASS", "Resposta aprovada pelo código");
        results[i] = { type: "tool_result", tool_use_id: use.id, content: "ok", is_error: false };
        continue;
      }
      blocked += 1;
      metrics.blocks += 1;
      for (const x of violations) log("HARNESS_BLOCK", "BLOCKED", x.message.slice(0, 60), { guard: x.guard, message: x.feedback, details: { code: x.code } });
      results[i] = reply("Resposta recusada. " + [...new Set(violations.map((x) => x.feedback))].join(" ") + " " + availableIds(ev));
    }
    forceRespond = blocked > 0 && !dataCalls.length;
    // Se faltou consultar algo, o modelo precisa poder chamar a ferramenta.
    if (trace.at(-1)?.guard === "IntentCoverage" || trace.some((e) => e.step === metrics.modelCalls && e.guard === "IntentCoverage")) forceRespond = false;
    messages = [...messages, { role: "user", content: results.filter(Boolean) }];
  }

  metrics.latencyMs = clock() - started;
  const base = { turnId, trace, metrics, acoesPropostas: [] as ChatResponse["acoesPropostas"] };

  if (approved?.escopo === "FORA_DO_ESCOPO") {
    return { ...base, status: "FORA_DO_ESCOPO", resposta: { texto: SCOPE_TEXT, paragrafos: [], perguntas: [], avisos: [] }, fatos: [], fontes: [] };
  }

  let texto: string, paragrafos: ChatResponse["resposta"]["paragrafos"] = [], perguntas: string[] = [], ids: string[];
  if (approved) {
    ids = [...approved.paragrafos.flatMap((p) => [...p.evidencias, ...[...p.texto.matchAll(PLACEHOLDER)].map((m) => m[2])])];
    const seen = new Set<string>();
    paragrafos = approved.paragrafos.map((p) => ({ texto: maskCpf(tidy(renderText(p.texto, ev), seen)), evidencias: p.evidencias })).filter((p) => p.texto);
    perguntas = approved.perguntas_ao_usuario.map((q) => maskCpf(renderText(q, ev)));
    texto = [...paragrafos.map((p) => p.texto), ...perguntas].join("\n\n");
  } else {
    metrics.fallbacks = 1;
    const f = fallback(ev);
    texto = maskCpf(f.texto);
    ids = f.ids;
  }
  const fontes = usedSources(ids, ev);
  const avisos: string[] = [];
  if (fontes.some((s) => s.confianca !== "CONFERIDO")) avisos.push(DISPUTED); // G7: o modelo não remove
  const premissa = falsePremise(req.mensagem, fromUser, ev);
  if (premissa) avisos.push(premissa);
  log("FINAL", approved ? "PASS" : "INFO", approved ? "Resposta entregue" : "Entregue só o que foi consultado");

  return {
    ...base,
    status: approved ? "OK" : "RESERVA",
    resposta: { texto, paragrafos, perguntas, avisos },
    fatos: [...new Set(ids)].map((id) => ev.facts.get(id)).filter((f): f is Fact => !!f),
    fontes,
  };
}
