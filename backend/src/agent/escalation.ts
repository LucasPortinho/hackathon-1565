// Leitura em duas passadas: o Haiku lê; o código confere; se algo falha, uma 2ª leitura com o modelo de visão maior.
import type { AgentInput, ExtractionInput, HarnessDecision } from "../contracts/index.js";
import { rotateImageBase64, type Rotacao } from "./imagem.js";

/** Abaixo disso a 1ª leitura não é aceita sem uma 2ª opinião. */
export const CONFIANCA_ESCALONAMENTO = 0.75;

/** Lembrete da 2ª passada: com tool_choice automático, o modelo maior precisa ser lembrado de chamar a ferramenta. */
export const NUDGE_ESCALONAMENTO =
  "Chame classify_and_extract_document agora. Preencha todos os campos da nota; use null só se estiver ilegível. Releia a imagem com atenção, inclusive se ela estiver girada.";

/** Por que a leitura não passou nas conferências do código. Vazio = pode seguir. */
export function motivosDeEscalonamento(input: unknown, decision: Pick<HarnessDecision, "status" | "guardResults" | "nextState">): string[] {
  if (decision.status === "HARD_STOP") return [];
  const motivos: string[] = [];
  if (decision.status === "BLOCKED") {
    const codes = decision.guardResults.flatMap((g) => (g.ok ? [] : [g.code]));
    return [`guards: ${codes.join(", ") || "bloqueio"}`];
  }
  const e = decision.nextState.extraction;
  const n = e?.nota;
  if (!e || !n) return motivos; // não é nota: nada a conferir aqui
  if (e.confiancaLeitura < CONFIANCA_ESCALONAMENTO) motivos.push(`confiança ${Math.round(e.confiancaLeitura * 100)}%`);
  const falta: string[] = [];
  if (!n.emitente.nome) falta.push("emitente.nome");
  if (!n.emitente.doc) falta.push("emitente.doc");
  if (!n.tomador.nome) falta.push("tomador.nome");
  if (!n.numero) falta.push("numero");
  if (!n.dataEmissao) falta.push("data_emissao");
  if (n.valorServico === null) falta.push("valor_servico");
  if (n.valorLiquido === null) falta.push("valor_liquido");
  if (falta.length) motivos.push(`faltam: ${falta.join(", ")}`);
  // líquido = serviço − descontos − ISS retido (quando o ISS retido veio com valor)
  if (n.valorServico !== null && n.valorLiquido !== null) {
    const ret = n.valorRetencoes ?? (n.issRetido ? n.issValor ?? 0 : 0);
    if (Math.abs(n.valorServico - (n.valorDeducoes ?? 0) - ret - n.valorLiquido) > 5 && !(n.issRetido && n.valorRetencoes === null && n.issValor === null)) motivos.push("líquido não fecha");
  }
  if (n.avisosLeitura.some((a) => /descartada/.test(a))) motivos.push("chave de acesso não confere");
  void input;
  return motivos;
}

/** Quanto a leitura deixou a desejar (menor = melhor): campos de nota nulos, e peso maior para cada falha das conferências. */
export function pendenciasDaLeitura(motivos: string[], decision: Pick<HarnessDecision, "nextState">): number {
  const n = decision.nextState.extraction?.nota;
  const nulos = n ? [n.emitente.nome, n.emitente.doc, n.tomador.nome, n.tomador.doc, n.numero, n.dataEmissao, n.competencia, n.codigoTributacao,
    n.municipioIncidencia, n.issRetido, n.valorServico, n.valorLiquido, n.aliquota, n.chaveAcesso].filter((v) => v === null).length : 0;
  return motivos.length * 10 + nulos;
}

export type Passe = { rotacao: 0 | 90 | 270 };

/**
 * Próxima passada, ou null. Só imagem e PDF (texto digitado não tem o que reler).
 * Passada 1: modelo de visão, girando 90° se o modelo disse que o documento está rotacionado.
 * Passada 2: se o documento foi dado como rotacionado e a passada 1 (girada 90°) ainda falhou, tenta o outro lado (270°):
 * o modelo não diz para que lado está girado, então o código testa os dois.
 */
export function proximoPasse(a: { kind: AgentInput["kind"]; passe: number; rotacionado: boolean; rotacaoAtual: 0 | 90 | 270; motivos: string[] }): Passe | null {
  if (a.kind === "text" || a.motivos.length === 0) return null;
  if (a.passe === 0) return { rotacao: a.rotacionado && a.kind === "image" ? 90 : 0 };
  if (a.passe === 1 && a.rotacionado && a.rotacaoAtual === 90) return { rotacao: 270 };
  return null;
}

/** A imagem original girada (ou ela mesma se rotacao 0). null = não deu para girar (JPEG sem sharp). */
export async function comRotacao(input: AgentInput, rotacao: 0 | 90 | 270): Promise<AgentInput | null> {
  if (rotacao === 0 || input.kind !== "image") return input;
  const base64 = await rotateImageBase64(input.base64, input.mediaType, rotacao);
  return base64 ? { ...input, base64 } : null;
}

export const flagRotacionado = (input: unknown) => (input as Partial<ExtractionInput> | null)?.documento_rotacionado === true;
