// src/harness/schemas.ts — SchemaGuard. Estrutura dos inputs (código). Descrições para o modelo vêm das regras (banco).
import { z } from "zod";
import type { ToolName } from "../contracts/index.js";

const parte = (quem: string) => z.object({
  nome: z.string().nullish().describe(`Nome ou razão social do ${quem}.`),
  documento: z.string().nullish().describe(`CPF/CNPJ do ${quem} como impresso. CPF mascarado (***.123.456-**) ou ilegível: null.`),
  municipio: z.string().nullish(),
  uf: z.string().nullish().describe("Sigla da UF, ex.: RJ."),
}).nullish();

const CASOS = ["NOTA_SERVICO_RECEITA", "NOTA_INSUMO_DESPESA", "NOTIFICACAO_DEFESA_FISCAL"] as const;

export const extractionSchema = z.object({
  caso: z.enum(CASOS).describe("Tipo do documento: receita de serviço, despesa de insumo ou notificação fiscal."),
  contraparte_nome: z.string().nullable().describe("Nome do cliente (receita) ou fornecedor (despesa). Em notificação, o órgão emissor."),
  contraparte_doc: z.string().nullable().describe("CPF/CNPJ como aparece no documento. Null se ilegível."),
  descricao_fatos: z.string().max(400).describe("Resumo objetivo dos fatos, sem citar leis, artigos ou normas."),
  bairro_rj: z.string().nullable().describe("Bairro do Rio de Janeiro onde o serviço foi prestado, se constar."),
  itens: z.array(z.object({
    descricao: z.string(),
    quantidade: z.number(),
    valor_unitario: z.number().describe("Valor unitário em reais."),
    valor_total_item: z.number().describe("Valor total do item em reais. Desconto é item com valor negativo."),
  })).describe("Itens exatamente como aparecem. Em notificação, são os componentes da cobrança (imposto, multa, juros)."),
  valor_total: z.number().nullable().describe("Valor total final em reais, exatamente como impresso."),
  data_documento: z.string().nullable().describe("Data do documento, YYYY-MM-DD."),
  numero_auto_ou_guia: z.string().nullable(),
  tributo_cobrado: z.enum(["ISS", "DAS", "SIMEI_DESENQUADRAMENTO", "OUTRO"]).nullable(),
  competencias: z.array(z.string()).nullable().describe("Competências no formato AAAA-MM, ex.: [\"2026-03\"]."),
  base_calculo: z.number().nullable().describe("Base de cálculo em reais."),
  aliquota: z.number().nullable().describe("Alíquota decimal: 0.05 = 5%."),
  data_ciencia: z.string().nullable().describe("Data de ciência da notificação, YYYY-MM-DD."),
  data_vencimento: z.string().nullable(),
  confianca_leitura: z.number().min(0).max(1).describe("Confiança na leitura, 0 a 1. Use baixo valor se algum campo for ilegível."),
  // ── NFS-e / nota fiscal: preencha o que estiver impresso; o que não der para ler fica null ──
  documento_tipo: z.enum(["NFSE", "NFE", "RECIBO_OU_CUPOM", "NOTIFICACAO", "MENSAGEM_DO_USUARIO", "OUTRO"]).nullish()
    .describe("O que é o documento. NFSE para DANFSe ou nota de serviço; MENSAGEM_DO_USUARIO para texto digitado."),
  emitente: parte("emitente (prestador do serviço)").describe("Quem EMITIU a nota (prestador). Não confunda com o tomador."),
  tomador: parte("tomador (cliente que contratou o serviço)").describe("Quem CONTRATOU o serviço (tomador). Não confunda com o emitente."),
  numero_nfse: z.string().nullish().describe("Número da NFS-e."),
  chave_acesso: z.string().nullish().describe("Chave de acesso, 50 dígitos seguidos, copiada sem espaços. null se não estiver impressa ou legível."),
  serie_dps: z.string().nullish().describe("Série/número da DPS, se houver."),
  competencia: z.string().nullish().describe("Competência da NFS-e, AAAA-MM."),
  data_emissao: z.string().nullish().describe("Data de emissão da nota, YYYY-MM-DD."),
  codigo_servico: z.string().nullish().describe("Código de tributação nacional / código do serviço (ex.: 17.11.01)."),
  codigo_servico_descricao: z.string().nullish().describe("Descrição do código de tributação / do serviço."),
  cnae_nota: z.string().nullish().describe("CNAE impresso na nota (ex.: 1091-1/02), se houver."),
  municipio_incidencia: z.string().nullish().describe("Município de incidência do ISSQN, SÓ se estiver impresso na nota. null se a nota não traz esse campo (não deduza)."),
  iss_retido: z.boolean().nullish().describe("true só se a nota diz que o ISS foi retido. false se diz \"Não Retido\" ou não menciona retenção."),
  iss_valor: z.number().nullish().describe("Valor do ISSQN em reais, se destacado."),
  valor_servico: z.number().nullish().describe("Valor do serviço BRUTO, antes de descontos e retenções, em reais."),
  descontos: z.number().nullish().describe("Soma de descontos e deduções em reais, sempre POSITIVO (0 se não houver)."),
  valor_retencoes: z.number().nullish().describe("Total de retenções na fonte em reais (positivo)."),
  valor_liquido: z.number().nullish().describe("Valor líquido da nota, exatamente como impresso (em reais)."),
  discriminacao: z.string().nullish().describe("SÓ o texto da descrição do serviço (discriminação). Nunca os rótulos vizinhos (Tomador, Valor, ISS…)."),
  documento_rotacionado: z.boolean().nullish().describe("true se o documento está deitado/de cabeça para baixo na imagem (texto girado), false se está na vertical."),
});

/**
 * Campos de nota que o modelo DEVE enviar (nullable: null só se ilegível ou inexistente). No zod continuam tolerantes,
 * para o texto livre e para os roteiros antigos; no JSON schema enviado ao modelo viram `required`.
 */
export const NFSE_CAMPOS_OBRIGATORIOS = [
  "documento_tipo", "emitente", "tomador", "numero_nfse", "chave_acesso", "serie_dps", "competencia", "data_emissao",
  "codigo_servico", "codigo_servico_descricao", "cnae_nota", "municipio_incidencia", "iss_retido", "iss_valor",
  "valor_servico", "descontos", "valor_retencoes", "valor_liquido", "discriminacao", "documento_rotacionado",
] as const;
const PARTE_CAMPOS = ["nome", "documento", "municipio", "uf"] as const;

/** JSON schema da ferramenta de extração com os campos de nota obrigatórios (e anuláveis). */
export function exigirCamposDeNota(json: Record<string, unknown>): Record<string, unknown> {
  const req = new Set<string>((json.required as string[] | undefined) ?? []);
  for (const k of NFSE_CAMPOS_OBRIGATORIOS) req.add(k);
  json.required = [...req];
  const props = (json.properties ?? {}) as Record<string, { anyOf?: Record<string, unknown>[]; properties?: unknown }>;
  for (const parte of ["emitente", "tomador"]) {
    const obj = props[parte]?.anyOf?.find((m) => m.type === "object") ?? (props[parte]?.properties ? props[parte] as Record<string, unknown> : undefined);
    if (obj) obj.required = [...PARTE_CAMPOS];
  }
  return json;
}

const TIPOS_NOTIFICACAO = ["ISS_AVULSO_MEI", "DAS_EM_ATRASO", "AVISO_DESENQUADRAMENTO", "OUTRO"] as const;

export const auditSchema = z.object({
  cnae_sugerido: z.string().nullable().describe("CNAE que melhor descreve a atividade realmente executada, ex.: 4321-5/00."),
  descricao_atividade: z.string().describe("Descrição da atividade realmente executada."),
  notificacao_tipo: z.enum(TIPOS_NOTIFICACAO).nullable().describe("Só para notificação fiscal."),
  argumento_fatos: z.string().max(600).nullable().describe("Narrativa dos fatos para a defesa, sem citar normas. A fundamentação é do sistema."),
});

export const syncSchema = z.object({
  acao: z.enum(["REGISTRAR_RECEITA", "REGISTRAR_DESPESA"]),
  valor_total: z.number().describe("Valor em reais, igual ao da extração validada."),
  contraparte_nome: z.string(),
  contraparte_doc: z.string().nullable(),
  vencimento_dias: z.number().int().optional().describe("Dias até o vencimento da cobrança. Padrão 7."),
});

export const TOOL_SCHEMAS: Record<ToolName, z.ZodType> = {
  classify_and_extract_document: extractionSchema,
  audit_rio_fiscal_compliance: auditSchema,
  sync_crm_and_treasury: syncSchema,
};
