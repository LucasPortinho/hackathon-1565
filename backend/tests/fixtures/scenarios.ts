// src/demo/scenarios.ts — doc 00 §7.5. Textos EXATOS.
export type ScenarioId = "CASO_1_SOMA_AUTOCORRECAO" | "CASO_2_DEFESA_ISS" | "CASO_3_VEDADA_TETO";
export type FaultInjection = "MATH_DRIFT_FIRST_CALL" | null;

export const CASO1_TEXT = `ORÇAMENTO / RECIBO DE SERVIÇO Nº 0142 — Botafogo, 28/11/2026
Prestador: RAFAEL SOUZA INSTALACOES ELETRICAS — CNPJ 48.173.629/0001-60
Cliente: Bar e Restaurante Sabor de Botafogo Ltda — CNPJ 37.291.584/0001-01
Rua Voluntários da Pátria, Botafogo, Rio de Janeiro/RJ
1) Mão de obra — troca do quadro de distribuição ........ 1 x R$ 650,00 = R$ 650,00
2) Substituição de tomadas 20A ........................... 6 x R$ 50,00 = R$ 300,00
3) Disjuntores DIN e material elétrico .................... 1 x R$ 250,00 = R$ 250,00
   desc. pagamento à vista ................................................ - R$ 50,00
TOTAL A PAGAR: R$ 1.150,00
Serviço: instalação e manutenção elétrica em estabelecimento comercial.`;

export const CASO2_TEXT = `PREFEITURA DA CIDADE DO RIO DE JANEIRO — SECRETARIA MUNICIPAL DE FAZENDA
NOTIFICAÇÃO DE LANÇAMENTO DE ISS Nº 2026/004417
Contribuinte: RAFAEL SOUZA INSTALACOES ELETRICAS — CNPJ 48.173.629/0001-60
Endereço: Centro, Rio de Janeiro/RJ
Fica V.Sa. notificada do lançamento do Imposto Sobre Serviços referente às competências
03/2026 a 08/2026, apurado sobre receita de serviços de instalação elétrica.
Base de cálculo: R$ 18.400,00 · Alíquota: 5% · Imposto: R$ 920,00 · Multa: R$ 184,00
Total devido: R$ 1.104,00
Data de ciência: 10/11/2026. Prazo para pagamento ou impugnação: 30 dias da ciência.`;

export const CASO3_TEXT = `Mensagem do cliente (WhatsApp): "Rafael, a Construtora Atlântica Barra Ltda
(CNPJ 84.610.295/0001-08) quer fechar com você o projeto elétrico completo e o laudo técnico
de engenharia, com ART, da obra na Barra da Tijuca. Valor fechado: R$ 15.000,00.
Consegue emitir a nota ainda essa semana?"`;

export interface Scenario {
  id: ScenarioId;
  title: string;
  text: string;
  faultInjection: FaultInjection;
  expectedStatus: "COMPLETED" | "HARD_STOP";
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  CASO_1_SOMA_AUTOCORRECAO: { id: "CASO_1_SOMA_AUTOCORRECAO", title: "Caso 1 · Espelho NFS-e com autocorreção", text: CASO1_TEXT, faultInjection: "MATH_DRIFT_FIRST_CALL", expectedStatus: "COMPLETED" },
  CASO_2_DEFESA_ISS: { id: "CASO_2_DEFESA_ISS", title: "Caso 2 · Defesa administrativa de ISS", text: CASO2_TEXT, faultInjection: null, expectedStatus: "COMPLETED" },
  CASO_3_VEDADA_TETO: { id: "CASO_3_VEDADA_TETO", title: "Caso 3 · Atividade vedada ao MEI", text: CASO3_TEXT, faultInjection: null, expectedStatus: "HARD_STOP" },
};

export const SCENARIO_IDS = Object.keys(SCENARIOS) as ScenarioId[];
