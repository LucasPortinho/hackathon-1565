// Utilitários das ferramentas do chat: fontes fixas, saneamento de texto externo, Selic com reservas.
import type { ISODate } from "../../contracts/index.js";
import type { ChatToolContext, ChatToolResult, FactDraft, SourceRef } from "../types.js";
import { KB_SOURCES } from "../../knowledge/kb.js";
import { mensagemRecurso, type RecursoPlano } from "../../services/plan.service.js";

export const TTL = { CNPJ: 24 * 3600_000, CNAE: 7 * 24 * 3600_000, SELIC: 6 * 3600_000 } as const;
export const TIMEOUT_MS = 3000;

export const motor = (id: string, titulo: string, now: ISODate): SourceRef =>
  ({ id, titulo, url: "https://emprio.local/motor/" + id.toLowerCase(), verificadoEm: null, vigencia: { inicio: now, fim: null }, confianca: "CONFERIDO", tipo: "MOTOR" });

export const api = (id: string, titulo: string, url: string, now: ISODate, confianca: SourceRef["confianca"] = "CONFERIDO"): SourceRef =>
  ({ id, titulo, url, verificadoEm: now, vigencia: { inicio: now, fim: null }, confianca, tipo: "API" });

export const SRC = {
  tesouraria: (now: ISODate) => motor("MOTOR_TESOURARIA", "Cálculo do Emprio (motor de tesouraria)", now),
  ledger: (now: ISODate) => motor("LEDGER", "Notas registradas no Emprio", now),
  crm: (now: ISODate) => motor("MOTOR_CRM", "Carteira de clientes do Emprio", now),
  legal: (now: ISODate) => motor("MOTOR_PLANO_DAS", "Estimativa do Emprio para DAS em atraso", now),
  tabelaMei: (now: ISODate) => motor("TABELA_MEI_LOCAL", "Tabela local de ocupações MEI do Emprio (parcial)", now),
  lei: (id: string): SourceRef => {
    const s = KB_SOURCES[id];
    if (!s) throw new Error(`fonte desconhecida: ${id}`);
    return { ...s };
  },
};

/** Texto externo: sem caracteres de controle nem de direção, truncado. */
export function sanitizeExterno(v: unknown, max = 200): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, " ").replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, max) : s;
}

export const fail = (erroParaModelo: string, dados: Record<string, unknown> = {}): ChatToolResult =>
  ({ ok: false, facts: [], sources: [], dados, erroParaModelo });

export const anoDe = (d: ISODate) => Number(d.slice(0, 4));

export function dedupeSources(list: SourceRef[]): SourceRef[] {
  const m = new Map<string, SourceRef>();
  for (const s of list) if (!m.has(s.id)) m.set(s.id, s);
  return [...m.values()];
}

const ddmmyyyy = (d: ISODate) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const isoFromBr = (d: string) => `${d.slice(6, 10)}-${d.slice(3, 5)}-${d.slice(0, 2)}`;
function minusDays(d: ISODate, n: number): ISODate {
  const t = Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) - n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export interface SelicObtida { bps: number; data: ISODate | null; source: SourceRef; reserva: boolean; fact: FactDraft; factData?: FactDraft }

/** Meta Selic: BCB SGS 432 (janela até `now`), reserva BrasilAPI, depois o parâmetro do app (SECUNDARIA). */
export async function obterSelic(ctx: ChatToolContext): Promise<SelicObtida> {
  const ini = ddmmyyyy(minusDays(ctx.now, 45));
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados?formato=json&dataInicial=${ini}&dataFinal=${ddmmyyyy(ctx.now)}`;
  const r = await ctx.http.getJson(url, { timeoutMs: TIMEOUT_MS, ttlMs: TTL.SELIC });
  if (r.ok && Array.isArray(r.data)) {
    const rows = (r.data as { data?: unknown; valor?: unknown }[])
      .filter((x) => typeof x?.data === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(x.data as string))
      .map((x) => ({ iso: isoFromBr(x.data as string), valor: Number(String(x.valor).replace(",", ".")) }))
      .filter((x) => x.iso <= ctx.now && Number.isFinite(x.valor) && x.valor > 0 && x.valor < 100)
      .sort((a, b) => a.iso.localeCompare(b.iso));
    const last = rows[rows.length - 1];
    if (last) {
      const source = api("BCB_SGS432", "Banco Central, série 432 (meta da Selic)", url, ctx.now);
      return {
        bps: Math.round(last.valor * 100), data: last.iso, source, reserva: false,
        fact: { tipo: "PCT", valor: Math.round(last.valor * 100), rotulo: "Meta da taxa Selic ao ano (Copom)", fonteId: source.id },
        factData: { tipo: "DATA", valor: last.iso, rotulo: "Data da taxa Selic consultada", fonteId: source.id },
      };
    }
  }
  const url2 = "https://brasilapi.com.br/api/taxas/v1/selic";
  const r2 = await ctx.http.getJson(url2, { timeoutMs: TIMEOUT_MS, ttlMs: TTL.SELIC });
  const d2 = Array.isArray(r2.data) ? r2.data[0] : r2.data;
  const v2 = Number((d2 as { valor?: unknown } | undefined)?.valor);
  if (r2.ok && Number.isFinite(v2) && v2 > 0 && v2 < 100) {
    const source = api("BRASILAPI_SELIC", "BrasilAPI, taxa Selic", url2, ctx.now);
    return { bps: Math.round(v2 * 100), data: null, source, reserva: false,
      fact: { tipo: "PCT", valor: Math.round(v2 * 100), rotulo: "Taxa Selic ao ano (BrasilAPI)", fonteId: source.id } };
  }
  const bps = Math.round(ctx.rules.params.selicAnualPadrao * 10000);
  const source: SourceRef = { ...motor("PARAM_SELIC", "Parâmetro de reserva do Emprio para a Selic (não é a taxa do dia)", ctx.now), confianca: "SECUNDARIA" };
  return { bps, data: null, source, reserva: true,
    fact: { tipo: "PCT", valor: bps, rotulo: "Selic de reserva usada pelo app (as fontes ao vivo não responderam)", fonteId: source.id } };
}

/**
 * Recurso fora do plano da conta: em vez de dados, um trecho pronto ({{k:PLANO_PRO}}) que explica e convida ao Pro.
 * null quando o plano inclui o recurso (ou quando não há plano no contexto).
 */
export function bloqueioPlano(ctx: ChatToolContext, recurso: RecursoPlano): ChatToolResult | null {
  if (!ctx.plano || ctx.plano[recurso]) return null;
  const source = motor("PLANO", "Planos do Emprio", ctx.now);
  return {
    ok: true, facts: [], sources: [source],
    canonicos: [{ id: "PLANO_PRO", texto: mensagemRecurso(recurso), fonteId: "PLANO", relevancia: 10 }],
    dados: { bloqueadoPeloPlano: true, aviso: "Não prepare nada. Responda só com {{k:PLANO_PRO}}, com gentileza." },
  };
}
