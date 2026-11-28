// src/harness/trace.ts — Audit Trail gerado pelo Harness (FLOW-04 §6.1).
import type { AgentRunResponse, AuditEvent, GuardName, GuardResult, HarnessDecision, LimitLevel } from "../contracts/index.js";
import { formatBps } from "../engines/treasury.js";

const LEVEL_PT: Record<LimitLevel, string> = {
  OK: "OK", ATENCAO: "ATENÇÃO", CRITICO: "CRÍTICO", EXCEDIDO_ATE_20: "EXCEDIDO", EXCEDIDO_ACIMA_20: "EXCEDIDO +20%",
};

const clip = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

const PASS_TITLE: Partial<Record<GuardName, (r: Extract<GuardResult, { ok: true }>) => string>> = {
  SchemaGuard: () => "Schema ok",
  MathIntegrityGuard: () => "Soma ok",
  CpfCnpjModulo11Guard: (r) => (r.note ? "Documento não verificado" : "CNPJ válido (Módulo 11)"),
  LegalCitationGuard: () => "Sem citação",
  MeiLegalBoundaryGuard: (r) => (r.note ? clip(r.note) : "CNAE permitido ao MEI"),
  CrossStepConsistencyGuard: (r) => (r.note ? clip(r.note) : "Consistente com a extração"),
};

export function decisionToEvents(
  d: HarnessDecision,
  base: { runId: string; step: number; seqStart: number; tsMs: number; previouslyBlocked: boolean },
): AuditEvent[] {
  const events: Omit<AuditEvent, "id" | "seq">[] = [];
  const toolName = d.tool as AuditEvent["tool"];
  const push = (e: Omit<AuditEvent, "id" | "seq" | "runId" | "step" | "tsMs">) =>
    events.push({ ...e, runId: base.runId, step: base.step, tsMs: base.tsMs });

  if (d.status === "BLOCKED") {
    for (const r of d.guardResults) {
      if (r.ok) continue;
      push({ type: "HARNESS_BLOCK", status: "BLOCKED", tool: toolName, guard: r.guard, title: clip(r.message), message: r.feedbackToModel, details: { code: r.code, kind: r.kind, ...r.details } });
    }
  } else if (d.status === "HARD_STOP") {
    for (const r of d.guardResults) {
      if (r.ok) continue;
      push({ type: "HARD_STOP", status: "BLOCKED", tool: toolName, guard: r.guard, title: clip(`${r.guard}: atividade vedada ao MEI`), message: r.message, details: { code: r.code, ...r.details } });
    }
  } else {
    if (base.previouslyBlocked) {
      push({ type: "SELF_CORRECTION", status: "RETRIED", tool: toolName, title: "Haiku corrigiu após bloqueio", message: "Ferramenta aceita depois de um bloqueio anterior neste run." });
    }
    const titles = d.guardResults.filter((r): r is Extract<GuardResult, { ok: true }> => r.ok).map((r) => PASS_TITLE[r.guard]?.(r) ?? r.guard);
    const overrideNote = d.guardResults.find((r) => r.ok && r.note?.startsWith("Classificação ajustada"));
    push({
      type: "HARNESS_PASS", status: "PASS", tool: toolName, guard: d.guardResults.length === 1 ? d.guardResults[0].guard : undefined,
      title: clip(titles.join(" · ") || "Aprovado"), message: "Todos os guards aprovaram a saída do modelo.",
      details: overrideNote ? { override: true, note: overrideNote.ok ? overrideNote.note : undefined } : undefined,
    });
  }
  return events.map((e, i) => ({ ...e, id: `${base.runId}-${base.seqStart + i}`, seq: base.seqStart + i }));
}

export function finalEvents(
  r: Pick<AgentRunResponse, "status" | "deliverable" | "ledgerDelta">,
  base: { runId: string; seqStart: number; tsMs: number },
): AuditEvent[] {
  const events: Omit<AuditEvent, "id" | "seq">[] = [];
  const common = { runId: base.runId, step: 0, tsMs: base.tsMs };
  if (r.ledgerDelta) {
    const { limitBefore: b, limitAfter: a } = r.ledgerDelta;
    const crossed = b.level !== a.level;
    const ok = a.level === "OK" || a.level === "ATENCAO";
    events.push({ ...common, type: "LIMIT_CHECK", status: ok ? "PASS" : "INFO", guard: "MeiLimitSentinel",
      title: `Teto: ${formatBps(b.pctBps)} → ${formatBps(a.pctBps)} (${LEVEL_PT[a.level]})`,
      message: a.mensagem, details: { before: b.pctBps, after: a.pctBps, crossed, simulated: false } });
  }
  const kind = r.deliverable?.kind;
  const title =
    kind === "ESPELHO_NFSE" ? "Espelho NFS-e gerado"
    : kind === "PETICAO_ADMINISTRATIVA" ? "Petição gerada"
    : kind === "PLANO_REGULARIZACAO_DAS" ? "Plano DAS gerado"
    : kind === "ALERTA_VEDACAO" ? "Emissão bloqueada"
    : kind === "REGISTRO_DESPESA" ? "Despesa registrada"
    : kind === "NOTA_LIDA" ? "Nota lida"
    : kind === "NOTA_IMPORTADA" ? "Nota lida do XML"
    : "Revisão humana necessária";
  const status = r.status === "COMPLETED" ? "PASS" : r.status === "HARD_STOP" ? "BLOCKED" : "INFO";
  events.push({ ...common, type: "FINAL", status, title, message: r.deliverable ? "Entregável pronto para copiar." : "Nenhum entregável automático.", details: { status: r.status } });
  return events.map((e, i) => ({ ...e, id: `${base.runId}-${base.seqStart + i}`, seq: base.seqStart + i }));
}
