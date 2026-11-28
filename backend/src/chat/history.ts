// Histórico enxuto: só as últimas mensagens vão ao modelo, mais um resumo curto do que veio antes.
// O servidor guarda texto (a pessoa e o Emprio), não chamadas de ferramenta; para listas de mensagens da API, que têm
// pares tool_use/tool_result, `limitarMensagens` nunca corta no meio de um par.
import type { ChatRequest } from "./contract.js";

export const HISTORICO = {
  /** Mensagens recentes enviadas na íntegra (até o limite de caracteres). */
  mensagens: 6,
  /** Caracteres de cada mensagem recente. */
  charsPorMensagem: 400,
  /** Perguntas antigas lembradas no resumo, e o tamanho de cada uma. */
  resumoPerguntas: 3,
  charsPorPergunta: 70,
};

type Msg = NonNullable<ChatRequest["historico"]>[number];

/** Últimas mensagens (começando por uma pergunta da pessoa, para não abrir com uma resposta solta) e o que ficou de fora. */
export function limitarHistorico(historico: Msg[], n = HISTORICO.mensagens): { recentes: Msg[]; antigas: Msg[] } {
  let ini = Math.max(0, historico.length - n);
  // Corte no meio de um par pergunta/resposta: a resposta sem a pergunta vai para o resumo (que só lembra perguntas).
  if (ini > 0 && historico[ini]?.papel !== "usuario") ini += 1;
  return { recentes: historico.slice(ini), antigas: historico.slice(0, ini) };
}

/** Resumo compacto do que a pessoa já perguntou antes (só as perguntas dela: nada de resposta velha como fato). */
export function resumoAntigas(antigas: Msg[]): string | null {
  const perguntas = antigas.filter((m) => m.papel === "usuario").slice(-HISTORICO.resumoPerguntas)
    .map((m) => m.texto.replace(/\s+/g, " ").trim().slice(0, HISTORICO.charsPorPergunta)).filter(Boolean);
  return perguntas.length ? `Antes disso, a pessoa perguntou: ${perguntas.map((p) => `"${p}"`).join("; ")}.` : null;
}

/** Texto do histórico para o modelo, ou null se não há. */
export function textoDoHistorico(historico: Msg[] | undefined): string | null {
  if (!historico?.length) return null;
  const { recentes, antigas } = limitarHistorico(historico);
  const resumo = resumoAntigas(antigas);
  const linhas = recentes.map((h) => `${h.papel === "usuario" ? "Pessoa" : "Emprio"}: ${h.texto.slice(0, HISTORICO.charsPorMensagem)}`);
  if (!resumo && !linhas.length) return null;
  return "Para contexto, a conversa anterior (não vale como fonte; consulte as ferramentas de novo):\n" + [resumo, ...linhas].filter(Boolean).join("\n");
}

interface ApiMessage { role: "user" | "assistant"; content: unknown }
const temToolResult = (m: ApiMessage) => Array.isArray(m.content) && m.content.some((b) => (b as { type?: string })?.type === "tool_result");

/**
 * Mantém só as últimas `maxTurnos` rodadas de uma lista de mensagens da API. Uma rodada começa numa mensagem da pessoa
 * sem tool_result e vai até a próxima: o tool_use do assistente e o tool_result que o responde ficam sempre juntos.
 */
export function limitarMensagens<T extends ApiMessage>(messages: T[], maxTurnos: number): T[] {
  const inicios = messages.flatMap((m, i) => (m.role === "user" && !temToolResult(m) ? [i] : []));
  if (inicios.length <= maxTurnos) return messages;
  return messages.slice(inicios[inicios.length - maxTurnos]);
}
