// NOTA_LIDA: o que foi lido de uma nota (foto/PDF), o papel dela para o MEI, avisos e ações propostas. Tudo montado pelo código.
import { createHash } from "node:crypto";
import type { AcaoNotaLida, Cents, ISODate, NormalizedExtraction, NotaLida, NotaLidaDados, PapelNota } from "../contracts/index.js";
import type { RunContext } from "./context.js";
import { cnpjDoPerfil } from "./papel.js";
import { findDuplicate } from "../engines/duplicates.js";
import { computeAnnualRevenue, computeLimitStatus, formatBps, formatBrl } from "../engines/treasury.js";
import { cnaeForaDaTabelaAviso } from "./guards.js";

/** Abaixo disso a leitura não vira registro (mesmo limite do pipeline antigo). */
export const CONFIANCA_MINIMA = 0.6;

export function formatDocBr(doc: string | null): string {
  if (!doc) return "não lido";
  if (/^\d{11}$/.test(doc)) return doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  return doc.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})([0-9]{2})$/, "$1.$2.$3/$4-$5");
}

const chaveDe = (tipo: string, payload: unknown) => createHash("sha256").update(tipo + JSON.stringify(payload)).digest("hex").slice(0, 16);
const dataBr = (d: string) => d.split("-").reverse().join("/");

/** Campos importantes que ficaram sem leitura. */
export function camposNaoLidos(n: NotaLidaDados, valor: Cents | null): string[] {
  const f: string[] = [];
  if (valor === null) f.push("valor da nota");
  if (!n.emitente.nome) f.push("nome do emitente");
  if (!n.emitente.doc) f.push("CNPJ/CPF do emitente");
  if (!n.tomador.nome) f.push("nome do tomador");
  if (!n.dataEmissao) f.push("data de emissão");
  return f;
}

export function valorDaNota(e: NormalizedExtraction): { total: Cents | null; servico: Cents | null } {
  const n = e.nota!;
  const total = e.valorTotal ?? n.valorLiquido ?? n.valorServico;
  return { total, servico: n.valorServico ?? total };
}

/** Texto do serviço para o registro. */
const descricaoDe = (e: NormalizedExtraction) => {
  const n = e.nota!;
  const base = n.discriminacao ?? n.codigoServicoDescricao ?? e.descricaoFatos ?? "Serviço (NFS-e)";
  return `${base}${n.numero ? ` · NFS-e nº ${n.numero}` : ""}`.slice(0, 400);
};

export function buildNotaLida(ctx: RunContext, e: NormalizedExtraction): NotaLida {
  const n = e.nota!;
  const papel: PapelNota = e.papel ?? "INDEFINIDO";
  const { total, servico } = valorDaNota(e);
  const perfilSemCnpj = !cnpjDoPerfil(ctx.profile);
  const naoLidos = camposNaoLidos(n, total);
  const avisos: string[] = [];
  const baixa = e.confiancaLeitura < CONFIANCA_MINIMA;
  if (baixa) avisos.push(`A leitura ficou incerta (confiança de ${Math.round(e.confiancaLeitura * 100)}%). Confira cada campo antes de registrar qualquer coisa.`);
  if (naoLidos.length) avisos.push(`Não consegui ler: ${naoLidos.join(", ")}. Mande uma foto mais nítida (de frente, com boa luz e sem cortar as bordas), o PDF ou o XML da nota.`);
  avisos.push(...n.avisosLeitura);
  if (perfilSemCnpj) avisos.push("Seu CNPJ ainda não está no perfil, então não sei de que lado da nota você está. Informe abaixo.");
  if (papel === "EMITIDA_PELO_MEI") {
    const aviso = cnaeForaDaTabelaAviso(n.cnae, ctx.rules.cnaesPermitidos);
    if (n.cnae && aviso) avisos.push(aviso);
  }

  const pode = !baixa && total !== null && total > 0;
  const acoes: AcaoNotaLida[] = [];
  if (pode && papel !== "NAO_SE_APLICA") {
    const data: ISODate = n.dataEmissao ?? e.dataDocumento ?? ctx.now;
    if (!n.dataEmissao && !e.dataDocumento) avisos.push(`A data de emissão não foi lida: o registro usaria hoje (${dataBr(ctx.now)}).`);
    const descricao = descricaoDe(e);
    const notaAcao = (): AcaoNotaLida => {
      const valor = servico ?? total!;
      const nota = { dataEmissao: data, tomadorNome: n.tomador.nome ?? "Não identificado", tomadorDoc: n.tomador.doc, descricao, valor };
      const dup = findDuplicate(ctx.ledger, { addNotas: [{ ...nota, id: "nova", runId: null, tomadorTipo: "DESCONHECIDO", cnae: "", vencimento: data, pago: false }], addDespesas: [] } as never);
      if (dup) avisos.push("Parece que já existe uma nota igual no seu faturamento (mesmo cliente, valor e data).");
      return { tipo: "REGISTRAR_NOTA", chave: chaveDe("REGISTRAR_NOTA", nota), nota, ...(dup ? { permitirDuplicata: true as const } : {}),
        rotulo: papel === "INDEFINIDO"
          ? `Eu emiti: registrar como nota emitida de ${formatBrl(valor)}`
          : `${dup ? "Registrar mesmo assim a" : "Registrar a"} nota emitida de ${formatBrl(valor)} para ${nota.tomadorNome}` };
    };
    const despesaAcao = (): AcaoNotaLida => {
      const valor = total!;
      const despesa = { data, fornecedorNome: n.emitente.nome ?? "Não identificado", fornecedorDoc: n.emitente.doc, descricao, valor };
      const dup = findDuplicate(ctx.ledger, { addNotas: [], addDespesas: [{ ...despesa, id: "nova", runId: null }] } as never);
      if (dup) avisos.push("Parece que já existe uma despesa igual (mesmo fornecedor, valor e data).");
      return { tipo: "REGISTRAR_DESPESA", chave: chaveDe("REGISTRAR_DESPESA", despesa), despesa, ...(dup ? { permitirDuplicata: true as const } : {}),
        rotulo: papel === "DE_TERCEIROS" ? `Esta nota é minha: registrar como despesa de ${formatBrl(valor)}`
          : papel === "INDEFINIDO" ? `Eu recebi: registrar como despesa de ${formatBrl(valor)}`
          : `${dup ? "Registrar mesmo assim a" : "Registrar a"} despesa de ${formatBrl(valor)} com ${despesa.fornecedorNome}` };
    };
    if (papel === "EMITIDA_PELO_MEI") {
      acoes.push(notaAcao());
      const ano = Number(data.slice(0, 4));
      const antes = computeLimitStatus({ params: ctx.rules.params, acumulado: computeAnnualRevenue(ctx.ledger, ano), ano, dataAbertura: ctx.profile.dataAbertura, now: ctx.now });
      const depois = computeLimitStatus({ params: ctx.rules.params, acumulado: computeAnnualRevenue(ctx.ledger, ano) + (servico ?? total!), ano, dataAbertura: ctx.profile.dataAbertura, now: ctx.now });
      avisos.push(`Se você registrar, seu uso do teto vai de ${formatBps(antes.pctBps)} para ${formatBps(depois.pctBps)}.`);
    } else if (papel === "RECEBIDA_PELO_MEI" || papel === "DE_TERCEIROS") acoes.push(despesaAcao());
    else { acoes.push(notaAcao(), despesaAcao()); }
  }
  const lida: NotaLida = { papel, caso: e.caso, nota: n, valor: total, confiancaLeitura: e.confiancaLeitura, camposNaoLidos: naoLidos, avisos: avisos.filter(Boolean), acoes, perfilSemCnpj, perfilCnpj: cnpjDoPerfil(ctx.profile) };
  return lida;
}

/** Texto do chat, montado pelo código. */
export function resumoNotaLida(l: NotaLida): string {
  const n = l.nota;
  const em = `${n.emitente.nome ?? "emitente não lido"}${n.emitente.doc ? ` (CNPJ/CPF ${formatDocBr(n.emitente.doc)})` : ""}`;
  const to = `${n.tomador.nome ?? "tomador não lido"}${n.tomador.doc ? ` (${formatDocBr(n.tomador.doc)})` : ""}`;
  const num = n.numero ? ` nº ${n.numero}` : "";
  const valor = l.valor !== null ? formatBrl(l.valor) : "valor não lido";
  const lido = `Li a NFS-e${num} de ${valor}, emitida por ${em} para ${to}.`;
  const incerta = l.confiancaLeitura < CONFIANCA_MINIMA || l.valor === null;
  if (incerta) {
    const faltou = l.camposNaoLidos.length ? ` Não consegui ler com segurança: ${l.camposNaoLidos.join(", ")}.` : "";
    return `${lido}${faltou} Para eu registrar sem erro, mande uma foto mais nítida (de frente, com boa luz e sem cortar as bordas), o PDF ou o XML da nota. Não registrei nada.`;
  }
  switch (l.papel) {
    case "EMITIDA_PELO_MEI": return `${lido} É uma nota emitida por você: conta como receita. Nada foi registrado ainda.`;
    case "RECEBIDA_PELO_MEI": return `${lido} É uma nota em que você é o tomador: conta como despesa. Nada foi registrado ainda.`;
    case "DE_TERCEIROS":
      return `Esta nota foi emitida por ${em} para ${to}. Ela não é do seu CNPJ (${formatDocBr(l.perfilCnpj)}), então não registrei nada nem contei no seu teto. Se ela for sua mesmo, use o botão abaixo para registrar como despesa.`;
    default: return `${lido} ${l.perfilSemCnpj ? "Seu perfil ainda não tem CNPJ" : "Não consegui identificar de que lado da nota você está"}: diga se você emitiu ou recebeu esta nota. Nada foi registrado.`;
  }
}

export function textoCopiavelNotaLida(l: NotaLida): string {
  const n = l.nota;
  return [
    `NFS-e${n.numero ? ` nº ${n.numero}` : ""} · ${n.dataEmissao ?? "data não lida"}`,
    `Emitente: ${n.emitente.nome ?? "não lido"} (${formatDocBr(n.emitente.doc)})`,
    `Tomador: ${n.tomador.nome ?? "não lido"} (${formatDocBr(n.tomador.doc)})`,
    `Valor: ${l.valor !== null ? formatBrl(l.valor) : "não lido"}`,
  ].join("\n");
}
