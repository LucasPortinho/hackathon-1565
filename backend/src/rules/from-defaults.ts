// Regras montadas a partir dos defaults, sem banco. Usado pelos testes puros e como referência.
import { CNAE_DEFAULTS } from "../defaults/cnaes.js";
import { PARAM_DEFAULTS } from "../defaults/parameters.js";
import { LEGAL_BASIS_DEFAULTS, PETICAO_ISS_FUNDAMENTOS_DEFAULT } from "../defaults/legal-basis.js";
import { SYSTEM_PROMPT_DEFAULT, TOOL_DESCRIPTIONS_DEFAULT } from "../defaults/prompts.js";
import { TERM_DEFAULTS } from "../defaults/terms.js";
import { buildRules } from "./build.js";
import type { Rules } from "./types.js";

export function defaultRules(): Rules {
  return buildRules({
    params: { ...PARAM_DEFAULTS },
    cnaesPermitidos: CNAE_DEFAULTS.filter((c) => c.kind === "PERMITIDO").map((c) => ({
      cnae: c.cnae, ocupacao: c.ocupacao, itemLc116: c.itemLc116 ?? "", descricaoServico: c.descricaoServico ?? "",
    })),
    cnaesVedados: CNAE_DEFAULTS.filter((c) => c.kind === "VEDADO").map((c) => c.cnae),
    palavrasVedadas: [...TERM_DEFAULTS],
    legalBasis: Object.fromEntries(LEGAL_BASIS_DEFAULTS.map((l) => [l.id, { ...l }])),
    peticaoIssFundamentos: [...PETICAO_ISS_FUNDAMENTOS_DEFAULT],
    prompts: { system: SYSTEM_PROMPT_DEFAULT, tools: { ...TOOL_DESCRIPTIONS_DEFAULT } },
  });
}
