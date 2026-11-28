// Roteamento determinístico: o que a pessoa pede e quais ferramentas a resposta exige.
import { SCENARIOS, SCENARIO_IDS } from "../demo/scenarios.js";
import { isScenarioInput } from "../demo/match.js";
import { normalizeText } from "../harness/guards.js";
import type { ScenarioId } from "../contracts/index.js";
import type { ChatRequest } from "./contract.js";

export interface Intent { nome: string; exige: string[] } // basta UMA das ferramentas de `exige`

const RULES: { nome: string; re: RegExp; exige: string[] }[] = [
  { nome: "TETO", re: /\bteto\b|\blimite\b|posso faturar|quanto (ja )?faturei|desenquadr/, exige: ["consultar_teto_mei", "simular_faturamento"] },
  { nome: "DAS", re: /\bdas\b(?= |\?|$|,)/, exige: ["calcular_das", "plano_das", "buscar_legislacao"] },
  { nome: "SELIC", re: /\bselic\b/, exige: ["consultar_selic", "simular_reserva"] },
  { nome: "COBRANCA", re: /devendo|me deve|inadimpl|cobrar|cobranca (para|do|da)|clientes? (atrasad|em atraso)|quem (esta|ta) atrasad/, exige: ["listar_clientes", "preparar_cobranca"] },
  { nome: "LEGISLACAO", re: /\blei\b|nota carioca|inscricao estadual|alvara|licenca|nanoempreendedor|reforma|empregad|funcionario|perdao|remissao|declaracao anual|dasn|prazo/, exige: ["buscar_legislacao", "calcular_das", "consultar_teto_mei"] },
  { nome: "VEDACAO", re: /posso (ser mei|abrir mei)|pode ser mei|atividade (permitida|vedada)|sou \w+.*mei/, exige: ["verificar_atividade", "consultar_cnae", "buscar_legislacao"] },
];

export function detectIntents(mensagem: string): Intent[] {
  const t = normalizeText(mensagem);
  const found = RULES.filter((r) => r.re.test(t)).map(({ nome, exige }) => ({ nome, exige }));
  const digits = mensagem.replace(/[.\/-]/g, "");
  if (/\bcnpj\b/.test(t) && /(?<!\d)\d{14}(?!\d)/.test(digits)) found.push({ nome: "CNPJ", exige: ["consultar_cnpj"] });
  if (/\bcnae\b/.test(t) && /(?<!\d)\d{7}(?!\d)/.test(digits)) found.push({ nome: "CNAE", exige: ["consultar_cnae"] });
  return found;
}

export function matchScenario(mensagem: string): ScenarioId | undefined {
  return SCENARIO_IDS.find((id) => isScenarioInput({ kind: "text", text: mensagem }, SCENARIOS[id].text));
}

/** Documento ou pedido de registro: vai direto ao pipeline com o Harness de documentos. */
export function isDocumentRequest(req: Pick<ChatRequest, "mensagem" | "anexo">): boolean {
  if (req.anexo) return true;
  if (matchScenario(req.mensagem)) return true;
  const t = normalizeText(req.mensagem);
  const temValor = /r\$\s?\d|\d+\s?(reais|conto)|\bnota de \d/.test(t) || /\d{2,}\s+(pro|pra|para)\b/.test(t);
  if (req.mensagem.length > 200 && /r\$|cnpj|notificacao|orcamento|recibo/.test(t)) return true;
  if (!temValor) return false;
  if (/\b(emite|emitir|emita|gera|gerar|faz|fazer)\b.*\bnota\b|\bnota\b.*\b(emite|emita)\b/.test(t)) return true;
  // relato de venda ou compra: "troquei…", "fiz…", "comprei…", sem ser pergunta
  return !req.mensagem.trim().endsWith("?") && /\b(troquei|fiz|prestei|instalei|consertei|comprei|vendi|recebi)\b/.test(t);
}
