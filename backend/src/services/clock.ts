import type { SettingsService } from "./settings.service.js";

/** Data de hoje em America/Sao_Paulo (YYYY-MM-DD). */
export function todaySP(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** São Paulo não tem horário de verão desde 2019: o fuso é fixo em UTC-3. */
const SP_OFFSET_H = 3;
const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Data (YYYY-MM-DD) de um instante em America/Sao_Paulo. */
export function dateSP(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Meia-noite de São Paulo de um dia (YYYY-MM-DD), como instante. */
export function startOfDaySP(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, SP_OFFSET_H, 0, 0, 0));
}

export interface PeriodoSP {
  /** Primeiro dia do período (YYYY-MM-DD, São Paulo). */
  dia: string;
  inicio: Date;
  /** Início do período seguinte (exclusivo): quando o limite renova. */
  fim: Date;
  /** Dia em que renova (YYYY-MM-DD, São Paulo). */
  renovaDia: string;
}

/** Semana de segunda 00:00 a domingo 23:59 (São Paulo) que contém o instante. */
export function weekSP(now: Date): PeriodoSP {
  const [y, m, d] = dateSP(now).split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  const dow = (base.getUTCDay() + 6) % 7; // segunda = 0
  const seg = new Date(base.getTime() - dow * 86_400_000);
  const prox = new Date(seg.getTime() + 7 * 86_400_000);
  const dia = isoDay(seg.getUTCFullYear(), seg.getUTCMonth() + 1, seg.getUTCDate());
  const renovaDia = isoDay(prox.getUTCFullYear(), prox.getUTCMonth() + 1, prox.getUTCDate());
  return { dia, inicio: startOfDaySP(dia), fim: startOfDaySP(renovaDia), renovaDia };
}

/** Mês-calendário (São Paulo) que contém o instante. */
export function monthSP(now: Date): PeriodoSP & { mes: string } {
  const [y, m] = dateSP(now).split("-").map(Number);
  const dia = isoDay(y, m, 1);
  const renovaDia = m === 12 ? isoDay(y + 1, 1, 1) : isoDay(y, m + 1, 1);
  return { mes: dia.slice(0, 7), dia, inicio: startOfDaySP(dia), fim: startOfDaySP(renovaDia), renovaDia };
}

/** Data de referência: a explícita, senão `setting.demoNow`, senão hoje. */
export async function resolveNow(explicit: string | undefined, settings: SettingsService): Promise<string> {
  if (explicit) return explicit;
  const s = await settings.get();
  return s.demoNow ?? todaySP();
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const diaPt = (iso: string) => { const d = Number(iso.slice(8, 10)); return d === 1 ? "1º" : String(d); };
/** "segunda-feira, dia 1º" */
export const renovaSemanaPt = (renovaDia: string) => `segunda-feira, dia ${diaPt(renovaDia)}`;
/** "dia 1º de dezembro" */
export const renovaMesPt = (renovaDia: string) => `dia ${diaPt(renovaDia)} de ${MESES[Number(renovaDia.slice(5, 7)) - 1]}`;
