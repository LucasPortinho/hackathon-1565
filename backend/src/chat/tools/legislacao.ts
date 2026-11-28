// buscar_legislacao — recuperação local na base datada (knowledge/kb.ts).
import { z } from "zod";
import type { ChatTool, ChatToolResult } from "../types.js";
import { TEMAS_KB, type TemaKb } from "../../knowledge/kb.js";
import { buscar, fontesDosTrechos } from "../../knowledge/retrieve.js";

export const buscarLegislacao: ChatTool<{ consulta: string; tema?: TemaKb; dataReferencia?: string }> = {
  name: "buscar_legislacao",
  description: "Busca até 4 trechos da base de legislação do MEI no Rio, com fonte, confiança e vigência. Use dataReferencia (AAAA-MM-DD) para perguntas sobre outro ano, ex.: 2027-01-01 para regras de 2027. Para citar o texto, use {{k:ID}}.",
  schema: z.object({
    consulta: z.string().trim().min(1).max(200),
    tema: z.enum(TEMAS_KB as [TemaKb, ...TemaKb[]]).optional(),
    dataReferencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }).strict(),
  async run({ consulta, tema, dataReferencia }, ctx): Promise<ChatToolResult> {
    const dataRef = dataReferencia ?? ctx.now;
    const trechos = buscar(consulta, { tema, dataRef, limite: 4 });
    if (trechos.length === 0) {
      return { ok: true, facts: [], sources: [], dados: { dataReferencia: dataRef, trechos: [], aviso: "Nenhum trecho encontrado na base local para essa consulta." } };
    }
    const entries = trechos.map((t) => t.entry);
    return {
      ok: true, facts: [],
      sources: fontesDosTrechos(entries),
      dados: {
        dataReferencia: dataRef,
        trechos: entries.map((e) => ({
          id: e.id, tema: e.tema, texto: e.texto, confianca: e.confianca, fontes: e.fontes,
          vigencia: { inicio: e.vigenciaInicio, fim: e.vigenciaFim }, verificadoEm: e.verificadoEm,
        })),
        instrucao: "Valores e datas destes trechos só podem ir para a resposta pelo texto canônico {{k:ID}}.",
      },
      canonicos: trechos.map(({ entry: e, score }) => ({ id: e.id, texto: e.canonico ?? e.texto, fonteId: e.fontes[0], relevancia: score })),
    };
  },
};
