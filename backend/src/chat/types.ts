// Contrato do chat (docs/specs/PLANO-FASE-2.md §3). O modelo nunca digita valores nem citações:
// as ferramentas devolvem fatos e fontes com id, e o código os insere na resposta.
import type { z } from "zod";
import type { ISODate, LedgerSnapshot, MeiProfile } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";
import type { HttpClient } from "../integrations/http.js";
import type { DasCompetencia } from "../engines/das.js";
import type { Alerta } from "../engines/alertas.js";

/** Análise de documento já feita nesta conta, resumida pelo código (para o chat achar "a notificação que mandei"). */
export interface DocResumo { runId: string; data: ISODate; tipo: string; status: string; confirmado: boolean; resumo: string }

/** Dados da conta que algumas ferramentas usam. Opcional: sem ele, essas ferramentas dizem que não há dados. */
export interface ContaContexto { das: DasCompetencia[]; alertas: Alerta[]; documentos: DocResumo[] }

/** Ação que o chat pode PROPOR. Nada é feito: a interface mostra um botão, e a pessoa confirma. */
export type AcaoChat =
  | { tipo: "CONFIRMAR_REGISTRO"; runId: string; rotulo: string }
  | { tipo: "MARCAR_NOTA_PAGA"; notaId: string; rotulo: string }
  | { tipo: "MARCAR_DAS_PAGO"; competencia: string; rotulo: string }
  | { tipo: "EXCLUIR_REGISTRO"; registro: "nota" | "despesa"; id: string; rotulo: string };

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
  tipo: "LEI" | "API" | "MOTOR" | "USUARIO";
}

export interface ChatToolContext {
  now: ISODate;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  rules: Rules;
  http: HttpClient;
  conta?: ContaContexto;
}

export interface ChatToolResult {
  ok: boolean;
  facts: FactDraft[];
  sources: SourceRef[];
  dados: Record<string, unknown>;               // contexto extra para o modelo
  erroParaModelo?: string;
  /** Textos canônicos por id de fonte/trecho, inseridos com {{k:ID}}. */
  canonicos?: { id: string; texto: string; fonteId: string; relevancia?: number }[];
  /** Ação proposta pela ferramenta (validada pelo código). Vira botão; nunca é executada pelo chat. */
  acao?: AcaoChat;
}

export interface ChatTool<I = any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  name: string;
  description: string;
  schema: z.ZodType<I>;
  run(input: I, ctx: ChatToolContext): Promise<ChatToolResult>;
}

/** Arquivo que a pessoa mandou junto da pergunta. Vai ao modelo como dado, com uma fonte própria (ARQUIVO). */
export type ArquivoChat =
  | { kind: "texto"; nome: string; formato: string; texto: string; truncado: boolean }
  | { kind: "pdf"; nome: string; base64: string }
  | { kind: "image"; nome: string; base64: string; mediaType: "image/jpeg" | "image/png" };
