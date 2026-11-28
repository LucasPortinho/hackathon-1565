// src/harness/index.ts — o Harness decide. O loop (agent/) só orquestra; toda regra mora aqui.
import type {
  AgentRunResponse, AuditInput, AuditOutcome, AlertaVedacao, CasoTipo, CnaeEntry, Deliverable, DespesaRegistrada,
  ExtractionInput, GuardResult, HarnessDecision, LedgerDelta, MeiProfile, NormalizedExtraction,
  NotaRegistrada, RunState, SyncInput, ToolName, LimitStatus, Cents, ISODate,
} from "../contracts/index.js";
import { classifyDoc, toCents } from "./validators.js";
import { TOOL_SCHEMAS } from "./schemas.js";
import {
  cpfCnpjGuard, crossStepGuard, fail, legalCitationGuard, mathIntegrityGuard, cnaeForaDaTabelaAviso,
  meiLegalBoundaryGuard, notificationTypeCheck, ok, schemaFailure, syncNotAllowed,
} from "./guards.js";
import { dadosDaNota, detectarPapel, formatCnae, pareceNota } from "./papel.js";
import { buildNotaLida, resumoNotaLida, textoCopiavelNotaLida } from "./nota-lida.js";
import { addDias } from "../engines/dates.js";
import { buildEspelhoNfse } from "../engines/espelho.js";
import { buildPeticaoIss, buildPlanoDas, classificarNotificacao } from "../engines/legal.js";
import { computeAnnualRevenue, computeLimitStatus, formatBrl } from "../engines/treasury.js";
import type { RunContext } from "./context.js";

const TOOLS: ToolName[] = ["classify_and_extract_document", "audit_rio_fiscal_compliance", "sync_crm_and_treasury"];

export function initialRunState(): RunState {
  return {
    caso: null, extraction: null, audit: null, sync: null,
    blockedAttempts: { classify_and_extract_document: 0, audit_rio_fiscal_compliance: 0, sync_crm_and_treasury: 0 },
    hardStop: null,
  };
}

// ───────── Normalização (única conversão reais → centavos) ─────────
export function normalizeExtraction(input: ExtractionInput, profile?: Pick<MeiProfile, "cnpj" | "nomeEmpresarial" | "nome">): NormalizedExtraction {
  const doc = input.contraparte_doc ? classifyDoc(input.contraparte_doc) : null;
  const nota = pareceNota(input) ? dadosDaNota(input) : undefined;
  const papel = nota && profile ? detectarPapel(nota, profile) : nota ? "INDEFINIDO" as const : undefined;
  // Nota fiscal: o papel (e o caso) vêm do código; a contraparte é o outro lado da nota.
  const caso = papel === "EMITIDA_PELO_MEI" ? RECEITA : papel === "RECEBIDA_PELO_MEI" || papel === "DE_TERCEIROS" ? DESPESA : input.caso;
  const lado = papel === "EMITIDA_PELO_MEI" ? nota?.tomador : papel ? nota?.emitente : undefined;
  const outro = lado && (lado.nome || lado.doc) ? lado : null;
  const valorTotal = input.valor_total ?? input.valor_liquido ?? input.valor_servico ?? null;
  return {
    caso,
    contraparteNome: outro?.nome ?? input.contraparte_nome,
    contraparteDoc: outro ? outro.doc : doc ? doc.normalized : null,
    contraparteDocTipo: outro ? outro.docTipo : doc ? doc.tipo : null,
    descricaoFatos: input.descricao_fatos,
    bairro: input.bairro_rj,
    itens: input.itens.map((it) => ({
      descricao: it.descricao, quantidade: it.quantidade,
      valorUnitario: toCents(it.valor_unitario), valorTotalItem: toCents(it.valor_total_item),
    })),
    valorTotal: valorTotal === null ? null : toCents(valorTotal),
    dataDocumento: input.data_documento ?? input.data_emissao ?? null,
    numeroAutoOuGuia: input.numero_auto_ou_guia ?? input.numero_nfse ?? null,
    tributoCobrado: input.tributo_cobrado,
    competencias: input.competencias ?? (input.competencia ? [input.competencia] : []),
    baseCalculo: input.base_calculo === null ? null : toCents(input.base_calculo),
    aliquota: input.aliquota,
    dataCiencia: input.data_ciencia,
    dataVencimento: input.data_vencimento,
    confiancaLeitura: input.confianca_leitura,
    ...(nota ? { nota, papel } : {}),
  };
}

// ───────── Dispatcher ─────────
export function handleToolCall(tool: string, input: unknown, ctx: RunContext): HarnessDecision {
  if (!(TOOLS as string[]).includes(tool)) {
    const r = fail("SchemaGuard", "UNKNOWN_TOOL", "CORRECTABLE", `Ferramenta desconhecida: ${tool}`,
      `A ferramenta ${tool} não existe. Use uma destas: ${TOOLS.join(", ")}.`);
    return blocked(tool, [r], ctx.state);
  }
  const t = tool as ToolName;
  const parsed = TOOL_SCHEMAS[t].safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
    return blocked(t, [schemaFailure(msg)], ctx.state, t);
  }
  switch (t) {
    case "classify_and_extract_document": return handleExtract(parsed.data as ExtractionInput, ctx);
    case "audit_rio_fiscal_compliance": return handleAudit(parsed.data as AuditInput, ctx);
    case "sync_crm_and_treasury": return handleSync(parsed.data as SyncInput, ctx);
  }
}

function blocked(tool: string, results: GuardResult[], state: RunState, toolName?: ToolName): HarnessDecision {
  const feedbacks = results.flatMap((r) => (r.ok ? [] : [r.feedbackToModel]));
  const nextState: RunState = { ...state, blockedAttempts: { ...state.blockedAttempts } };
  if (toolName) nextState.blockedAttempts[toolName] += 1;
  return { tool, status: "BLOCKED", guardResults: results, toolResultContent: feedbacks.join("\n"), isError: true, nextState };
}

function passed(tool: string, results: GuardResult[], state: RunState, content: Record<string, unknown>): HarnessDecision {
  return { tool, status: "PASS", guardResults: results, toolResultContent: JSON.stringify({ status: "PASS", ...content }), isError: false, nextState: state };
}

// ───────── Ferramenta 1: extração ─────────
function handleExtract(input: ExtractionInput, ctx: RunContext): HarnessDecision {
  const tool: ToolName = "classify_and_extract_document";
  const results: GuardResult[] = [
    ...mathIntegrityGuard(input, ctx.rules.params.mathToleranceCents),
    cpfCnpjGuard(input),
    legalCitationGuard(input.descricao_fatos, "descricao_fatos"),
  ];
  const failures = results.filter((r) => !r.ok);
  if (failures.length > 0) return blocked(tool, results, ctx.state, tool);

  const extraction = normalizeExtraction(input, ctx.profile);
  const nextState: RunState = { ...ctx.state, caso: extraction.caso, extraction, audit: null, sync: null };

  // Receita com termo vedado para aqui: não depende de o modelo chegar à auditoria.
  // Nota de terceiros, ou recebida, não é atividade do MEI: não passa por esta barreira.
  if (extraction.caso === RECEITA && (!extraction.papel || extraction.papel === "EMITIDA_PELO_MEI")) {
    const { hard } = boundaryCheck(extraction, ctx, extraction.nota?.cnae ?? null);
    if (hard) return hardStopped(tool, hard, nextState);
  }
  if (extraction.papel) {
    return passed(tool, results, nextState, {
      papel: extraction.papel, valor_total_reais: extraction.valorTotal === null ? null : extraction.valorTotal / 100,
      instrucao: "Nota lida. O sistema decide o registro: não chame audit_rio_fiscal_compliance nem sync_crm_and_treasury. Encerre.",
    });
  }
  return passed(tool, results, nextState, {
    caso: input.caso,
    valor_total_reais: input.valor_total,
    contraparte_doc_verificado: extraction.contraparteDocTipo !== null,
    itens: input.itens.length,
  });
}

/** Varre o que a pessoa escreveu e o que o modelo leu (descrição, itens e atividade). */
function boundaryCheck(e: NormalizedExtraction, ctx: RunContext, cnae: string | null, extra: string[] = []) {
  const rawText = [ctx.rawInputText, e.descricaoFatos, ...e.itens.map((it) => it.descricao), ...extra].join("\n");
  return meiLegalBoundaryGuard({ cnae, rawText, cnaesVedados: ctx.rules.cnaesVedados, palavrasVedadas: ctx.rules.palavrasVedadas });
}

function hardStopped(tool: string, result: GuardResult, state: RunState): HarnessDecision {
  const hardStop = result as Extract<GuardResult, { ok: false }>;
  return { tool, status: "HARD_STOP", guardResults: [hardStop], toolResultContent: hardStop.feedbackToModel, isError: true, nextState: { ...state, hardStop } };
}

// ───────── Ferramenta 2: auditoria ─────────
const RECEITA: CasoTipo = "NOTA_SERVICO_RECEITA";
const DESPESA: CasoTipo = "NOTA_INSUMO_DESPESA";
const NOTIF: CasoTipo = "NOTIFICACAO_DEFESA_FISCAL";

function handleAudit(input: AuditInput, ctx: RunContext): HarnessDecision {
  const tool: ToolName = "audit_rio_fiscal_compliance";
  const e = ctx.state.extraction;
  if (!e) {
    return blocked(tool, [fail("SchemaGuard", "ORDER_EXTRACT_FIRST", "CORRECTABLE",
      "Auditoria chamada antes da extração", "Chame classify_and_extract_document antes desta ferramenta.")], ctx.state, tool);
  }

  // Nota lida: o enquadramento não se aplica (é de terceiros, ou já foi emitida). Sem bloqueio e sem custo.
  if (e.papel) {
    return passed(tool, [ok("MeiLegalBoundaryGuard", "nota lida: enquadramento não auditado aqui")], { ...ctx.state, audit: { enquadramento: "NAO_APLICAVEL", cnae: null, notificacaoTipo: null, argumentoFatos: null } }, { enquadramento: "NAO_APLICAVEL" });
  }

  if (e.caso === NOTIF) {
    const results: GuardResult[] = [legalCitationGuard(input.argumento_fatos, "argumento_fatos")];
    if (results.some((r) => !r.ok)) return blocked(tool, results, ctx.state, tool);
    const { tipo, result } = notificationTypeCheck(e, ctx.profile, input.notificacao_tipo);
    results.push(result);
    const audit: AuditOutcome = { enquadramento: "NAO_APLICAVEL", cnae: null, notificacaoTipo: tipo, argumentoFatos: input.argumento_fatos };
    return passed(tool, results, { ...ctx.state, audit }, { notificacao_tipo: tipo });
  }

  if (e.caso === DESPESA) {
    const audit: AuditOutcome = { enquadramento: "NAO_APLICAVEL", cnae: null, notificacaoTipo: null, argumentoFatos: null };
    return passed(tool, [ok("MeiLegalBoundaryGuard")], { ...ctx.state, audit }, { enquadramento: "NAO_APLICAVEL" });
  }

  // Receita: barreira de vedação primeiro (HARD_STOP). CNAE fora da tabela do app é só aviso: a tabela pode estar incompleta.
  const boundary = boundaryCheck(e, ctx, input.cnae_sugerido, [input.descricao_atividade]);
  if (boundary.hard) return hardStopped(tool, boundary.hard, ctx.state);
  const cnaeCod = formatCnae(input.cnae_sugerido);
  const aviso = cnaeForaDaTabelaAviso(cnaeCod, ctx.rules.cnaesPermitidos);
  const achado = ctx.rules.cnaesPermitidos.find((c) => c.cnae === cnaeCod);
  const cnae: CnaeEntry = achado ?? {
    cnae: cnaeCod ?? ctx.profile.cnaePrincipal, ocupacao: "Fora da tabela do app", itemLc116: "", descricaoServico: input.descricao_atividade,
  };
  const avisos = aviso ? [aviso] : [];
  const audit: AuditOutcome = { enquadramento: "PERMITIDO", cnae, notificacaoTipo: null, argumentoFatos: null, avisos };
  return passed(tool, [ok("MeiLegalBoundaryGuard", aviso ?? undefined)], { ...ctx.state, audit }, {
    enquadramento: "PERMITIDO", cnae: cnae.cnae, ocupacao: cnae.ocupacao, ...(aviso ? { aviso } : {}),
  });
}

// ───────── Ferramenta 3: sincronização (ledger + tesouraria) ─────────
function handleSync(input: SyncInput, ctx: RunContext): HarnessDecision {
  const tool: ToolName = "sync_crm_and_treasury";
  const e = ctx.state.extraction;
  if (!e) {
    return blocked(tool, [fail("SchemaGuard", "ORDER_EXTRACT_FIRST", "CORRECTABLE",
      "Sync chamado antes da extração", "Chame classify_and_extract_document antes desta ferramenta.")], ctx.state, tool);
  }
  if (e.papel) return passed(tool, [ok("CrossStepConsistencyGuard", "nota lida: registro é decisão da pessoa")], ctx.state, { registrado: false });
  if (e.caso === NOTIF) return blocked(tool, [syncNotAllowed()], ctx.state, tool);
  if (e.caso === RECEITA && ctx.state.audit?.enquadramento !== "PERMITIDO") {
    return blocked(tool, [fail("SchemaGuard", "ORDER_AUDIT_FIRST", "CORRECTABLE",
      "Sync chamado antes da auditoria", "Chame audit_rio_fiscal_compliance antes de registrar a receita.")], ctx.state, tool);
  }
  const { results, vencimentoDias } = crossStepGuard(input, e, ctx.rules.params.vencimentoPadraoDias);
  const notes = vencimentoDias !== (input.vencimento_dias ?? ctx.rules.params.vencimentoPadraoDias) ? [ok("CrossStepConsistencyGuard", `vencimento fora de 0..90; usando ${vencimentoDias} dias`)] : [];
  if (results.some((r) => !r.ok)) return blocked(tool, results, ctx.state, tool);
  return passed(tool, [...results, ...notes], { ...ctx.state, sync: { acao: input.acao, vencimentoDias } }, {
    acao: input.acao, valor_total_reais: input.valor_total,
  });
}

// ───────── Ciclo de vida ─────────
/**
 * Próxima ferramenta que o fluxo exige quando o modelo para antes da hora (ex.: extraiu um pedido de nota e encerrou).
 * null quando não falta nada que o modelo possa fazer: fluxo completo, parada obrigatória, nota fiscal lida ou
 * auditoria que não permitiu a atividade.
 */
export function proximaEtapa(state: RunState): ToolName | null {
  const e = state.extraction;
  if (!e || state.hardStop || e.papel || isRunComplete(state)) return null;
  switch (e.caso) {
    case RECEITA: return !state.audit ? "audit_rio_fiscal_compliance" : state.audit.enquadramento === "PERMITIDO" ? "sync_crm_and_treasury" : null;
    case DESPESA: return "sync_crm_and_treasury";
    case NOTIF: return "audit_rio_fiscal_compliance";
    default: return null;
  }
}

export function isRunComplete(state: RunState): boolean {
  if (state.hardStop) return true;
  if (!state.extraction) return false;
  if (state.extraction.papel) return true;
  switch (state.extraction.caso) {
    case RECEITA: return state.audit?.enquadramento === "PERMITIDO" && !!state.sync;
    case DESPESA: return !!state.sync;
    case NOTIF: return !!state.audit;
    default: return false;
  }
}

// ───────── Entregável + ledgerDelta ─────────
type Final = Pick<AgentRunResponse, "status" | "deliverable" | "ledgerDelta"> & { errorMessage?: string };

const TERMOS_ENGENHARIA = ["engenharia", "engenheiro", "laudo tecnico", "responsabilidade tecnica", "ART"];

function alternativasVedacao(termos: string[], cnaePrincipal: string): string[] {
  const migracao = "Se essa demanda for recorrente, avalie com um contador a migração para ME (Simples Nacional).";
  if (termos.some((t) => TERMOS_ENGENHARIA.includes(t))) {
    return [
      `Emita como MEI apenas a parte de execução/instalação (CNAE ${cnaePrincipal}), com valor próprio.`,
      "O projeto e o laudo com ART devem ser emitidos por engenheiro habilitado ou por empresa fora do SIMEI.",
      migracao,
    ];
  }
  return [
    "Não emita esta atividade como MEI.",
    `Se houver uma parte do serviço dentro das suas ocupações de MEI (CNAE ${cnaePrincipal}), emita só essa parte, com valor próprio.`,
    migracao,
  ];
}

/** Abaixo disso a extração não vira registro: a pessoa confere e manda de novo. */
export const MIN_CONFIANCA_LEITURA = 0.6;

/** Valores em reais escritos num texto, em centavos: "620", "620,00", "1.150,00", "620.50", "2 mil". */
export function valoresNoTexto(texto: string): Set<number> {
  const out = new Set<number>();
  for (const m of texto.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?/g)) {
    const t = m[0];
    const reais = /,\d{1,2}$/.test(t) ? Number(t.replace(/\./g, "").replace(",", "."))
      : /^\d{1,3}(?:\.\d{3})+$/.test(t) ? Number(t.replace(/\./g, ""))
      : Number(t);
    if (Number.isFinite(reais)) out.add(Math.round(reais * 100));
  }
  for (const m of texto.matchAll(/(\d+(?:,\d{1,3})?)\s*mil\b/gi)) {
    const reais = Number(m[1].replace(",", ".")) * 1000;
    if (Number.isFinite(reais)) out.add(Math.round(reais * 100));
  }
  return out;
}

/**
 * A leitura ficou incerta? Em foto e PDF vale a confiança que o modelo declarou (SPEC §7.3 CA-DOC-3).
 * Texto digitado ou colado não tem leitura incerta: os caracteres chegam exatos. Ali, confiança baixa só é aceita
 * se o código achar o valor extraído escrito no próprio texto. Um pedido como "nota de 620 pro cliente X" não traz
 * número de nota nem CNPJ, e o modelo baixa a confiança por isso, não por ter lido mal.
 */
export function leituraIncerta(
  e: Pick<NormalizedExtraction, "confiancaLeitura" | "valorTotal">,
  ctx: { inputKind?: "text" | "image" | "pdf"; rawInputText: string },
): boolean {
  if (e.confiancaLeitura >= MIN_CONFIANCA_LEITURA) return false;
  if (ctx.inputKind !== "text" || e.valorTotal === null) return true;
  return !valoresNoTexto(ctx.rawInputText).has(e.valorTotal);
}

/**
 * Data em que o registro entra no ledger: a do documento, se for uma data válida, não futura e de até 5 anos atrás;
 * senão, a da análise (SPEC §7.3 CA-DOC-1). O teto é do ano dessa data, não do ano da análise.
 */
export function dataRegistro(dataDocumento: string | null, now: ISODate): { data: ISODate; origem: "DOCUMENTO" | "ANALISE" } {
  if (dataDocumento && /^\d{4}-\d{2}-\d{2}$/.test(dataDocumento)) {
    const t = Date.parse(dataDocumento + "T00:00:00Z");
    const valida = Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === dataDocumento;
    if (valida && dataDocumento <= now && Number(dataDocumento.slice(0, 4)) >= Number(now.slice(0, 4)) - 5) {
      return { data: dataDocumento, origem: "DOCUMENTO" };
    }
  }
  return { data: now, origem: "ANALISE" };
}

export function finalizeRun(ctx: RunContext): Final {
  const { state, runId, profile, ledger, now, rules } = ctx;
  const acumulado = computeAnnualRevenue(ledger, ledger.ano);

  if (state.hardStop) {
    const termos = (state.hardStop.details?.termos as string[] | undefined) ?? [];
    const valor = state.extraction?.valorTotal ?? null;
    const impacto = computeLimitStatus({ params: rules.params, 
      acumulado: acumulado + (valor ?? 0), ano: ledger.ano, dataAbertura: profile.dataAbertura, now,
    });
    const alerta: AlertaVedacao = {
      motivo: `${state.hardStop.message}. Emitir esta nota como MEI pode levar ao desenquadramento.`,
      cnaeSugerido: (state.hardStop.details?.cnae as string | undefined) ?? null,
      termosDetectados: termos,
      valorPretendido: valor,
      impactoTeto: impacto,
      alternativas: alternativasVedacao(termos, profile.cnaePrincipal),
    };
    const deliverable: Deliverable = {
      kind: "ALERTA_VEDACAO", alerta,
      textoCopiavel: `ALERTA DE VEDAÇÃO AO MEI\n${alerta.motivo}\nImpacto no teto (simulação, nada foi registrado): ${impacto.mensagem}`,
    };
    return { status: "HARD_STOP", deliverable, ledgerDelta: null };
  }

  // Nota fiscal lida: sempre vira NOTA_LIDA (com o papel, avisos e ações), mesmo que a leitura seja incerta.
  if (state.extraction?.nota && state.extraction.caso !== NOTIF) {
    const lida = buildNotaLida(ctx, state.extraction);
    const texto = resumoNotaLida(lida);
    const certa = lida.valor !== null && lida.valor > 0 && lida.confiancaLeitura >= MIN_CONFIANCA_LEITURA;
    return {
      status: certa ? "COMPLETED" : "NEEDS_REVIEW", ledgerDelta: null,
      deliverable: { kind: "NOTA_LIDA", lida, textoCopiavel: textoCopiavelNotaLida(lida) },
      ...(certa ? {} : { errorMessage: texto }),
    };
  }

  if (!isRunComplete(state) || !state.extraction) {
    return { status: "NEEDS_REVIEW", deliverable: null, ledgerDelta: null, errorMessage: "Revisão humana necessária." };
  }

  const e = state.extraction;

  if (e.caso === NOTIF) {
    const tipo = state.audit?.notificacaoTipo;
    const { competenciasSimei, competenciasTotais } = classificarNotificacao(e, profile);
    if (tipo === "ISS_AVULSO_MEI") {
      const { peticao, textoCopiavel } = buildPeticaoIss({
        extraction: e, profile,
        competenciasSimei, competenciasTotais, now,
        legalBasis: rules.legalBasis, fundamentos: rules.peticaoIssFundamentos, params: rules.params,
      });
      return { status: "COMPLETED", deliverable: { kind: "PETICAO_ADMINISTRATIVA", peticao, textoCopiavel }, ledgerDelta: null };
    }
    if (tipo === "DAS_EM_ATRASO") {
      const { plano, textoCopiavel } = buildPlanoDas({ competencias: e.competencias, profile, now, params: rules.params });
      return { status: "COMPLETED", deliverable: { kind: "PLANO_REGULARIZACAO_DAS", plano, textoCopiavel }, ledgerDelta: null };
    }
    const msg = tipo === "OUTRO" || !tipo
      ? "Tipo de notificação fora do escopo automatizado. Procure um contador."
      : "Aviso de desenquadramento: peça ainda não automatizada. Procure um contador.";
    return { status: "NEEDS_REVIEW", deliverable: null, ledgerDelta: null, errorMessage: msg };
  }

  // Nada vai para o ledger com valor que não foi lido ou com leitura incerta (SPEC §7.3 CA-DOC-3).
  if (e.valorTotal === null || e.valorTotal <= 0) {
    return { status: "NEEDS_REVIEW", deliverable: null, ledgerDelta: null,
      errorMessage: "Não encontrei o valor total no documento. Digite o valor, o cliente e a data, ou mande uma foto mais nítida." };
  }
  if (leituraIncerta(e, ctx)) {
    return { status: "NEEDS_REVIEW", deliverable: null, ledgerDelta: null,
      errorMessage: `A leitura ficou incerta (confiança de ${Math.round(e.confiancaLeitura * 100)}%). Confira valor, cliente e data e mande de novo, ou digite os dados.` };
  }
  const valor: Cents = e.valorTotal;
  const { data } = dataRegistro(e.dataDocumento, now);
  const anoReg = Number(data.slice(0, 4));
  const acumuladoReg = computeAnnualRevenue(ledger, anoReg);
  const limitBefore: LimitStatus = computeLimitStatus({ params: rules.params, acumulado: acumuladoReg, ano: anoReg, dataAbertura: profile.dataAbertura, now });
  const limitAfter: LimitStatus = e.caso === DESPESA
    ? limitBefore
    : computeLimitStatus({ params: rules.params, acumulado: acumuladoReg + valor, ano: anoReg, dataAbertura: profile.dataAbertura, now });

  if (e.caso === DESPESA) {
    // Pode ser uma compra legítima (ex.: pagar o contador) ou um serviço lido como despesa: uma pessoa decide.
    if (boundaryCheck(e, ctx, null).hard) {
      return { status: "NEEDS_REVIEW", deliverable: null, ledgerDelta: null,
        errorMessage: "O texto cita atividade vedada ao MEI e foi lido como despesa. Confira se não é um serviço que você prestaria." };
    }
    const despesa: DespesaRegistrada = {
      id: "d_" + runId, runId, data,
      fornecedorNome: e.contraparteNome ?? "Não identificado", fornecedorDoc: e.contraparteDoc,
      descricao: e.descricaoFatos, valor,
    };
    const delta: LedgerDelta = { runId, addNotas: [], addDespesas: [despesa], limitBefore, limitAfter };
    const textoCopiavel = `REGISTRO DE DESPESA\n${despesa.fornecedorNome} · ${formatBrl(valor)}\n${despesa.descricao}`;
    return { status: "COMPLETED", deliverable: { kind: "REGISTRO_DESPESA", despesa, textoCopiavel }, ledgerDelta: delta };
  }

  // Receita: espelho NFS-e
  const cnae = state.audit?.cnae;
  if (!cnae) return { status: "NEEDS_REVIEW", deliverable: null, ledgerDelta: null, errorMessage: "CNAE não validado." };
  const vencimentoDias = state.sync?.vencimentoDias ?? ctx.rules.params.vencimentoPadraoDias;
  const { espelho, textoCopiavel } = buildEspelhoNfse({ runId, extraction: { ...e, dataDocumento: data }, cnae, profile, now, valorServico: valor });
  espelho.observacoes.push(...(state.audit?.avisos ?? []));
  const nota: NotaRegistrada = {
    id: "n_" + runId, runId, dataEmissao: data,
    tomadorNome: e.contraparteNome ?? "Não identificado", tomadorDoc: e.contraparteDoc,
    tomadorTipo: e.contraparteDocTipo === "CNPJ" ? "PJ" : e.contraparteDocTipo === "CPF" ? "PF" : "DESCONHECIDO",
    descricao: cnae.descricaoServico, valor, cnae: cnae.cnae,
    vencimento: addDias(data, vencimentoDias), pago: false,
  };
  const delta: LedgerDelta = { runId, addNotas: [nota], addDespesas: [], limitBefore, limitAfter };
  return { status: "COMPLETED", deliverable: { kind: "ESPELHO_NFSE", espelho, textoCopiavel }, ledgerDelta: delta };
}
