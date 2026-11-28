// Parâmetros fiscais e de execução. Viram linhas `config` (key "param.<nome>") no banco.
// Alterar um valor = PUT /api/config/parameters/:nome. Nada disso é lido do código em runtime.
import { z } from "zod";

export interface Params {
  tetoMeiAnual: number;              // centavos
  tetoMeiMensalProporcional: number; // centavos
  salarioMinimo: number;             // centavos
  dasIss: number;                    // centavos
  dasIcms: number;                   // centavos
  selicAnualPadrao: number;          // decimal, 0.15 = 15%
  prazoImpugnacaoDias: number;
  mathToleranceCents: number;
  maxSteps: number;                  // chamadas ao modelo por run
  maxBlockedAttemptsPerTool: number;
  vencimentoPadraoDias: number;
  modelId: string;
  /** Modelo da 2ª leitura quando a extração de imagem/PDF falha nas conferências (sem tool_choice forçado). */
  modelIdVisao: string;
  maxTokens: number;
  liveTimeoutMs: number;
}

export const PARAM_DEFAULTS: Params = {
  tetoMeiAnual: 8_100_000,
  tetoMeiMensalProporcional: 675_000,
  salarioMinimo: 162_100,        // 2026: R$ 1.621,00 (Agência Brasil, jan/2026; docs/fontes-de-dados.md §2)
  dasIss: 500,
  dasIcms: 100,
  selicAnualPadrao: 0.1375,       // 13,75% — BCB SGS 432, conferido em 28/11/2026
  prazoImpugnacaoDias: 30,
  mathToleranceCents: 5,
  maxSteps: 5,
  maxBlockedAttemptsPerTool: 2,
  vencimentoPadraoDias: 7,
  modelId: "claude-haiku-5-5",   // teste ao vivo em 28/11: 12/12 e ~40% mais rápido que o 4.5
  modelIdVisao: "claude-sonnet-5-5", // escalonamento da leitura de nota em imagem (eval: Haiku 69% x Sonnet 91%)
  maxTokens: 1500,
  liveTimeoutMs: 25_000,
};

const int = (min: number) => z.number().int().min(min);
export const PARAM_SCHEMAS: Record<keyof Params, z.ZodType> = {
  tetoMeiAnual: int(1),
  tetoMeiMensalProporcional: int(1),
  salarioMinimo: int(1),
  dasIss: int(0),
  dasIcms: int(0),
  selicAnualPadrao: z.number().min(0).max(1),
  prazoImpugnacaoDias: int(1),
  mathToleranceCents: int(0),
  maxSteps: int(1).max(20),
  maxBlockedAttemptsPerTool: int(0).max(10),
  vencimentoPadraoDias: int(0).max(90),
  modelId: z.string().min(1),
  modelIdVisao: z.string().min(1),
  maxTokens: int(1),
  liveTimeoutMs: int(1000),
};
export const PARAM_NAMES = Object.keys(PARAM_DEFAULTS) as (keyof Params)[];
