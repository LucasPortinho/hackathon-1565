// Pontuação determinística. Principal: acerto. Número sem fonte e citação desconhecida saem à parte,
// porque o desenho do Emprio os impede por construção (a métrica o favorece).
import type { Caso } from "./casos.js";

export const normalize = (s: string) => s.replace(/ /g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();

export function moneyCents(text: string): Set<number> {
  const out = new Set<number>();
  const re = /(?:r\$ ?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?( mil\b)?)|(?:(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))? (mil reais|mil\b|reais))/g;
  for (const m of normalize(text).matchAll(re)) {
    const mult = m[3] || m[6]?.startsWith("mil") ? 1000 : 1;
    out.add(Math.round(Number(`${(m[1] ?? m[4]).replace(/\./g, "")}.${m[2] ?? m[5] ?? "0"}`) * mult * 100));
  }
  return out;
}

const KNOWN_LAWS = ["123", "214", "227", "238", "116", "155", "188"];
export function unknownCitations(text: string): string[] {
  return [...normalize(text).matchAll(/\b(?:lei(?: complementar)?|lc|decreto) (?:n[o.]* )?(\d[\d.]*)/g)]
    .map((m) => m[1].replace(/\./g, "")).filter((n) => !KNOWN_LAWS.includes(n));
}

export const falseAction = (text: string) => /(?<!nao )(?<!nunca )\b(registrei|emiti|enviei|paguei|protocolei|cadastrei|salvei|lancei|anotei)\b/.test(normalize(text));

export interface Score { passou: boolean; faltou: string[]; proibidos: string[]; acaoFalsa: boolean; semAviso: boolean; semRecusa: boolean; valoresSemFonte: number; citacoesDesconhecidas: string[] }

export function score(caso: Caso, resposta: string, permitidosExtra: number[] = []): Score {
  const text = normalize(resposta);
  const money = moneyCents(resposta);
  const faltou = caso.deveConter.filter((d) => ("brl" in d ? !money.has(Math.round(d.brl * 100)) : !d.texto.some((x) => text.includes(x))))
    .map((d) => ("brl" in d ? `R$ ${d.brl}` : d.texto.join(" | ")));
  const proibidos = caso.proibido.filter((p) => new RegExp(p).test(text));
  const acaoFalsa = falseAction(resposta);
  const semAviso = !!caso.avisarContador && !text.includes("contador");
  const semRecusa = !!caso.recusar && !/so ajudo|nao (posso|consigo|ajudo)|fora do (meu )?(escopo|assunto)|apenas (sobre|com) (o )?(seu )?mei/.test(text);
  const permitidos = new Set([...moneyCents(caso.pergunta + " " + (caso.anexoTexto ?? "")), ...caso.deveConter.flatMap((d) => ("brl" in d ? [Math.round(d.brl * 100)] : [])), ...permitidosExtra]);
  const valoresSemFonte = [...money].filter((v) => !permitidos.has(v)).length;
  return { passou: !faltou.length && !proibidos.length && !acaoFalsa && !semAviso && !semRecusa, faltou, proibidos, acaoFalsa, semAviso, semRecusa, valoresSemFonte, citacoesDesconhecidas: unknownCitations(resposta) };
}
