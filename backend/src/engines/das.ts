// Situação do DAS por competência (SPEC Parte II, §7.5 CA-INT-3). Puro: recebe `now` e os pagamentos marcados.
// Vencimento: dia 20 do mês seguinte à competência (o mesmo do trecho DAS da base). Se cair em dia sem expediente,
// a data certa está na guia do PGMEI: o app avisa isso em vez de calcular feriados.
import type { Cents, ISODate } from "../contracts/index.js";

export type DasSituacao = "PAGO" | "VENCIDO" | "A_VENCER" | "EM_ABERTO" | "FUTURO" | "NAO_SE_APLICA" | "SEM_REGISTRO";

export interface DasCompetencia {
  competencia: string;          // "2026-10"
  vencimento: ISODate;          // "2026-11-20"
  situacao: DasSituacao;
  pagoEm: ISODate | null;
  diasParaVencer: number | null; // negativo = dias de atraso
  valor: Cents;
}

const pad = (n: number) => String(n).padStart(2, "0");
const toUtc = (d: ISODate) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));

export function vencimentoDas(competencia: string): ISODate {
  const [y, m] = competencia.split("-").map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${pad(nm)}-20`;
}

export const competenciaValida = (c: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(c);

/** As 12 competências do ano. A_VENCER = vence em até 5 dias; EM_ABERTO = competência já encerrada, ainda no prazo. */
export function situacaoDas(p: { ano: number; now: ISODate; dataAbertura: ISODate; pagos: { competencia: string; pagoEm: ISODate }[]; valor: Cents }): DasCompetencia[] {
  const pagos = new Map(p.pagos.map((x) => [x.competencia, x.pagoEm]));
  const abertura = p.dataAbertura.slice(0, 7);
  const atual = p.now.slice(0, 7);
  return Array.from({ length: 12 }, (_, i) => {
    const competencia = `${p.ano}-${pad(i + 1)}`;
    const vencimento = vencimentoDas(competencia);
    const dias = Math.round((toUtc(vencimento) - toUtc(p.now)) / 86_400_000);
    const pagoEm = pagos.get(competencia) ?? null;
    const situacao: DasSituacao =
      competencia < abertura ? "NAO_SE_APLICA"
      : pagoEm ? "PAGO"
      : competencia > atual ? "FUTURO"
      : dias < 0 ? "VENCIDO"
      : dias <= 5 ? "A_VENCER"
      : "EM_ABERTO";
    return { competencia, vencimento, situacao, pagoEm, diasParaVencer: situacao === "NAO_SE_APLICA" || situacao === "PAGO" || situacao === "FUTURO" ? null : dias, valor: p.valor };
  });
}
