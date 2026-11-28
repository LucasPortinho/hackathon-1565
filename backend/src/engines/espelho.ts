// src/engines/espelho.ts — FLOW-01 §7.8. Espelho NFS-e para receita de serviço. ISS nunca destacado.
import type { Cents, CnaeEntry, Deliverable, EspelhoNfse, ISODate, MeiProfile, NormalizedExtraction } from "../contracts/index.js";
import { formatBrl } from "./treasury.js";

export const OBS_SIMEI = "Prestador optante pelo SIMEI (MEI). ISS recolhido em valor fixo mensal por meio do DAS (LC 123/2006, art. 18-A). Não há destaque nem retenção de ISS nesta nota.";
export const OBS_PF = "Tomador pessoa física: emissão facultativa para o MEI.";
export const OBS_DOC = "Documento do tomador não verificado.";
export const RODAPE = "Minuta gerada automaticamente pelo Emprio. Revise antes de emitir. Não substitui contador.";

function formatDocMasked(doc: string | null): string {
  if (!doc) return "não informado";
  if (doc.length === 11) return doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  return doc.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})([0-9]{2})$/, "$1.$2.$3/$4-$5");
}

export function buildEspelhoNfse(p: {
  runId: string; extraction: NormalizedExtraction; cnae: CnaeEntry; profile: MeiProfile;
  now: ISODate; valorServico: Cents;
}): { espelho: EspelhoNfse; textoCopiavel: string } {
  const { extraction: e, cnae, profile } = p;
  const isPF = e.contraparteDocTipo === "CPF";
  const observacoes = [OBS_SIMEI];
  if (isPF) observacoes.push(OBS_PF);
  if (e.contraparteDoc === null) observacoes.push(OBS_DOC);
  // Até 200 caracteres, sem cortar palavra no meio.
  const descricaoFatos = e.descricaoFatos.length > 200 ? e.descricaoFatos.slice(0, 199).replace(/\s+\S*$/, "") + "…" : e.descricaoFatos;
  const espelho: EspelhoNfse = {
    numeroRascunho: "RASCUNHO-" + p.runId.slice(2, 8).toUpperCase(),
    dataCompetencia: e.dataDocumento ?? p.now,
    prestador: { nomeEmpresarial: profile.nomeEmpresarial, cnpj: profile.cnpj, regime: "MEI - SIMEI" },
    tomador: {
      nome: e.contraparteNome ?? "Não identificado",
      doc: e.contraparteDoc,
      docTipo: e.contraparteDocTipo,
      tipo: e.contraparteDocTipo === "CNPJ" ? "PJ" : e.contraparteDocTipo === "CPF" ? "PF" : "DESCONHECIDO",
    },
    localPrestacao: { municipio: "Rio de Janeiro", uf: "RJ", codigoIbge: "3304557", bairro: e.bairro },
    servico: { cnae: cnae.cnae, itemLc116: cnae.itemLc116, descricao: `${cnae.descricaoServico} — ${descricaoFatos}` },
    itens: e.itens,
    valorServico: p.valorServico,
    issDestacado: 0,
    observacoes,
    emissaoObrigatoria: isEmissaoObrigatoria(e),
  };
  const linhas = [
    "ESPELHO NFS-e (padrão nacional) — " + espelho.numeroRascunho,
    `Prestador: ${espelho.prestador.nomeEmpresarial} · CNPJ ${formatDocMasked(profile.cnpj)} · ${espelho.prestador.regime}`,
    `Tomador: ${espelho.tomador.nome} · ${formatDocMasked(espelho.tomador.doc)} (${espelho.tomador.tipo})`,
    `Local: ${espelho.localPrestacao.bairro ?? "—"}, Rio de Janeiro/RJ`,
    `CNAE ${cnae.cnae}${cnae.itemLc116 ? ` · Item LC 116: ${cnae.itemLc116}` : ""}`,
    `Descrição: ${espelho.servico.descricao}`,
    ...e.itens.map((it) => `• ${it.descricao}: ${it.quantidade} x ${formatBrl(it.valorUnitario)} = ${formatBrl(it.valorTotalItem)}`),
    `Valor do serviço: ${formatBrl(espelho.valorServico)}`,
    `ISS destacado: ${formatBrl(0)}`,
    "Observações: " + observacoes.join(" "),
    RODAPE,
  ];
  return { espelho, textoCopiavel: linhas.join("\n") };
}

// Emissão é obrigatória para PJ; PF é facultativa (FLOW-01 §7.8 / T-H-050).
function isEmissaoObrigatoria(e: NormalizedExtraction): boolean {
  return e.contraparteDocTipo === "CNPJ";
}

export type EspelhoDeliverable = Extract<Deliverable, { kind: "ESPELHO_NFSE" }>;
