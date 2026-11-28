// Snapshot das regras de uma execução. Carregado do banco no início de cada run e gravado com hash no run.
import type { CnaeEntry, ToolName } from "../contracts/index.js";
import type { Params } from "../defaults/parameters.js";

export interface LegalBasisEntry { id: string; citacao: string; texto: string }

export interface Rules {
  /** sha256 do conteúdo (exceto o próprio hash). Gravado em cada run para reprodutibilidade. */
  hash: string;
  params: Params;
  cnaesPermitidos: CnaeEntry[];
  cnaesVedados: string[];
  palavrasVedadas: string[];
  legalBasis: Record<string, LegalBasisEntry>;
  peticaoIssFundamentos: string[];
  prompts: { system: string; tools: Record<ToolName, string> };
}

export type RulesInput = Omit<Rules, "hash">;
