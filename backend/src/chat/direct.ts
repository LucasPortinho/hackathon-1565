// Respostas diretas: perguntas simples e sem ambiguidade (DAS, teto, quem deve, Selic, pendências) são respondidas
// pelo código, com os mesmos motores e ferramentas do chat, e SEM chamar o modelo.
// A resposta segue o contrato do chat (fatos com id, fontes, evidências) e passa pelo mesmo Harness (checkResponder).
// Qualquer dúvida (frase fora dos modelos, dado faltando, Harness recusando) devolve null: a pergunta vai ao modelo.
import type { AuditEvent, ISODate, LedgerSnapshot, MeiProfile } from "../contracts/index.js";
import type { PlanFeatures } from "../db/schema.js";
import { buildCarteira, type ClienteCadastro } from "../engines/crm.js";
import { MESES_PT } from "../engines/dates.js";
import { formatBrl } from "../engines/treasury.js";
import { normalizeText } from "../harness/guards.js";
import type { HttpClient } from "../integrations/http.js";
import type { Rules } from "../rules/types.js";
import type { ChatResponse } from "./contract.js";
import { checkResponder, maskCpf, type Responder } from "./harness.js";
import { absorb } from "./loop.js";
import { PLACEHOLDER, emptyEvidence, renderText, tidy, usedSources, type Evidence } from "./render.js";
import { detectIntents } from "./router.js";
import { motor } from "./tools/common.js";
import { CHAT_TOOLS, chatToolByName } from "./tools/index.js";
import type { ChatToolContext, ChatToolResult, ContaContexto, Fact } from "./types.js";

export type DirectIntent = "DAS_VALOR" | "DAS_VENCIMENTO" | "TETO_RESTANTE" | "TETO_VALOR" | "FATURADO" | "DEVEDORES" | "SELIC" | "PENDENCIAS";

/** Intenção do roteador que a pergunta direta cobre: o roteador não pode ver nenhuma outra. */
const ROUTER_INTENT: Record<DirectIntent, string> = {
  DAS_VALOR: "DAS", DAS_VENCIMENTO: "DAS", TETO_RESTANTE: "TETO", TETO_VALOR: "TETO", FATURADO: "TETO",
  DEVEDORES: "COBRANCA", SELIC: "SELIC", PENDENCIAS: "PENDENCIAS",
};

const DAS = "(?:(?:o|a|meu|minha|o meu|esse|este|deste|desse)\\s+)?das(?:\\s+mensal|\\s+do mei|\\s+do mes|\\s+deste mes|\\s+desse mes|\\s+esse mes|\\s+este mes)?";
const TETO = "(?:o |meu |o meu )?(?:teto|limite)(?: do mei| de faturamento| do meu mei| anual| mei)?";
const ESTE_ANO = "(?: (?:esse|este|neste|nesse|no) ano)?";
const ATE_AGORA = "(?: ate (?:agora|hoje|aqui))?";

const PATTERNS: [DirectIntent, RegExp][] = [
  ["DAS_VALOR", new RegExp(`^quanto (?:e|eh|custa|fica|vai ficar|vou pagar de|vou pagar no|pago de|pago no|pago por mes de|tenho que pagar de|devo pagar de) ${DAS}$`)],
  ["DAS_VALOR", new RegExp(`^(?:qual (?:e )?(?:o )?)?(?:valor|preco|custo) (?:do|da|de) ${DAS}$`)],
  ["DAS_VALOR", /^qual (?:e )?(?:o )?(?:meu |o meu )das(?: mensal| do mei)?$/],
  ["DAS_VENCIMENTO", new RegExp(`^quando (?:e que )?(?:vence|venceu|vai vencer) ${DAS}$`)],
  ["DAS_VENCIMENTO", new RegExp(`^(?:que|qual) dia (?:vence|e que vence|e) ${DAS}$`)],
  ["DAS_VENCIMENTO", new RegExp(`^(?:qual (?:e )?(?:o )?)?(?:dia|data) (?:de |do )?vencimento (?:do|da) ${DAS}$`)],
  ["DAS_VENCIMENTO", new RegExp(`^vencimento (?:do|da) ${DAS}$`)],
  ["TETO_RESTANTE", new RegExp(`^quanto (?:ainda )?(?:falta|resta|sobra|cabe|me falta) (?:pra|para|pro|ate|ate o|do|no|de) ${TETO}$`)],
  ["TETO_RESTANTE", /^quanto (?:ainda )?(?:posso|consigo|da pra) faturar(?: ainda| ate o (?:teto|limite)| ate o fim do ano| esse ano| este ano| no ano)?$/],
  ["TETO_RESTANTE", /^qual (?:e )?(?:o )?(?:meu )?saldo (?:do |de )?(?:teto|limite)(?: do mei)?$/],
  ["FATURADO", new RegExp(`^quanto (?:eu )?(?:ja )?faturei${ESTE_ANO}${ATE_AGORA}$`)],
  ["FATURADO", new RegExp(`^quanto (?:eu )?(?:ja )?(?:tenho |tive )?(?:de )?faturad[oa]${ESTE_ANO}${ATE_AGORA}$`)],
  ["FATURADO", new RegExp(`^qual (?:e )?(?:o )?(?:meu )?faturamento(?: (?:desse|deste|do|no) ano| acumulado| total)?${ATE_AGORA}$`)],
  ["FATURADO", /^quanto d[oe] (?:o )?(?:meu )?(?:teto|limite)(?: do mei)? (?:eu )?(?:ja )?(?:usei|consumi)(?: ate agora)?$/],
  ["TETO_VALOR", /^qual (?:e )?(?:o )?teto(?: de faturamento| anual)?(?: do mei| mei| do meu mei| para mei| pra mei)?(?: atual| de hoje| deste ano| desse ano| esse ano| este ano)?$/],
  ["TETO_VALOR", /^qual (?:e )?(?:o )?limite (?:de faturamento|anual|do mei)(?: do mei)?(?: atual| deste ano| esse ano)?$/],
  ["TETO_VALOR", /^quanto (?:e|eh) (?:o )?(?:teto|limite)(?: do mei| de faturamento)?$/],
  ["DEVEDORES", /^quem (?:esta|ta) (?:me )?(?:devendo|atrasad[oa]s?)(?: pra mim| para mim| comigo)?$/],
  ["DEVEDORES", /^quem (?:ainda )?(?:me )?deve(?: dinheiro| pra mim| para mim)?$/],
  ["DEVEDORES", /^(?:quais|que) clientes (?:estao |ta |esta )?(?:me )?(?:devendo|devem|atrasad[oa]s|em atraso|inadimplentes)$/],
  ["DEVEDORES", /^(?:meus )?clientes (?:atrasad[oa]s|em atraso|devendo|inadimplentes)$/],
  ["DEVEDORES", /^meus devedores$/],
  ["SELIC", /^(?:qual (?:e )?(?:a )?|quanto (?:esta|ta|e) (?:a )?)(?:taxa )?selic(?: hoje| atual| agora| de hoje| atualmente| no momento)?$/],
  ["SELIC", /^(?:taxa )?selic (?:hoje|atual|agora|de hoje)$/],
  ["PENDENCIAS", /^o que (?:eu )?(?:preciso|tenho que|devo) (?:fazer|pagar|resolver)(?: hoje| agora| essa semana| esta semana)?$/],
  ["PENDENCIAS", /^tenho (?:algo|alguma coisa) (?:pra|para) (?:pagar|resolver|fazer)(?: hoje| agora)?$/],
  ["PENDENCIAS", /^(?:quais (?:sao )?(?:as )?)?(?:minhas )?pendencias(?: hoje)?$/],
  ["PENDENCIAS", /^tenho (?:alguma )?pendencia(?: hoje)?$/],
  ["PENDENCIAS", /^meus alertas$/],
];

/** Conectivos e condições: qualquer um joga a pergunta no modelo, mesmo que o resto pareça um modelo direto. */
const NAO_DIRETA = /\b(se|caso|mas|tambem|alem|ou|depois|porque|pq|entao|antes|quando eu|se eu|simula\w*|projet\w*|compar\w*)\b/;
const SAUDACAO = /^(?:oi+|ola|ei|opa|e ai|bom dia|boa tarde|boa noite)[ ,]+/;

/** Pergunta curta, direta e de uma intenção só? Devolve qual. Na dúvida, null (vai ao modelo). */
export function matchDirect(mensagem: string): DirectIntent | null {
  if (mensagem.length > 90) return null;
  if ((mensagem.match(/\?/g) ?? []).length > 1) return null;
  let t = normalizeText(mensagem).trim();
  if (/\d/.test(t)) return null;
  t = t.replace(SAUDACAO, "").replace(/\s+(?:por favor|pfv|pf)$/, "").replace(/^(?:por favor|pfv)[ ,]+/, "").replace(/[?!.\s]+$/, "").replace(/\s+/g, " ");
  if (/[,;:]/.test(t) || NAO_DIRETA.test(t)) return null;
  const hit = PATTERNS.find(([, re]) => re.test(t));
  if (!hit) return null;
  const intents = detectIntents(mensagem);
  if (intents.some((i) => i.nome !== ROUTER_INTENT[hit[0]])) return null;
  return hit[0];
}

export interface DirectDeps {
  rules: Rules;
  now: ISODate;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  http: HttpClient;
  conta?: ContaContexto;
  clientes?: ClienteCadastro[];
  plano?: PlanFeatures;
  turnId?: string;
  clock?: () => number;
}

interface Draft { paragrafos: { texto: string; evidencias: string[] }[]; perguntas: string[]; tools: string[] }

const um = (n: number, singular: string, plural: string) => (n === 1 ? singular : plural);

async function runTool(name: string, input: unknown, ctx: ChatToolContext, ev: Evidence, calls: string[]): Promise<{ result: ChatToolResult; facts: Fact[] }> {
  const tool = chatToolByName(name)!;
  const result = await tool.run(tool.schema.parse(input), ctx);
  calls.push(name);
  const before = new Set(ev.facts.keys());
  absorb(result, ev);
  return { result, facts: [...ev.facts.values()].filter((f) => !before.has(f.id)) };
}
const pick = (facts: Fact[], re: RegExp) => facts.find((f) => re.test(f.rotulo));
const ids = (...fs: (Fact | undefined)[]) => fs.filter((f): f is Fact => !!f).map((f) => f.id);
const ref = (f: Fact) => `{{f:${f.id}}}`;

async function build(intent: DirectIntent, ctx: ChatToolContext, ev: Evidence, deps: DirectDeps): Promise<Draft | null> {
  const calls: string[] = [];
  const ano = Number(ctx.now.slice(0, 4));
  switch (intent) {
    case "DAS_VALOR": {
      if (ano > 2026) return null; // a partir de 2027 o total depende do salário mínimo: o modelo explica
      const { facts } = await runTool("calcular_das", {}, ctx, ev, calls);
      const das = pick(facts, /^DAS mensal em/), inss = pick(facts, /^INSS dentro do DAS/), fixa = pick(facts, /^Parte fixa de ICMS/), venc = pick(facts, /^Vencimento do DAS/);
      if (!das || !inss || !fixa || !venc) return null;
      return { tools: calls, perguntas: [], paragrafos: [
        { texto: `O DAS mensal do seu MEI é ${ref(das)}.`, evidencias: ids(das) },
        { texto: `Desse valor, ${ref(inss)} é de INSS e ${ref(fixa)} é de ICMS ou ISS. O vencimento é ${ref(venc)}.`, evidencias: ids(inss, fixa, venc) },
      ] };
    }
    case "DAS_VENCIMENTO": {
      if (ano > 2026) return null;
      const { facts } = await runTool("calcular_das", {}, ctx, ev, calls);
      const venc = pick(facts, /^Vencimento do DAS/);
      if (!venc) return null;
      const paragrafos: Draft["paragrafos"] = [];
      const das = ctx.conta?.das ?? [];
      const proximo = das.filter((d) => d.situacao === "A_VENCER" || d.situacao === "EM_ABERTO").sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0]
        ?? das.filter((d) => d.situacao === "FUTURO").sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
      const vencidos = das.filter((d) => d.situacao === "VENCIDO");
      if (proximo) {
        const src = motor("MOTOR_DAS", "Situação do DAS calculada pelo Emprio", ctx.now);
        const r: ChatToolResult = { ok: true, sources: [src], dados: {}, facts: [
          { tipo: "DATA", valor: proximo.vencimento, rotulo: `Vencimento do DAS de ${MESES_PT[Number(proximo.competencia.slice(5, 7)) - 1]}`, fonteId: src.id },
          ...(vencidos.length ? [{ tipo: "INT" as const, valor: vencidos.length, rotulo: "DAS vencidos e não pagos", fonteId: src.id }] : []),
        ] };
        const before = new Set(ev.facts.keys());
        absorb(r, ev);
        const novos = [...ev.facts.values()].filter((f) => !before.has(f.id));
        const data = novos[0], nVenc = novos[1];
        const mes = MESES_PT[Number(proximo.competencia.slice(5, 7)) - 1];
        paragrafos.push({ texto: `O próximo DAS, de ${mes}, vence em ${ref(data)}.`, evidencias: ids(data) });
        if (nVenc) paragrafos.push({ texto: `Você também tem ${ref(nVenc)} ${um(vencidos.length, "DAS vencido e não pago", "DAS vencidos e não pagos")}.`, evidencias: ids(nVenc) });
      }
      paragrafos.push({ texto: `Em geral, o DAS vence ${ref(venc)}. Se cair em dia sem expediente, confira a data na guia do PGMEI.`, evidencias: ids(venc) });
      return { tools: calls, perguntas: [], paragrafos };
    }
    case "TETO_RESTANTE":
    case "FATURADO": {
      const { result, facts } = await runTool("consultar_teto_mei", {}, ctx, ev, calls);
      const saldo = pick(facts, /^Quanto ainda cabe no teto/), teto = pick(facts, /^Teto aplicável/), pct = pick(facts, /^Parte do teto já usada/), fat = pick(facts, /^Faturamento registrado/);
      if (!saldo || !teto || !pct || !fat || Number(saldo.valor) < 0 || /^EXCEDIDO/.test(String(result.dados.nivel))) return null; // estouro: o modelo explica
      if (intent === "TETO_RESTANTE") {
        return { tools: calls, perguntas: [], paragrafos: [
          { texto: `Ainda dá para faturar ${ref(saldo)} neste ano, dentro do teto de ${ref(teto)}.`, evidencias: ids(saldo, teto) },
          { texto: `Até agora, as notas registradas no Emprio somam ${ref(fat)}, ou seja, ${ref(pct)} do teto.`, evidencias: ids(fat, pct) },
        ] };
      }
      return { tools: calls, perguntas: [], paragrafos: [
        { texto: `Neste ano, as notas registradas no Emprio somam ${ref(fat)}. Isso é ${ref(pct)} do teto de ${ref(teto)}.`, evidencias: ids(fat, pct, teto) },
        { texto: `Ainda cabem ${ref(saldo)} até o teto.`, evidencias: ids(saldo) },
      ] };
    }
    case "TETO_VALOR": {
      const { facts } = await runTool("consultar_teto_mei", {}, ctx, ev, calls);
      const anual = pick(facts, /^Teto anual do MEI/), aplicavel = pick(facts, /^Teto aplicável/);
      if (!anual) return null;
      const paragrafos: Draft["paragrafos"] = [{ texto: `O teto de faturamento do MEI neste ano é ${ref(anual)}, segundo a {{s:${anual.fonteId}}}.`, evidencias: ids(anual) }];
      if (aplicavel && aplicavel.valor !== anual.valor) paragrafos.push({ texto: `Para o seu MEI, o teto que vale neste ano é ${ref(aplicavel)}.`, evidencias: ids(aplicavel) });
      return { tools: calls, perguntas: [], paragrafos };
    }
    case "DEVEDORES": {
      const { result, facts } = await runTool("listar_clientes", {}, { ...ctx, clientes: deps.clientes }, ev, calls);
      void result;
      const n = pick(facts, /^Notas vencidas e não pagas/), total = pick(facts, /^Total vencido e não pago/);
      if (!n || !total) return null;
      if (Number(n.valor) === 0) return { tools: calls, perguntas: [], paragrafos: [{ texto: "Nenhuma nota está vencida e sem pagamento agora. Ninguém está te devendo com atraso.", evidencias: ids(n) }] };
      const { clientes } = buildCarteira(deps.clientes ?? [], ctx.ledger.notas, ctx.now);
      const atrasados = clientes.filter((c) => c.status === "ATRASADO").sort((a, b) => b.maiorAtrasoDias - a.maiorAtrasoDias || b.emAberto - a.emAberto).slice(0, 8);
      if (!atrasados.length) return null;
      // Os valores por cliente vêm do motor do CRM, já formatados pelo código; entram como trechos {{k:ID}}.
      atrasados.forEach((c, i) => ev.canonicos.set(`DEV_${i + 1}`, {
        texto: `${c.nome}: ${formatBrl(c.emAberto)} em aberto, com ${c.maiorAtrasoDias} ${um(c.maiorAtrasoDias, "dia", "dias")} de atraso na nota mais antiga.`,
        fonteId: "MOTOR_CRM", relevancia: 10,
      }));
      const podeCobrar = !deps.plano || deps.plano.cobrancaWhatsapp;
      return { tools: calls, perguntas: podeCobrar ? ["Quer que eu prepare a mensagem de cobrança de algum deles?"] : [], paragrafos: [
        { texto: `Você tem ${ref(n)} ${um(Number(n.valor), "nota vencida e não paga", "notas vencidas e não pagas")}, num total de ${ref(total)}.`, evidencias: ids(n, total) },
        ...atrasados.map((_c, i) => ({ texto: `{{k:DEV_${i + 1}}}`, evidencias: [`DEV_${i + 1}`] })),
      ] };
    }
    case "SELIC": {
      const { result, facts } = await runTool("consultar_selic", {}, ctx, ev, calls);
      if (result.dados.reserva) return null; // as fontes ao vivo não responderam: o modelo diz isso com cuidado
      const taxa = pick(facts, /^Meta da taxa Selic|^Taxa Selic ao ano/), data = pick(facts, /^Data da taxa Selic/);
      if (!taxa) return null;
      return { tools: calls, perguntas: [], paragrafos: [{
        texto: `A taxa Selic está em ${ref(taxa)} ao ano${data ? `, pela consulta de ${ref(data)}` : ""}.`, evidencias: ids(taxa, data),
      }] };
    }
    case "PENDENCIAS": {
      if (!ctx.conta) return null;
      const { facts } = await runTool("ver_pendencias", {}, ctx, ev, calls);
      const n = pick(facts, /^Número de pendências/);
      if (!n) return null;
      const keys = [...ev.canonicos.keys()].filter((k) => k.startsWith("PEND_"));
      if (!keys.length) return { tools: calls, perguntas: [], paragrafos: [{ texto: "Você não tem pendências hoje.", evidencias: ids(n) }] };
      return { tools: calls, perguntas: [], paragrafos: [
        { texto: Number(n.valor) > keys.length ? `Você tem ${ref(n)} pendências hoje. Estas são as mais urgentes:` : `Você tem ${ref(n)} ${um(Number(n.valor), "pendência", "pendências")} hoje:`, evidencias: ids(n) },
        ...keys.map((k) => ({ texto: `{{k:${k}}}`, evidencias: [k] })),
      ] };
    }
  }
}

/**
 * Responde sem o modelo, ou devolve null. A resposta passa pelo Harness do chat (evidência por parágrafo, nenhum número
 * ou citação digitados): se ele recusar, é um defeito do modelo de frase, e a pergunta cai no modelo.
 */
export async function answerDirect(intent: DirectIntent, mensagem: string, deps: DirectDeps): Promise<ChatResponse | null> {
  const clock = deps.clock ?? (() => Date.now());
  const started = clock();
  const turnId = deps.turnId ?? "c_" + Math.random().toString(36).slice(2, 10);
  try {
    const ev = emptyEvidence();
    const ctx: ChatToolContext = { now: deps.now, profile: deps.profile, ledger: deps.ledger, rules: deps.rules, http: deps.http, conta: deps.conta, clientes: deps.clientes, plano: deps.plano };
    const draft = await build(intent, ctx, ev, deps);
    if (!draft) return null;
    const responder: Responder = { escopo: "MEI_RIO", paragrafos: draft.paragrafos, perguntas_ao_usuario: draft.perguntas, acoes_propostas: [] };
    const violations = checkResponder(responder, {
      evidence: ev, intents: detectIntents(mensagem), toolsCalled: new Set(draft.tools), availableTools: new Set(CHAT_TOOLS.map((t) => t.name)),
      pendingRunIds: new Set(), now: deps.now,
    });
    if (violations.length) return null;

    const seen = new Set<string>();
    const paragrafos = draft.paragrafos.map((p) => ({ texto: maskCpf(tidy(renderText(p.texto, ev), seen)), evidencias: p.evidencias })).filter((p) => p.texto);
    const perguntas = draft.perguntas.map((q) => maskCpf(renderText(q, ev)));
    const usados = draft.paragrafos.flatMap((p) => [...p.evidencias, ...[...p.texto.matchAll(PLACEHOLDER)].map((m) => m[2])]);
    const latencyMs = clock() - started;
    const ev1: AuditEvent = { id: `${turnId}-0`, runId: turnId, seq: 0, step: 0, tsMs: latencyMs, type: "DIRECT_ANSWER", status: "PASS", title: "Respondido pelo código, sem o modelo", message: `Intenção ${intent}`, details: { intent, tools: draft.tools } };
    const ev2: AuditEvent = { id: `${turnId}-1`, runId: turnId, seq: 1, step: 0, tsMs: latencyMs, type: "HARNESS_PASS", status: "PASS", title: "Resposta aprovada pelo código", message: "Resposta aprovada pelo código" };
    return {
      turnId, status: "OK",
      resposta: { texto: [...paragrafos.map((p) => p.texto), ...perguntas].join("\n\n"), paragrafos, perguntas, avisos: [] },
      fatos: [...new Set(usados)].map((id) => ev.facts.get(id)).filter((f): f is Fact => !!f),
      fontes: usedSources(usados, ev),
      acoesPropostas: [],
      trace: [ev1, ev2],
      metrics: { modelCalls: 0, toolCalls: draft.tools.length, blocks: 0, fallbacks: 0, latencyMs, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, modelId: "direct" },
    };
  } catch (err) {
    console.error("chat direto:", err instanceof Error ? err.message : err);
    return null;
  }
}
