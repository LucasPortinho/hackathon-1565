// Ponto único dos defaults. Usado pelo seed do banco e pelos testes puros.
import { PARAM_DEFAULTS } from "./parameters.js";
import { SETTINGS_DEFAULTS } from "./settings.js";
import { PETICAO_ISS_FUNDAMENTOS_DEFAULT } from "./legal-basis.js";
import { SYSTEM_PROMPT_DEFAULT, TOOL_DESCRIPTIONS_DEFAULT } from "./prompts.js";
import { CNAE_DEFAULTS } from "./cnaes.js";
import { TERM_DEFAULTS } from "./terms.js";
import { LEGAL_BASIS_DEFAULTS } from "./legal-basis.js";

/** Linhas da tabela `config` (chave/valor). */
export function configDefaults(): { key: string; value: unknown; description: string }[] {
  const rows: { key: string; value: unknown; description: string }[] = [];
  for (const [k, v] of Object.entries(PARAM_DEFAULTS)) rows.push({ key: `param.${k}`, value: v, description: `Parâmetro ${k}` });
  for (const [k, v] of Object.entries(SETTINGS_DEFAULTS)) rows.push({ key: `setting.${k}`, value: v, description: `Configuração ${k}` });
  rows.push({ key: "prompt.system", value: SYSTEM_PROMPT_DEFAULT, description: "Prompt do sistema do agente" });
  for (const [tool, desc] of Object.entries(TOOL_DESCRIPTIONS_DEFAULT)) {
    rows.push({ key: `prompt.tool.${tool}`, value: desc, description: `Descrição da tool ${tool} para o modelo` });
  }
  rows.push({ key: "peticao.iss.fundamentos", value: PETICAO_ISS_FUNDAMENTOS_DEFAULT, description: "Ordem dos fundamentos na petição de ISS" });
  return rows;
}

export const cnaeDefaults = CNAE_DEFAULTS;
export const termDefaults = TERM_DEFAULTS;
export const legalBasisDefaults = LEGAL_BASIS_DEFAULTS;
