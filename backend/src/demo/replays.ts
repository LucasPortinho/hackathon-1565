// src/demo/replays.ts — roteiros de resposta do modelo (replay offline). Mesmo caminho do live: só muda a origem.
import type { AnthropicMessageLike } from "../agent/model.js";
import type { ScenarioId } from "../contracts/index.js";

let n = 0;
const toolUse = (name: string, input: unknown): AnthropicMessageLike => ({
  content: [{ type: "tool_use", id: `tu_${++n}`, name, input }],
  stop_reason: "tool_use",
  usage: { input_tokens: 0, output_tokens: 0 },
});

const EXTRACT_C1 = {
  caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "Bar e Restaurante Sabor de Botafogo Ltda", contraparte_doc: "37.291.584/0001-01",
  descricao_fatos: "Instalação e manutenção elétrica em estabelecimento comercial: troca do quadro de distribuição, substituição de tomadas e fornecimento de disjuntores.",
  bairro_rj: "Botafogo",
  itens: [
    { descricao: "Mão de obra — troca do quadro de distribuição", quantidade: 1, valor_unitario: 650, valor_total_item: 650 },
    { descricao: "Substituição de tomadas 20A", quantidade: 6, valor_unitario: 50, valor_total_item: 300 },
    { descricao: "Disjuntores DIN e material elétrico", quantidade: 1, valor_unitario: 250, valor_total_item: 250 },
    { descricao: "Desconto pagamento à vista", quantidade: 1, valor_unitario: -50, valor_total_item: -50 },
  ],
  valor_total: 1150, data_documento: "2026-11-28", numero_auto_ou_guia: null, tributo_cobrado: null, competencias: null,
  base_calculo: null, aliquota: null, data_ciencia: null, data_vencimento: null, confianca_leitura: 0.95,
};

const AUDIT_C1 = { cnae_sugerido: "4321-5/00", descricao_atividade: "Instalação e manutenção elétrica em estabelecimento comercial", notificacao_tipo: null, argumento_fatos: null };
const SYNC_C1 = { acao: "REGISTRAR_RECEITA", valor_total: 1150, contraparte_nome: "Bar e Restaurante Sabor de Botafogo Ltda", contraparte_doc: "37.291.584/0001-01", vencimento_dias: 7 };

const EXTRACT_C2 = {
  caso: "NOTIFICACAO_DEFESA_FISCAL", contraparte_nome: "Prefeitura da Cidade do Rio de Janeiro - SMF", contraparte_doc: null,
  descricao_fatos: "Lançamento de ISS sobre serviços de instalação elétrica, competências de março a agosto de 2026, com base de cálculo, alíquota de 5%, imposto e multa.",
  bairro_rj: "Centro",
  itens: [
    { descricao: "Imposto (ISS)", quantidade: 1, valor_unitario: 920, valor_total_item: 920 },
    { descricao: "Multa", quantidade: 1, valor_unitario: 184, valor_total_item: 184 },
  ],
  valor_total: 1104, data_documento: null, numero_auto_ou_guia: "2026/004417", tributo_cobrado: "ISS",
  competencias: ["2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08"],
  base_calculo: 18400, aliquota: 0.05, data_ciencia: "2026-11-10", data_vencimento: null, confianca_leitura: 0.97,
};

const AUDIT_C2_COM_CITACAO = {
  cnae_sugerido: null, descricao_atividade: "Serviços de instalação elétrica", notificacao_tipo: "ISS_AVULSO_MEI",
  argumento_fatos: "A contribuinte é MEI optante pelo SIMEI desde 2022 e recolheu o DAS nas competências notificadas, conforme a LC 123/2006. A cobrança de ISS apartado é indevida.",
};
const AUDIT_C2_LIMPO = {
  cnae_sugerido: null, descricao_atividade: "Serviços de instalação elétrica", notificacao_tipo: "ISS_AVULSO_MEI",
  argumento_fatos: "A contribuinte é MEI optante pelo SIMEI desde 2022 e recolheu o DAS nas competências notificadas. A cobrança de ISS apartado sobre receitas já abrangidas pelo DAS é indevida.",
};

const EXTRACT_C3 = {
  caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "Construtora Atlântica Barra Ltda", contraparte_doc: "84.610.295/0001-08",
  descricao_fatos: "Projeto elétrico completo e laudo técnico de engenharia da obra na Barra da Tijuca. Valor fechado.",
  bairro_rj: "Barra da Tijuca", itens: [], valor_total: 15000, data_documento: null, numero_auto_ou_guia: null,
  tributo_cobrado: null, competencias: null, base_calculo: null, aliquota: null, data_ciencia: null, data_vencimento: null,
  confianca_leitura: 0.9,
};
const AUDIT_C3 = { cnae_sugerido: "4321-5/00", descricao_atividade: "Instalação elétrica", notificacao_tipo: null, argumento_fatos: null };

/** Roteiros. Cada chamada de `toolUse` gera um turno do modelo, na ordem do run. */
export function buildReplays(): Record<ScenarioId, AnthropicMessageLike[]> {
  n = 0;
  return {
    // extract (corrompido pelo chaos → BLOCKED) → extract corrigido → audit → sync
    CASO_1_SOMA_AUTOCORRECAO: [toolUse("classify_and_extract_document", EXTRACT_C1), toolUse("classify_and_extract_document", EXTRACT_C1), toolUse("audit_rio_fiscal_compliance", AUDIT_C1), toolUse("sync_crm_and_treasury", SYNC_C1)],
    // extract → audit com citação (BLOCKED) → audit limpo
    CASO_2_DEFESA_ISS: [toolUse("classify_and_extract_document", EXTRACT_C2), toolUse("audit_rio_fiscal_compliance", AUDIT_C2_COM_CITACAO), toolUse("audit_rio_fiscal_compliance", AUDIT_C2_LIMPO)],
    // extract → audit (HARD_STOP pelo Harness)
    CASO_3_VEDADA_TETO: [toolUse("classify_and_extract_document", EXTRACT_C3), toolUse("audit_rio_fiscal_compliance", AUDIT_C3)],
  };
}
