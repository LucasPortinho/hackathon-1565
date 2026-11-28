// src/engines/treasury.ts — FLOW-03 §5. Determinístico. `params` e `now` são injetados.
import type { Bps, Cents, ISODate, LedgerSnapshot, LimitLevel, LimitStatus, SelicSimulation, TipoAtividadeMei } from "../contracts/index.js";
import type { Params } from "../defaults/parameters.js";

const ano = (d: ISODate) => Number(d.slice(0, 4));
const mes = (d: ISODate) => Number(d.slice(5, 7));

export function computeAnnualRevenue(ledger: LedgerSnapshot, anoRef: number): Cents {
  return ledger.notas.filter((n) => ano(n.dataEmissao) === anoRef).reduce((s, n) => s + n.valor, 0);
}

const LEVEL_ORDER: LimitLevel[] = ["OK", "ATENCAO", "CRITICO", "EXCEDIDO_ATE_20", "EXCEDIDO_ACIMA_20"];
const levelRank = (l: LimitLevel) => LEVEL_ORDER.indexOf(l);

function levelOf(x: Cents, teto: Cents): LimitLevel {
  if (x * 100 < teto * 80) return "OK";
  if (x * 100 < teto * 95) return "ATENCAO";
  if (x <= teto) return "CRITICO";
  if (x * 100 <= teto * 120) return "EXCEDIDO_ATE_20";
  return "EXCEDIDO_ACIMA_20";
}

export function formatBrl(c: Cents): string {
  // Espaço comum (não o NBSP do Intl) para o texto copiável bater com a spec.
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(c / 100).replace(/\u00a0/g, " ");
}

export function formatBps(bps: Bps): string {
  return (bps / 100).toFixed(2).replace(".", ",") + "%";
}

const LEVEL_TEXT: Record<LimitLevel, string> = {
  OK: "OK", ATENCAO: "ATENÇÃO", CRITICO: "CRÍTICO", EXCEDIDO_ATE_20: "EXCEDIDO", EXCEDIDO_ACIMA_20: "EXCEDIDO +20%",
};
export const LEVEL_PT = LEVEL_TEXT;

export function computeLimitStatus(p: {
  acumulado: Cents; ano: number; dataAbertura: ISODate; now: ISODate;
  params: Pick<Params, "tetoMeiAnual" | "tetoMeiMensalProporcional">;
}): LimitStatus {
  const anoAb = ano(p.dataAbertura);
  const mesAb = mes(p.dataAbertura);
  const mesesAtivos = anoAb === p.ano ? 12 - mesAb + 1 : 12;
  const teto = anoAb === p.ano ? p.params.tetoMeiMensalProporcional * mesesAtivos : p.params.tetoMeiAnual;
  const anoNow = ano(p.now);
  const mesNow = mes(p.now);
  const mesesDecorridos =
    p.ano < anoNow ? mesesAtivos
    : p.ano === anoNow ? Math.max(1, mesNow - (anoAb === p.ano ? mesAb - 1 : 0))
    : 0;
  const saldo = teto - p.acumulado;
  const pctBps = Math.floor((p.acumulado * 10000) / teto);
  const projecaoAnual = mesesDecorridos > 0 ? Math.round((p.acumulado / mesesDecorridos) * mesesAtivos) : p.acumulado;
  const level = levelOf(p.acumulado, teto);
  const projecaoLevel = levelOf(projecaoAnual, teto);

  const pct = formatBps(pctBps);
  let mensagem: string;
  switch (level) {
    case "OK": mensagem = `Você usou ${pct} do teto MEI. Saldo de ${formatBrl(saldo)} até 31/12.`; break;
    case "ATENCAO": mensagem = `Atenção: ${pct} do teto MEI. Restam ${formatBrl(saldo)}. Planeje as próximas notas.`; break;
    case "CRITICO": mensagem = `Risco crítico: ${pct} do teto MEI. Restam ${formatBrl(saldo)}. Passar de ${formatBrl(teto)} leva ao desenquadramento.`; break;
    case "EXCEDIDO_ATE_20": mensagem = `Teto excedido em ${formatBrl(-saldo)}. Desenquadramento a partir de 1º/01/${p.ano + 1}, com DAS complementar sobre o excesso.`; break;
    case "EXCEDIDO_ACIMA_20": mensagem = `Teto excedido em mais de 20% (${formatBrl(-saldo)}). Desenquadramento retroativo a 1º/01/${p.ano}. Procure um contador imediatamente.`; break;
  }
  if (levelRank(projecaoLevel) > levelRank(level)) {
    mensagem += ` No ritmo atual você fecha o ano em ${formatBrl(projecaoAnual)} (${LEVEL_TEXT[projecaoLevel]}).`;
  }
  return { ano: p.ano, teto, acumulado: p.acumulado, saldo, pctBps, level, projecaoAnual, projecaoLevel, mensagem };
}

export function dasMensal(tipo: TipoAtividadeMei, params: Pick<Params, "salarioMinimo" | "dasIss" | "dasIcms">): Cents {
  const inss = Math.round(params.salarioMinimo * 0.05);
  if (tipo === "SERVICOS") return inss + params.dasIss;
  if (tipo === "COMERCIO_INDUSTRIA") return inss + params.dasIcms;
  return inss + params.dasIss + params.dasIcms;
}

export function aporteSugerido(p: {
  acumulado: Cents; now: ISODate; pctPoupanca: number; tipo: TipoAtividadeMei;
  params: Pick<Params, "salarioMinimo" | "dasIss" | "dasIcms">;
}): Cents {
  const fatMedio = Math.round(p.acumulado / mes(p.now));
  return dasMensal(p.tipo, p.params) + Math.round(fatMedio * p.pctPoupanca);
}

function irRate(dias: number): number {
  if (dias <= 180) return 0.225;
  if (dias <= 360) return 0.2;
  if (dias <= 720) return 0.175;
  return 0.15;
}

export function simulateSelic(p: { aporteMensal: Cents; meses: number; selicAnual: number }): SelicSimulation {
  const i = Math.pow(1 + p.selicAnual, 1 / 12) - 1;
  let bruto = 0;
  let liquido = 0;
  for (let k = 0; k < p.meses; k++) {
    const n = p.meses - k;
    const brutoK = p.aporteMensal * Math.pow(1 + i, n);
    const ir = irRate(n * 30);
    bruto += brutoK;
    liquido += p.aporteMensal + (brutoK - p.aporteMensal) * (1 - ir);
  }
  const totalInvestido = p.aporteMensal * p.meses;
  const saldoBruto = Math.round(bruto);
  const saldoLiquido = Math.round(liquido);
  const serie: { mes: number; saldoBruto: Cents }[] = [];
  for (let m = 1; m <= p.meses; m++) {
    let soma = 0;
    for (let k = 0; k < m; k++) soma += p.aporteMensal * Math.pow(1 + i, m - k);
    serie.push({ mes: m, saldoBruto: Math.round(soma) });
  }
  return {
    aporteMensal: p.aporteMensal, meses: p.meses, selicAnual: p.selicAnual, totalInvestido,
    saldoBruto, saldoLiquido, rendimentoLiquido: saldoLiquido - totalInvestido, serie,
  };
}
