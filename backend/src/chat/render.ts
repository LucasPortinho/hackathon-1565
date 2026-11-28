// Só o código formata valores, datas e citações.
import { formatBps, formatBrl } from "../engines/treasury.js";
import type { Fact, FactDraft, SourceRef } from "./types.js";

export const PLACEHOLDER = /\{\{\s*([fsk])\s*:\s*([A-Za-z0-9_.-]+)\s*\}\}/g;

export function renderFact(f: FactDraft, origem: Fact["origem"]): string {
  let out: string;
  if (f.tipo === "BRL") out = formatBrl(Number(f.valor));
  else if (f.tipo === "PCT") out = formatBps(Number(f.valor));
  else if (f.tipo === "DATA") { const [a, m, d] = String(f.valor).split("-"); out = d ? `${d}/${m}/${a}` : String(f.valor); }
  else if (f.tipo === "BOOL") out = f.valor ? "sim" : "não";
  else out = String(f.valor);
  // Um número do usuário nunca pode passar por dado conferido.
  return origem === "USUARIO" ? `${out} (valor que você informou)` : out;
}

export interface Evidence {
  facts: Map<string, Fact>;
  sources: Map<string, SourceRef>;
  canonicos: Map<string, { texto: string; fonteId: string; relevancia?: number }>;
}
export const emptyEvidence = (): Evidence => ({ facts: new Map(), sources: new Map(), canonicos: new Map() });

export function refExists(ev: Evidence, kind: string, id: string): boolean {
  return kind === "f" ? ev.facts.has(id) : kind === "s" ? ev.sources.has(id) : ev.canonicos.has(id);
}

export function renderText(texto: string, ev: Evidence): string {
  return texto.replace(PLACEHOLDER, (_m, kind: string, id: string) =>
    kind === "f" ? (ev.facts.get(id)?.render ?? "") : kind === "s" ? (ev.sources.get(id)?.titulo ?? "") : (ev.canonicos.get(id)?.texto ?? ""),
  );
}

/** Remove palavra dobrada pelo preenchimento ("dia dia 20") e frases repetidas. `seen` vale para a resposta toda. */
export function tidy(text: string, seen: Set<string>): string {
  return text
    .replace(/(?<![\p{L}])(\p{L}{2,}) \1(?![\p{L}])/giu, "$1")
    .split(/(?<=[.!?])\s+(?=[\p{Lu}])/u)
    .filter((s) => { const k = s.trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; })
    .join(" ");
}

/** Fontes realmente usadas, a partir dos ids citados como evidência ou placeholder. */
export function usedSources(ids: Iterable<string>, ev: Evidence): SourceRef[] {
  const out = new Map<string, SourceRef>();
  for (const id of ids) {
    const sourceId = ev.sources.has(id) ? id : (ev.facts.get(id)?.fonteId ?? ev.canonicos.get(id)?.fonteId);
    const s = sourceId ? ev.sources.get(sourceId) : undefined;
    if (s) out.set(s.id, s);
  }
  return [...out.values()];
}
