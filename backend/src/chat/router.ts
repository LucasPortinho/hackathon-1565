// Roteamento determinístico: o que a pessoa pede e quais ferramentas a resposta exige.
import { normalizeText } from "../harness/guards.js";
import type { ChatRequest } from "./contract.js";

export interface Intent { nome: string; exige: string[] } // basta UMA das ferramentas de `exige`

const RULES: { nome: string; re: RegExp; exige: string[] }[] = [
  { nome: "TETO", re: /\bteto\b|\blimite\b|posso faturar|quanto (ja )?faturei|desenquadr/, exige: ["consultar_teto_mei", "simular_faturamento"] },
  { nome: "DAS", re: /\bdas\b(?= |\?|$|,)/, exige: ["calcular_das", "plano_das", "buscar_legislacao", "ver_pendencias", "preparar_acao"] },
  { nome: "SELIC", re: /\bselic\b/, exige: ["consultar_selic", "simular_reserva"] },
  { nome: "COBRANCA", re: /devendo|me deve|inadimpl|cobrar|cobranca (para|do|da)|clientes? (atrasad|em atraso)|quem (esta|ta) atrasad/, exige: ["listar_clientes", "preparar_cobranca"] },
  { nome: "LEGISLACAO", re: /\blei\b|nota carioca|inscricao estadual|alvara|licenca|nanoempreendedor|reforma|empregad|funcionario|perdao|remissao|declaracao anual|dasn|prazo/, exige: ["buscar_legislacao", "calcular_das", "consultar_teto_mei"] },
  { nome: "ABERTURA", re: /(abrir|criar|formalizar|tirar|registrar|fazer)\s+(um |o |meu |minha |uma )?(mei|cnpj)\b|formaliza(r|cao)|virar mei/, exige: ["buscar_legislacao", "verificar_atividade"] },
  { nome: "PENDENCIAS", re: /o que (eu )?(preciso|tenho que|devo) (fazer|pagar|resolver)|pendenc|alguma coisa (pra|para) (pagar|resolver)|o que (esta|ta) (vencendo|atrasado)|meus alertas|tenho algo (pra|para) pagar/, exige: ["ver_pendencias"] },
  { nome: "REGISTROS", re: /minhas notas|minhas despesas|notas (que|do|da|de) (registrei|mes|cliente)|o que (eu )?registrei|quanto (eu )?(gastei|recebi)|(documento|notificacao|nota|arquivo|recibo|comprovante|contrato) que (eu )?(mandei|enviei|guardei)/, exige: ["consultar_registros", "buscar_documentos", "listar_documentos", "ler_documento", "listar_clientes"] },
  { nome: "ACAO", re: /\b(marca|marcar|marque|desmarca)\b|\bja paguei\b|me pagou|pagou (a|o|minha|meu)|recebi o pagamento|\b(apaga|apagar|apague|exclui|excluir|exclua|remove|remover|cancela|cancelar)\b.{0,30}\b(nota|despesa|registro|lancamento)/, exige: ["preparar_acao", "consultar_registros"] },
  { nome: "CADASTRO", re: /\b(cadastr\w*|recadastr\w*)\b.{0,40}\bclientes?\b|\bclientes?\b.{0,30}\bcadastr\w*|\bnovo cliente\b|\b(adiciona|adicionar|adicione|inclui|incluir|inclua|edita|editar|edite|altera|alterar|altere|muda|mudar|mude|atualiza|atualizar|atualize|apaga|apagar|apague|exclui|excluir|exclua|remove|remover|remova)\b.{0,20}\b(o |um |a |do |da )?(cliente|telefone do cliente|cadastro)\b/, exige: ["preparar_cliente", "listar_clientes"] },
  { nome: "LANCAMENTO", re: /\b(lanca|lancar|lance|registra|registrar|registre|anota|anotar|anote|adiciona|adicionar|adicione)\b.{0,30}\b(nota|despesa|gasto|receita)\b|\b(corrige|corrigir|corrija|altera|alterar|altere|muda|mudar|mude)\b.{0,30}\b(nota|despesa)\b/, exige: ["preparar_registro", "consultar_registros"] },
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

// Cumprimento ou agradecimento curto, sem pedido: não há afirmação a fundamentar.
const SMALL_TALK = /^(oi+|ola|opa|e ai|eai|bom dia|boa tarde|boa noite|tudo (bem|bom|certo|joia)|obrigad[oa]|brigad[oa]|valeu|tchau|ate (mais|logo)|beleza|blz)\b/;
export function isSmallTalk(mensagem: string): boolean {
  const t = normalizeText(mensagem).trim();
  return t.length <= 60 && SMALL_TALK.test(t) && detectIntents(mensagem).length === 0;
}


/** Documento ou pedido de registro: vai direto ao pipeline com o Harness de documentos. */
export function isDocumentRequest(req: Pick<ChatRequest, "mensagem" | "anexo">): boolean {
  if (req.anexo) return true;
  const t = normalizeText(req.mensagem);
  // Pergunta ("posso emitir nota de 15 mil?", "devo…", "dá pra…") nunca vira pedido de registro.
  const pergunta = req.mensagem.trim().endsWith("?") || /^(posso|pode|devo|preciso|da pra|e possivel|como|quanto|qual|se eu)\b/.test(t.trim());
  if (pergunta) return false;
  const temValor = /r\$\s?\d|\d+\s?(mil\s+)?(reais|conto)|\d+\s?mil\b|\bnota de \d/.test(t) || /\d{2,}\s+(pro|pra|para)\b/.test(t);
  if (req.mensagem.length > 200 && /r\$|cnpj|notificacao|orcamento|recibo/.test(t)) return true;
  if (!temValor) return false;
  if (/\b(emite|emitir|emita|gera|gerar|faz|fazer)\b.*\bnota\b|\bnota\b.*\b(emite|emita)\b|^\s*nota de \d/.test(t)) return true;
  // relato de venda ou compra: "troquei…", "fiz…", "comprei…"
  return /\b(troquei|fiz|prestei|instalei|consertei|comprei|vendi|recebi)\b/.test(t);
}
