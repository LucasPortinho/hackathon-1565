// Datas ISO (YYYY-MM-DD) em UTC, sem new Date() dentro de engines: recebem `now` por parâmetro.
import type { ISODate } from "../contracts/index.js";

const toUtc = (d: ISODate) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));

export function diffDias(a: ISODate, b: ISODate): number {
  return Math.round((toUtc(a) - toUtc(b)) / 86_400_000);
}

export function addDias(d: ISODate, dias: number): ISODate {
  const t = new Date(toUtc(d) + dias * 86_400_000);
  return t.toISOString().slice(0, 10);
}

export const MESES_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function dataExtensoPt(d: ISODate): string {
  return `${Number(d.slice(8, 10))} de ${MESES_PT[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}`;
}

export function dataCurtaBr(d: ISODate): string {
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
}
