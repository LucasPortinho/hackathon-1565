// src/engines/legal.ts — FLOW-02. Classificação, petição (ISS) e plano DAS. Sem texto livre do modelo.
import type { Cents, ISODate, MeiProfile, NormalizedExtraction, NotificacaoTipo, PeticaoAdministrativa, PlanoRegularizacaoDas } from "../contracts/index.js";
import type { Params } from "../defaults/parameters.js";
import type { LegalBasisEntry } from "../rules/types.js";
import { addDias, dataCurtaBr, dataExtensoPt, diffDias } from "./dates.js";
import { dasMensal, formatBrl } from "./treasury.js";

const mesOf = (d: ISODate) => d.slice(0, 7);

export function classificarNotificacao(e: NormalizedExtraction, profile: MeiProfile): { tipo: NotificacaoTipo; competenciasSimei: number; competenciasTotais: number } {
  const inicioSimei = mesOf(profile.optanteSimeiDesde);
  const total = e.competencias.length;
  const simei = e.competencias.filter((c) => c >= inicioSimei).length;
  if (e.tributoCobrado === "ISS" && simei >= 1) return { tipo: "ISS_AVULSO_MEI", competenciasSimei: simei, competenciasTotais: total };
  if (e.tributoCobrado === "DAS") return { tipo: "DAS_EM_ATRASO", competenciasSimei: simei, competenciasTotais: total };
  if (e.tributoCobrado === "SIMEI_DESENQUADRAMENTO") return { tipo: "AVISO_DESENQUADRAMENTO", competenciasSimei: simei, competenciasTotais: total };
  return { tipo: "OUTRO", competenciasSimei: simei, competenciasTotais: total };
}

const formatCnpj = (c: string) => c.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})([0-9]{2})$/, "$1.$2.$3/$4-$5");

export function competenciasFmt(comps: string[]): string {
  if (comps.length === 0) return "—";
  const fmt = (c: string) => `${c.slice(5, 7)}/${c.slice(0, 4)}`;
  const contiguous = comps.every((c, i) => {
    if (i === 0) return true;
    const [ya, ma] = comps[i - 1].split("-").map(Number);
    const [yb, mb] = c.split("-").map(Number);
    return ya * 12 + ma + 1 === yb * 12 + mb;
  });
  if (contiguous && comps.length > 1) return `${fmt(comps[0])} a ${fmt(comps[comps.length - 1])}`;
  return comps.map(fmt).join(", ");
}

export function buildPeticaoIss(p: {
  extraction: NormalizedExtraction; profile: MeiProfile;
  competenciasSimei: number; competenciasTotais: number; now: ISODate;
  legalBasis: Record<string, LegalBasisEntry>; fundamentos: string[]; params: Pick<Params, "prazoImpugnacaoDias">;
}): { peticao: PeticaoAdministrativa; textoCopiavel: string } {
  const { extraction: e, profile } = p;
  const cnpjFmt = formatCnpj(profile.cnpj);
  const numeroAuto = e.numeroAutoOuGuia;
  const dataCiencia = e.dataCiencia;
  const dataLimite = dataCiencia ? addDias(dataCiencia, p.params.prazoImpugnacaoDias) : null;
  const diasRestantes = dataLimite ? diffDias(dataLimite, p.now) : null;
  const valorTotal = e.valorTotal ?? 0;
  const valorContestado: Cents = p.competenciasTotais > 0
    ? Math.round((valorTotal * p.competenciasSimei) / p.competenciasTotais)
    : valorTotal;
  const comps = competenciasFmt(e.competencias);
  const base = e.baseCalculo !== null ? formatBrl(e.baseCalculo) : "—";

  const titulo = "IMPUGNAÇÃO ADMINISTRATIVA DE LANÇAMENTO DE ISS";
  const enderecamento = "À Secretaria Municipal de Fazenda do Município do Rio de Janeiro — Instância competente para julgamento de impugnações de lançamento";
  const qualificacao = `${profile.nomeEmpresarial}, inscrita no CNPJ sob nº ${cnpjFmt}, Microempreendedor Individual optante pelo SIMEI desde ${dataCurtaBr(profile.optanteSimeiDesde)}, estabelecida em ${profile.bairro}, Rio de Janeiro/RJ, vem, respeitosamente, apresentar IMPUGNAÇÃO à Notificação de Lançamento nº ${numeroAuto ?? "—"}, pelos fatos e fundamentos a seguir.`;
  // Os fatos vêm só da notificação lida e do perfil. O texto livre do modelo não entra na peça, e
  // o pagamento do DAS não é afirmado: ele depende dos comprovantes, que só a pessoa pode conferir.
  const inicioSimei = mesOf(profile.optanteSimeiDesde);
  const dentro = e.competencias.filter((c) => c >= inicioSimei);
  const fora = e.competencias.filter((c) => c < inicioSimei);
  const dosFatos = [
    `A contribuinte recebeu a Notificação de Lançamento nº ${numeroAuto ?? "—"}${dataCiencia ? `, com ciência em ${dataCurtaBr(dataCiencia)}` : ""}, que exige o total de ${formatBrl(valorTotal)} a título de ISS das competências ${comps}${e.baseCalculo !== null ? `, apurado sobre base de cálculo de ${base}` : ""}.`,
    `A contribuinte é optante pelo SIMEI desde ${dataCurtaBr(profile.optanteSimeiDesde)}. Nas competências ${competenciasFmt(dentro)} já estava enquadrada nesse regime, em que o ISS é devido em valor fixo mensal, incluído no DAS.`,
    "Por isso, a cobrança em separado de ISS sobre receitas abrangidas pelo regime é indevida.",
    ...(fora.length ? [`As competências ${competenciasFmt(fora)} são anteriores ao enquadramento e não são abrangidas por esta impugnação.`] : []),
  ].join("\n\n");
  const doDireito = p.fundamentos
    .map((id) => p.legalBasis[id])
    .filter((l): l is LegalBasisEntry => !!l)
    .map((l) => ({ id: l.id, citacao: l.citacao, texto: l.texto }));
  const dosPedidos = [
    "O recebimento desta impugnação, com a suspensão da exigibilidade do crédito durante sua apreciação.",
    `O cancelamento integral do lançamento nº ${numeroAuto ?? "—"}, no valor de ${formatBrl(valorContestado)}, por exigir em separado ISS abrangido pelo regime de valor fixo.`,
    "Subsidiariamente, havendo pagamento, a restituição do valor pago indevidamente, devidamente atualizado.",
    "A intimação da contribuinte de todos os atos do processo.",
  ];
  const anexos = [
    "Cópia da notificação de lançamento",
    "Certificado da Condição de Microempreendedor Individual (CCMEI)",
    `Extratos/comprovantes de pagamento do DAS das competências ${comps}`,
    "Documento de identificação do titular",
  ];
  const instrucoesProtocolo = [
    `Antes de protocolar, confira nos comprovantes se os DAS das competências ${competenciasFmt(dentro)} foram pagos. Se algum estiver em aberto, fale com um contador.`,
    "Protocole pelo canal indicado na própria notificação (em regra, Carioca Digital ou atendimento da SMF).",
    "Anexe os documentos listados, em PDF.",
    "Guarde o número de protocolo e acompanhe o prazo de resposta.",
  ];
  const rodape = "Minuta gerada automaticamente pelo Emprio. Revise antes de protocolar. Não substitui contador ou advogado.";

  const peticao: PeticaoAdministrativa = {
    titulo, enderecamento, qualificacao, numeroAuto, dosFatos, doDireito, dosPedidos, anexos, instrucoesProtocolo,
    prazo: { dataCiencia, dataLimite, diasRestantes }, valorContestado, rodape,
  };
  const texto = [
    titulo, enderecamento, qualificacao, "",
    "I – DOS FATOS", dosFatos, "",
    "II – DO DIREITO", ...doDireito.map((d) => `• ${d.texto} (${d.citacao})`), "",
    "III – DOS PEDIDOS", ...dosPedidos.map((x, i) => `${i + 1}. ${x}`), "",
    "ANEXOS", ...anexos.map((x) => `- ${x}`), "",
    `Rio de Janeiro, ${dataExtensoPt(p.now)}.`, "_____________________", profile.nome, "", rodape,
  ].join("\n");
  return { peticao, textoCopiavel: texto };
}

/** Aviso fixo da LC 238/2026 no plano de DAS. A leitura da remissão é controversa (ver knowledge/kb.ts, DIVIDAS_REMISSAO). */
export const AVISO_LC238_PLANO_DAS =
  "Atenção: a LC 238/2026 prevê perdão (remissão) de dívidas do INSS do MEI, mas o alcance ainda é controverso (quais datas valem e se é preciso pedir). Antes de pagar INSS de competências antigas, confirme com um contador. O ICMS e o ISS do DAS continuam devidos, e o que já foi pago não é devolvido.";

export function buildPlanoDas(p: {
  competencias: string[]; profile: MeiProfile; now: ISODate;
  params: Pick<Params, "salarioMinimo" | "dasIss" | "dasIcms" | "selicAnualPadrao">;
}): { plano: PlanoRegularizacaoDas; textoCopiavel: string } {
  const selicMensal = Math.pow(1 + p.params.selicAnualPadrao, 1 / 12) - 1;
  const valorDas = dasMensal(p.profile.tipoAtividade, p.params);
  let original = 0, multaTotal = 0, jurosTotal = 0;
  for (const comp of p.competencias) {
    const [ano, mes] = comp.split("-").map(Number);
    const venc = mes === 12 ? `${ano + 1}-01-20` : `${ano}-${String(mes + 1).padStart(2, "0")}-20`;
    const diasAtraso = Math.max(0, diffDias(p.now, venc));
    const multa = Math.round((valorDas * Math.min(33 * diasAtraso, 2000)) / 10000);
    const [anoNow, mesNow] = [Number(p.now.slice(0, 4)), Number(p.now.slice(5, 7))];
    const [anoV, mesV] = venc.split("-").map(Number);
    const mesesSelic = Math.max(0, (anoNow * 12 + mesNow) - (anoV * 12 + mesV) - 1);
    const juros = diasAtraso > 0 ? Math.round(valorDas * (mesesSelic * selicMensal + 0.01)) : 0;
    original += valorDas; multaTotal += multa; jurosTotal += juros;
  }
  const lista = p.competencias.map((c) => `${c.slice(5, 7)}/${c.slice(0, 4)}`).join(", ");
  const passos = [
    "Acesse o PGMEI no gov.br e escolha 'Emitir Guia de Pagamento (DAS)'.",
    `Selecione as competências ${lista}; o sistema recalcula multa e juros na data de pagamento.`,
    "Sem caixa para pagar à vista? Solicite o parcelamento do MEI no Portal do Simples Nacional.",
    "Valores estimados. O valor oficial é o calculado pelo PGMEI.",
    AVISO_LC238_PLANO_DAS,
  ];
  const plano: PlanoRegularizacaoDas = {
    competencias: p.competencias, valorOriginal: original, multa: multaTotal, juros: jurosTotal,
    totalEstimado: original + multaTotal + jurosTotal, passos,
  };
  const texto = [
    "PLANO DE REGULARIZAÇÃO DO DAS EM ATRASO",
    `Competências: ${lista}`,
    `Valor original: ${formatBrl(original)} · Multa: ${formatBrl(multaTotal)} · Juros: ${formatBrl(jurosTotal)}`,
    `Total estimado: ${formatBrl(plano.totalEstimado)}`,
    ...passos.map((x, i) => `${i + 1}. ${x}`),
  ].join("\n");
  return { plano, textoCopiavel: texto };
}
