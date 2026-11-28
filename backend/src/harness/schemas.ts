// src/harness/schemas.ts — SchemaGuard. Os campos são os do contrato (doc 00 §5). Usado também para gerar o JSON Schema das tools.
import { z } from "zod";
import type { ToolName } from "../contracts/index.js";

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
});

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

export const TOOL_DESCRIPTIONS: Record<ToolName, string> = {
  classify_and_extract_document:
    "Classifique o documento e extraia os campos exatamente como aparecem. Valores em reais com 2 casas. Desconto é um item com valor negativo. Em notificação, os itens são os componentes da cobrança (imposto, multa, juros). descricao_fatos: resumo objetivo, sem citar leis. Se algum campo for ilegível, use null e baixe confianca_leitura.",
  audit_rio_fiscal_compliance:
    "Informe o CNAE que melhor descreve a atividade realmente executada e descreva a atividade. Em notificação, informe notificacao_tipo e narre os fatos em argumento_fatos, sem citar leis: a fundamentação é adicionada pelo sistema.",
  sync_crm_and_treasury:
    "Registre a receita ou a despesa já validada. Use exatamente o valor e o documento da extração aprovada.",
};
