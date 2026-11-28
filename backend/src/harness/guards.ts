// src/harness/guards.ts — guards puros do Harness (FLOW-01 §7, FLOW-02 §5). Dinheiro sempre em centavos.
import type { Cents, CnaeEntry, ExtractionInput, GuardResult, MeiProfile, NormalizedExtraction, NotificacaoTipo, SyncInput } from "../contracts/index.js";
import { classifyDoc, toCents } from "./validators.js";
import { formatBrl } from "../engines/treasury.js";
import { classificarNotificacao } from "../engines/legal.js";

const CITATION_RE = /\b(art\.?|artigo|lei|lc|decreto|s[úu]mula|resolu[çc][ãa]o|inciso)\b|§/i;

export function fail(
  guard: GuardResult["guard"], code: string, kind: "CORRECTABLE" | "HARD_STOP",
  message: string, feedbackToModel: string, details?: Record<string, unknown>,
): GuardResult {
  return { guard, ok: false, kind, code, message, feedbackToModel, details };
}

export const ok = (guard: GuardResult["guard"], note?: string): GuardResult => ({ guard, ok: true, note });

// ───────── SchemaGuard ─────────
export function schemaFailure(zodMessage: string): GuardResult {
  return fail("SchemaGuard", "SCHEMA", "CORRECTABLE",
    "Os dados da ferramenta não passaram na validação de schema.",
    `Corrija o input desta ferramenta e chame-a de novo. Erro: ${zodMessage}`);
}

// ───────── MathIntegrityGuard ─────────
export function mathIntegrityGuard(input: ExtractionInput, tolerance: number): GuardResult[] {
  const itens = input.itens;
  const isNotif = input.caso === "NOTIFICACAO_DEFESA_FISCAL";

  for (let i = 0; i < itens.length; i++) {
    const it = itens[i];
    const unit = toCents(it.valor_unitario);
    const total = toCents(it.valor_total_item);
    const calc = Math.round(it.quantidade * unit);
    if (Math.abs(calc - total) > tolerance) {
      return [fail("MathIntegrityGuard", "MATH_ITEM", "CORRECTABLE",
        `Item ${i + 1} ('${it.descricao}') não fecha: ${it.quantidade} × ${formatBrl(unit)} ≠ ${formatBrl(total)}`,
        `Item ${i + 1} ('${it.descricao}'): ${it.quantidade} × ${formatBrl(unit)} = ${formatBrl(calc)}, mas você informou ${formatBrl(total)}. Releia a linha.`)];
    }
  }

  // Referência da soma dos itens: o valor do serviço (NFS-e) ou, sem ele, o total impresso.
  const refSoma = input.valor_servico ?? input.valor_total;
  if (itens.length > 0 && refSoma !== null && refSoma !== undefined) {
    const soma = itens.reduce((s, it) => s + toCents(it.valor_total_item), 0);
    const total = toCents(refSoma);
    if (Math.abs(soma - total) > tolerance) {
      const dif = Math.abs(soma - total);
      return [fail("MathIntegrityGuard", "MATH_SUM", "CORRECTABLE",
        `Soma diverge: ${formatBrl(soma)} ≠ ${formatBrl(total)}`,
        `A soma dos itens é ${formatBrl(soma)}, mas o ${input.valor_servico != null ? "valor do serviço" : "total"} do documento é ${formatBrl(total)} (diferença ${formatBrl(dif)}). Releia todas as linhas, inclusive descontos, taxas e frete.`)];
    }
  }

  // NFS-e: serviço − deduções − retenções = líquido. Sem retenção informada e com ISS retido, não dá para conferir.
  if (input.valor_servico != null && input.valor_liquido != null) {
    const servico = toCents(input.valor_servico);
    const liquido = toCents(input.valor_liquido);
    const deducoes = toCents(input.descontos ?? 0);
    const retencoes = toCents(input.valor_retencoes ?? 0);
    const esperado = servico - deducoes - retencoes;
    const retencaoDesconhecida = input.iss_retido === true && input.valor_retencoes == null;
    if (liquido > servico + tolerance || (!retencaoDesconhecida && Math.abs(esperado - liquido) > tolerance)) {
      return [fail("MathIntegrityGuard", "MATH_LIQUIDO", "CORRECTABLE",
        `Líquido não fecha: ${formatBrl(servico)} − ${formatBrl(deducoes)} − ${formatBrl(retencoes)} ≠ ${formatBrl(liquido)}`,
        `Valor do serviço ${formatBrl(servico)}, deduções/descontos ${formatBrl(deducoes)} e retenções ${formatBrl(retencoes)} dão ${formatBrl(esperado)}, mas o líquido lido é ${formatBrl(liquido)}. Releia os valores da nota (se não houver deduções ou retenções, use null).`)];
    }
  }

  if (isNotif && input.base_calculo !== null && input.aliquota !== null) {
    const principal = itens.find((it) => /imposto|ISS|principal/i.test(it.descricao));
    if (principal) {
      const base = toCents(input.base_calculo);
      const calc = Math.round(base * input.aliquota);
      const p = toCents(principal.valor_total_item);
      if (Math.abs(calc - p) > tolerance) {
        return [fail("MathIntegrityGuard", "MATH_TAX", "CORRECTABLE",
          `Imposto não fecha com base × alíquota: ${formatBrl(calc)} ≠ ${formatBrl(p)}`,
          `Base ${formatBrl(base)} × alíquota ${input.aliquota} = ${formatBrl(calc)}, mas o imposto lido é ${formatBrl(p)}.`)];
      }
    }
  }

  const semValor = input.valor_total === null && input.valor_servico == null && input.valor_liquido == null;
  // Leitura incerta pode vir sem valor: o sistema diz o que não leu. Com confiança alta, o valor tem de existir.
  if (input.caso !== "NOTIFICACAO_DEFESA_FISCAL" && semValor && input.confianca_leitura >= 0.6) {
    return [fail("MathIntegrityGuard", "MATH_EMPTY", "CORRECTABLE",
      "Valor total não informado.", "Informe valor_total.")];
  }

  if (itens.length === 0 && !semValor) {
    return [ok("MathIntegrityGuard", "sem itens; soma não verificável")];
  }
  return [ok("MathIntegrityGuard")];
}

// ───────── CpfCnpjModulo11Guard ─────────
export function cpfCnpjGuard(input: ExtractionInput): GuardResult {
  const docs: { rotulo: string; valor: string | null | undefined }[] = [
    { rotulo: "do tomador", valor: input.contraparte_doc },
    { rotulo: "do emitente", valor: input.emitente?.documento },
    { rotulo: "do tomador da nota", valor: input.tomador?.documento },
  ];
  const informados = docs.filter((d) => d.valor);
  if (informados.length === 0) return ok("CpfCnpjModulo11Guard", "Documento do tomador não verificado");
  for (const { rotulo, valor } of informados) {
    // CPF mascarado na nota (***.123.456-**): não há o que conferir.
    if (/[*•]/.test(valor!)) continue;
    const c = classifyDoc(valor!);
    if (!c) {
      return fail("CpfCnpjModulo11Guard", "DOC_FORMAT", "CORRECTABLE",
        `Documento ${rotulo} em formato inválido: ${valor}`,
        `O documento ${rotulo} (${valor}) não tem formato de CPF ou CNPJ. Releia os números com atenção, ou use null se estiver ilegível ou mascarado.`);
    }
    if (!c.valid) {
      return fail("CpfCnpjModulo11Guard", "DOC_DV", "CORRECTABLE",
        `Dígito verificador inválido em ${c.normalized}`,
        `O documento ${rotulo} (${c.normalized}) tem dígito verificador inválido (Módulo 11). Releia os números do CPF/CNPJ com atenção.`);
    }
  }
  return ok("CpfCnpjModulo11Guard");
}

// ───────── LegalCitationGuard ─────────
export function legalCitationGuard(text: string | null, field: string): GuardResult {
  if (!text) return ok("LegalCitationGuard");
  const m = text.match(CITATION_RE);
  if (m) {
    return fail("LegalCitationGuard", "CITATION_IN_FACTS", "CORRECTABLE",
      `Citação de norma em ${field}: '${m[0]}'`,
      `Remova referências a normas de ${field} ('${m[0]}'). Descreva apenas os fatos.`);
  }
  return ok("LegalCitationGuard");
}

// ───────── MeiLegalBoundaryGuard (audit, só receita) ─────────
export const normalizeText = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function meiLegalBoundaryGuard(p: { cnae: string | null; rawText: string; cnaesVedados: string[]; palavrasVedadas: string[] }): { hard: GuardResult | null } {
  const norm = normalizeText(p.rawText);
  const termos: string[] = [];
  for (const t of p.palavrasVedadas) {
    // O termo é editável: escapado, para nunca virar expressão regular.
    const literal = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (t.trim() && new RegExp(`(?<![a-z0-9])${literal}(?![a-z0-9])`).test(norm)) termos.push(t);
  }
  if (/\bART\b/.test(p.rawText)) termos.push("ART");
  if (termos.length > 0) {
    const motivo = `Atividade vedada ao MEI: ${termos.join(", ")}.`;
    return { hard: fail("MeiLegalBoundaryGuard", "MEI_VEDADO_TERMO", "HARD_STOP", motivo,
      "Atividade vedada ao MEI. Não gere a nota. O caso deve ser encaminhado a um contador.", { termos }) };
  }
  if (p.cnae && p.cnaesVedados.includes(p.cnae)) {
    return { hard: fail("MeiLegalBoundaryGuard", "MEI_VEDADO_CNAE", "HARD_STOP",
      `Atividade vedada ao MEI: CNAE ${p.cnae}.`,
      "Atividade vedada ao MEI. Não gere a nota.", { cnae: p.cnae, termos: [] }) };
  }
  return { hard: null };
}

/** CNAE fora da tabela do app NÃO bloqueia: a tabela pode estar incompleta. Devolve o aviso, ou null se consta. */
export function cnaeForaDaTabelaAviso(cnae: string | null, permitidos: CnaeEntry[]): string | null {
  if (cnae && permitidos.some((c) => c.cnae === cnae)) return null;
  return cnae
    ? `CNAE ${cnae} não consta como ocupação MEI na tabela do app: confira.`
    : "CNAE não informado: confira se a atividade é permitida ao MEI.";
}

// ───────── Classificação de notificação (FLOW-02 §5.1) ─────────
export function notificationTypeCheck(e: NormalizedExtraction, profile: MeiProfile, haiku: NotificacaoTipo | null):
  { tipo: NotificacaoTipo; result: GuardResult } {
  const { tipo } = classificarNotificacao(e, profile);
  const note = haiku && haiku !== tipo ? `Classificação ajustada pelo Harness: ${haiku} → ${tipo}` : undefined;
  return { tipo, result: ok("MeiLegalBoundaryGuard", note) };
}

// ───────── CrossStepConsistencyGuard (sync) ─────────
export function crossStepGuard(input: SyncInput, e: NormalizedExtraction, vencimentoPadrao: number): { results: GuardResult[]; vencimentoDias: number } {
  const results: GuardResult[] = [];
  const valorCents: Cents = toCents(input.valor_total);
  if (e.valorTotal !== null && valorCents !== e.valorTotal) {
    results.push(fail("CrossStepConsistencyGuard", "SYNC_VALUE_MISMATCH", "CORRECTABLE",
      `Valor do sync ${formatBrl(valorCents)} ≠ validado ${formatBrl(e.valorTotal)}`,
      `Use o valor validado ${formatBrl(e.valorTotal)}.`));
  }
  const docSync = input.contraparte_doc ? input.contraparte_doc.replace(/[.\/\-\s]/g, "").toUpperCase() : null;
  if (docSync !== e.contraparteDoc) {
    results.push(fail("CrossStepConsistencyGuard", "SYNC_DOC_MISMATCH", "CORRECTABLE",
      "Documento do sync diferente da extração",
      `Use o documento da extração validada: ${e.contraparteDoc ?? "null"}.`));
  }
  const acaoEsperada = e.caso === "NOTA_SERVICO_RECEITA" ? "REGISTRAR_RECEITA" : "REGISTRAR_DESPESA";
  if (input.acao !== acaoEsperada) {
    results.push(fail("CrossStepConsistencyGuard", "SYNC_ACTION_MISMATCH", "CORRECTABLE",
      `Ação ${input.acao} incoerente com o caso`,
      `Para este caso use acao = ${acaoEsperada}.`));
  }
  let vencimentoDias = input.vencimento_dias ?? vencimentoPadrao;
  if (vencimentoDias < 0 || vencimentoDias > 90) vencimentoDias = vencimentoPadrao;
  if (results.length === 0) results.push(ok("CrossStepConsistencyGuard"));
  return { results, vencimentoDias };
}

export function syncNotAllowed(): GuardResult {
  return fail("CrossStepConsistencyGuard", "SYNC_NOT_ALLOWED", "CORRECTABLE",
    "Caso de notificação não gera receita nem despesa",
    "Notificação não registra receita nem despesa. Não chame sync_crm_and_treasury para este caso.");
}

