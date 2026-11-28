// buscar_legislacao — recuperação local na base datada (knowledge/kb.ts).
// O modelo recebe poucos trechos CURTOS (os mais relevantes); o texto inteiro vai à pessoa pelo código, com {{k:ID}}.
import { z } from "zod";
import type { ChatTool, ChatToolResult } from "../types.js";
import { TEMAS_KB, type TemaKb } from "../../knowledge/kb.js";
import { buscar, fontesDosTrechos } from "../../knowledge/retrieve.js";

/** Trechos devolvidos ao modelo, no máximo. */
export const MAX_TRECHOS = 3;
/** Caracteres de cada trecho que o modelo lê. O texto completo continua em {{k:ID}}. */
export const MAX_CHARS_TRECHO = 220;
/** Só entra trecho com pelo menos esta fração da pontuação do melhor (e pontuação mínima absoluta). */
const FRACAO_DO_MELHOR = 0.5;
const SCORE_MINIMO = 2;

/** Corta no fim da frase (ou da palavra) mais próximo do limite, sem passar dele. */
export function recortar(texto: string, max = MAX_CHARS_TRECHO): string {
  const t = texto.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  const frase = Math.max(corte.lastIndexOf(". "), corte.lastIndexOf("; "));
  if (frase >= max * 0.5) return corte.slice(0, frase + 1);
  return corte.slice(0, corte.lastIndexOf(" ")).replace(/[,;:\s]+$/, "") + "…";
}

export const buscarLegislacao: ChatTool<{ consulta: string; tema?: TemaKb; dataReferencia?: string }> = {
  name: "buscar_legislacao",
  description: "Até 3 trechos curtos da base de legislação do MEI no Rio, com fonte e vigência. dataReferencia (AAAA-MM-DD) para outro ano. Cite com {{k:ID}}.",
  schema: z.object({
    consulta: z.string().trim().min(1).max(200),
    tema: z.enum(TEMAS_KB as [TemaKb, ...TemaKb[]]).optional(),
    dataReferencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }).strict(),
  async run({ consulta, tema, dataReferencia }, ctx): Promise<ChatToolResult> {
    const dataRef = dataReferencia ?? ctx.now;
    const achados = buscar(consulta, { tema, dataRef, limite: MAX_TRECHOS + 3 });
    const corte = Math.max(SCORE_MINIMO, Math.ceil((achados[0]?.score ?? 0) * FRACAO_DO_MELHOR));
    const trechos = achados.filter((t) => t.score >= corte).slice(0, MAX_TRECHOS);
    if (trechos.length === 0) {
      return { ok: true, facts: [], sources: [], dados: { dataReferencia: dataRef, aviso: "Nenhum trecho encontrado na base local para essa consulta." } };
    }
    return {
      ok: true, facts: [],
      sources: fontesDosTrechos(trechos.map((t) => t.entry)),
      // Os trechos (id, texto curto e fonte) vão em `trechos`; aqui só o que não se repete.
      dados: { dataReferencia: dataRef, instrucao: "Valores e datas só vão para a resposta pelo trecho {{k:ID}}." },
      canonicos: trechos.map(({ entry: e, score }) => {
        const texto = e.canonico ?? e.texto;
        return { id: e.id, texto, resumo: recortar(texto), fonteId: e.fontes[0], relevancia: score };
      }),
    };
  },
};
