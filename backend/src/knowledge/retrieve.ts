// src/knowledge/retrieve.ts — Recuperação local e determinística: sobreposição de termos + bônus de tema + filtro de vigência.
import type { ISODate } from "../contracts/index.js";
import type { Confianca, SourceRef } from "../chat/types.js";
import { KB, KB_SOURCES, type KbEntry, type TemaKb } from "./kb.js";

const STOP = new Set([
  "a", "o", "e", "de", "da", "do", "dos", "em", "no", "na", "nos", "nas", "um", "uma", "para", "pra", "por",
  "com", "que", "qual", "quais", "como", "meu", "minha", "eu", "se", "ou", "ao", "aos", "os", "as", "mei", "sou",
  "tenho", "posso", "preciso", "ser", "esta", "isso", "mais", "menos", "quanto", "quando",
]);

export const normalizar = (s: string): string =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function termos(s: string): string[] {
  return normalizar(s).split(/[^a-z0-9]+/).filter((t) => t.length > 0 && !STOP.has(t));
}

/** Vigente em dataRef: inicio <= dataRef < fim. */
export const vigente = (e: Pick<KbEntry, "vigenciaInicio" | "vigenciaFim">, dataRef: ISODate): boolean =>
  e.vigenciaInicio <= dataRef && (e.vigenciaFim === null || dataRef < e.vigenciaFim);

export interface Trecho { entry: KbEntry; score: number }

export function buscar(consulta: string, opts: { tema?: TemaKb; dataRef: ISODate; limite?: number }): Trecho[] {
  const limite = opts.limite ?? 4;
  const q = new Set(termos(consulta));
  const scored: Trecho[] = [];
  for (const entry of KB) {
    if (!vigente(entry, opts.dataRef)) continue;
    const palavras = new Set(entry.palavras.map(normalizar));
    const corpo = new Set(termos(entry.texto + " " + (entry.canonico ?? "")));
    let score = 0;
    for (const t of q) {
      if (palavras.has(t)) score += 2;
      else if (corpo.has(t)) score += 1;
      else if (t.length >= 5 && [...palavras].some((p) => p.startsWith(t.slice(0, 5)))) score += 1; // plural/flexão
    }
    if (opts.tema && entry.tema === opts.tema) score += 3;
    if (score > 0) scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id));
  return scored.slice(0, limite);
}

const RANK: Record<Confianca, number> = { CONFERIDO: 0, SECUNDARIA: 1, CONTROVERSO: 2 };

/**
 * Fontes dos trechos. Quando um trecho tem confiança mais fraca que a fonte que cita, a fonte vai rebaixada
 * (e sem data de verificação), para o aviso de incerteza (G7) aparecer.
 */
export function fontesDosTrechos(entries: KbEntry[]): SourceRef[] {
  const out = new Map<string, SourceRef>();
  for (const e of entries) {
    for (const id of e.fontes) {
      const base = out.get(id) ?? KB_SOURCES[id];
      if (!base) continue;
      const weaker = RANK[e.confianca] > RANK[base.confianca];
      out.set(id, weaker ? { ...base, confianca: e.confianca, verificadoEm: e.verificadoEm === null ? null : base.verificadoEm } : { ...base });
    }
  }
  return [...out.values()];
}
