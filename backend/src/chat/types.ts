// Contrato do chat (docs/specs/PLANO-FASE-2.md §3). O modelo nunca digita valores nem citações:
// as ferramentas devolvem fatos e fontes com id, e o código os insere na resposta.
import type { z } from "zod";
import type { ISODate, LedgerSnapshot, MeiProfile } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";
import type { HttpClient } from "../integrations/http.js";

export type FactTipo = "BRL" | "PCT" | "DATA" | "INT" | "TEXTO" | "BOOL";

/** BRL em centavos; PCT em basis points (8043 = 80,43%); DATA em ISO (AAAA-MM-DD). */
export interface FactDraft {
  tipo: FactTipo;
  valor: number | string | boolean;
  rotulo: string;
  ano?: number;
  fonteId: string;
}

export interface Fact extends FactDraft {
  id: string;                                   // F1, F2… atribuído pelo harness
  render: string;                               // texto formatado pelo código
  origem: "FERRAMENTA" | "USUARIO" | "DOCUMENTO";
}

export type Confianca = "CONFERIDO" | "SECUNDARIA" | "CONTROVERSO";

export interface SourceRef {
  id: string;                                   // estável e curto: LC123, LC238, BCB_SGS432…
  titulo: string;                               // como aparece na citação
  url: string;
  verificadoEm: ISODate | null;                 // null = ninguém conferiu a fonte
  vigencia: { inicio: ISODate; fim: ISODate | null };
  confianca: Confianca;
  tipo: "LEI" | "API" | "MOTOR";
}

export interface ChatToolContext {
  now: ISODate;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  rules: Rules;
  http: HttpClient;
}

export interface ChatToolResult {
  ok: boolean;
  facts: FactDraft[];
  sources: SourceRef[];
  dados: Record<string, unknown>;               // contexto extra para o modelo
  erroParaModelo?: string;
  /** Textos canônicos por id de fonte/trecho, inseridos com {{k:ID}}. */
  canonicos?: { id: string; texto: string; fonteId: string }[];
}

export interface ChatTool<I = any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  name: string;
  description: string;
  schema: z.ZodType<I>;
  run(input: I, ctx: ChatToolContext): Promise<ChatToolResult>;
}
