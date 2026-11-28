// Run determinístico a partir do XML de uma nota já emitida (SPEC Parte II, CA-DOC-5). Nenhuma chamada ao modelo:
// os dados vêm estruturados, e o registro só acontece na confirmação, como nos outros documentos.
import type { AgentRunResponse, Cents, DespesaRegistrada, ISODate, LedgerDelta, LedgerSnapshot, MeiProfile, NotaRegistrada } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";
import { addDias } from "../engines/dates.js";
import { papelDoMei, type NotaXml } from "../engines/nota-xml.js";
import { computeAnnualRevenue, computeLimitStatus, formatBrl } from "../engines/treasury.js";
import { finalEvents } from "./trace.js";

export function runFromNotaXml(nota: NotaXml, p: { runId: string; profile: MeiProfile; ledger: LedgerSnapshot; now: ISODate; rules: Rules }): AgentRunResponse {
  const { runId, profile, ledger, now, rules } = p;
  const papel = papelDoMei(nota, profile.cnpj);
  const metrics = { modelCalls: 0, toolCalls: 0, blocks: 0, selfCorrections: 0, inputTokens: 0, outputTokens: 0, latencyMs: 0 };
  const lido = {
    id: `${runId}-0`, runId, seq: 0, step: 0, tsMs: 0, type: "HARNESS_PASS" as const, status: "PASS" as const,
    title: `XML ${nota.modelo === "NFE" ? "NF-e" : "NFS-e"} lido sem IA`,
    message: `Nota ${nota.numero ?? "sem número"} de ${nota.dataEmissao}, ${formatBrl(nota.valor)}.`, details: { chave: nota.chave },
  };
  if (papel === "ALHEIA" || nota.dataCompetencia > now) {
    const errorMessage = papel === "ALHEIA"
      ? "Esta nota não tem o seu CNPJ como emitente nem como destinatário. Confira se é a nota certa."
      : "A data da nota está no futuro. Confira o arquivo.";
    const fin = { status: "NEEDS_REVIEW" as const, deliverable: null, ledgerDelta: null };
    return { runId, caso: null, mode: "live", ...fin, errorMessage, metrics, trace: [lido, ...finalEvents(fin, { runId, seqStart: 1, tsMs: 0 })] };
  }

  const data = nota.dataCompetencia;
  const ano = Number(data.slice(0, 4));
  const acumulado = computeAnnualRevenue(ledger, ano);
  const limite = (extra: Cents) => computeLimitStatus({ params: rules.params, acumulado: acumulado + extra, ano, dataAbertura: profile.dataAbertura, now });
  const outra = papel === "RECEITA" ? nota.destinatario : nota.emitente;
  const contraparte = { nome: outra.nome ?? "Não identificado", doc: outra.doc };
  const descricao = nota.descricao ?? (nota.modelo === "NFE" ? "Produtos (NF-e)" : "Serviço (NFS-e)");
  const numero = nota.numero ? ` nº ${nota.numero}` : "";

  let delta: LedgerDelta;
  if (papel === "RECEITA") {
    const n: NotaRegistrada = {
      id: "n_" + runId, runId, dataEmissao: data, tomadorNome: contraparte.nome, tomadorDoc: contraparte.doc,
      tomadorTipo: contraparte.doc?.length === 14 ? "PJ" : contraparte.doc?.length === 11 ? "PF" : "DESCONHECIDO",
      descricao: `${descricao}${numero}`.slice(0, 400), valor: nota.valor, cnae: profile.cnaePrincipal,
      vencimento: addDias(data, rules.params.vencimentoPadraoDias), pago: false,
    };
    delta = { runId, addNotas: [n], addDespesas: [], limitBefore: limite(0), limitAfter: limite(nota.valor) };
  } else {
    const d: DespesaRegistrada = {
      id: "d_" + runId, runId, data, fornecedorNome: contraparte.nome, fornecedorDoc: contraparte.doc,
      descricao: `${descricao}${numero}`.slice(0, 400), valor: nota.valor,
    };
    delta = { runId, addNotas: [], addDespesas: [d], limitBefore: limite(0), limitAfter: limite(0) };
  }
  const deliverable = {
    kind: "NOTA_IMPORTADA" as const, papel, modelo: nota.modelo, numero: nota.numero, chave: nota.chave, data, contraparte, descricao, valor: nota.valor,
    textoCopiavel: `${papel === "RECEITA" ? "NOTA EMITIDA" : "NOTA RECEBIDA"}${numero} · ${data}\n${contraparte.nome} · ${formatBrl(nota.valor)}\n${descricao}`,
  };
  const fin = { status: "COMPLETED" as const, deliverable, ledgerDelta: delta };
  return {
    runId, caso: papel === "RECEITA" ? "NOTA_SERVICO_RECEITA" : "NOTA_INSUMO_DESPESA", mode: "live", ...fin, metrics,
    trace: [lido, ...finalEvents(fin, { runId, seqStart: 1, tsMs: 0 })],
  };
}
