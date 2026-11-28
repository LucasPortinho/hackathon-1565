// Contrato do chat (docs/historico/PLANO-FASE-2.md §3). O modelo nunca digita valores nem citações:
// as ferramentas devolvem fatos e fontes com id, e o código os insere na resposta.
import type { z } from "zod";
import type { ISODate, LedgerSnapshot, MeiProfile } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";
import type { HttpClient } from "../integrations/http.js";
import type { DasCompetencia } from "../engines/das.js";
import type { Alerta } from "../engines/alertas.js";
import type { ClienteCadastro } from "../engines/crm.js";
import type { PlanFeatures } from "../db/schema.js";

/** Análise de documento já feita nesta conta, resumida pelo código (para o chat achar "a notificação que mandei"). */
export interface DocResumo { runId: string; data: ISODate; tipo: string; status: string; confirmado: boolean; resumo: string }

/** Dados da conta que algumas ferramentas usam. Opcional: sem ele, essas ferramentas dizem que não há dados. */
export interface ContaContexto { das: DasCompetencia[]; alertas: Alerta[]; documentos: DocResumo[] }

/** Ação que o chat pode PROPOR. Nada é feito: a interface mostra um botão, e a pessoa confirma. */
export type AcaoChat =
  | { tipo: "CONFIRMAR_REGISTRO"; runId: string; rotulo: string }
  | { tipo: "MARCAR_NOTA_PAGA"; notaId: string; rotulo: string }
  | { tipo: "MARCAR_DAS_PAGO"; competencia: string; rotulo: string }
  | { tipo: "EXCLUIR_REGISTRO"; registro: "nota" | "despesa"; id: string; rotulo: string }
  | { tipo: "MARCAR_NOTA_ABERTA"; notaId: string; rotulo: string }
  // Cadastro e lançamentos: o botão leva os dados já validados pelo código; o clique chama a rota REST.
  // "chave" identifica a proposta (para lembrar a decisão da pessoa na conversa).
  | { tipo: "CRIAR_CLIENTE"; chave: string; cliente: ClienteProposto; rotulo: string }
  | { tipo: "EDITAR_CLIENTE"; id: string; chave: string; patch: Partial<ClienteProposto>; rotulo: string }
  | { tipo: "EXCLUIR_CLIENTE"; id: string; rotulo: string }
  | { tipo: "REGISTRAR_NOTA"; chave: string; nota: NotaProposta; permitirDuplicata?: true; rotulo: string }
  | { tipo: "REGISTRAR_DESPESA"; chave: string; despesa: DespesaProposta; permitirDuplicata?: true; rotulo: string }
  | { tipo: "EDITAR_REGISTRO"; registro: "nota" | "despesa"; id: string; chave: string; patch: Record<string, string | number | null>; rotulo: string };

/** Corpo de POST /api/crm/clients. */
export interface ClienteProposto { nome: string; documento: string | null; telefone: string | null; email: string | null; observacao: string | null }
/** Corpo de POST /api/ledger/notas (valor em centavos). */
export interface NotaProposta { dataEmissao: ISODate; clienteId?: string; tomadorNome: string; tomadorDoc: string | null; descricao: string; valor: number; vencimento?: ISODate; pago?: boolean }
/** Corpo de POST /api/ledger/despesas (valor em centavos). */
export interface DespesaProposta { data: ISODate; fornecedorNome: string; fornecedorDoc: string | null; descricao: string; valor: number }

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
  /** Clientes cadastrados (os números vêm das notas). Sem ele, a carteira é só a das notas. */
  clientes?: ClienteCadastro[];
  /** Recursos do plano da conta. Sem ele, nada é limitado pelo plano. */
  plano?: PlanFeatures;
  /** Documentos da pessoa (aba Documentos), já presos à conta do turno. Sem ele, as ferramentas de documentos dizem que não há acesso. */
  documentos?: DocumentosAcesso;
}

/** Metadados de um documento da pessoa (sem o conteúdo). */
export interface DocMeta { id: string; titulo: string; nome: string; mime: string; categoria: string | null; data: ISODate; salvo: boolean }

/** O que as ferramentas de documentos podem fazer, sempre só nos documentos da dona do turno. */
export interface DocumentosAcesso {
  listar(o: { busca?: string; categoria?: string }): Promise<DocMeta[]>;
  /** Conteúdo para o modelo. Conta na cota de arquivos uma vez por documento por conversa. `limite` = cota do plano acabou. */
  ler(id: string): Promise<{ ok: true; meta: DocMeta; arquivo: ArquivoChat } | { ok: false; erro: string; limite?: boolean }>;
}

export interface ChatToolResult {
  ok: boolean;
  facts: FactDraft[];
  sources: SourceRef[];
  dados: Record<string, unknown>;               // contexto extra para o modelo
  erroParaModelo?: string;
  /** Textos canônicos por id de fonte/trecho, inseridos com {{k:ID}}. */
  canonicos?: { id: string; texto: string; fonteId: string; relevancia?: number; /** Versão curta que o modelo lê (o texto inteiro vai à pessoa). */ resumo?: string }[];
  /** Ação proposta pela ferramenta (validada pelo código). Vira botão; nunca é executada pelo chat. */
  acao?: AcaoChat;
  /** Blocos da API (image, document) que vão dentro do tool_result, depois do JSON. Só ler_documento usa. */
  blocos?: unknown[];
  /** Números escritos no texto lido: a resposta pode repeti-los (eco do documento, com a fonte DOC_...). */
  numeros?: string[];
}

export interface ChatTool<I = any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  name: string;
  description: string;
  schema: z.ZodType<I>;
  run(input: I, ctx: ChatToolContext): Promise<ChatToolResult>;
}

/** Arquivo que a pessoa mandou junto da pergunta. Vai ao modelo como dado, com uma fonte própria (ARQUIVO). */
export type ArquivoChat = (
  | { kind: "texto"; nome: string; formato: string; texto: string; truncado: boolean }
  | { kind: "pdf"; nome: string; base64: string }
  | { kind: "image"; nome: string; base64: string; mediaType: "image/jpeg" | "image/png" }
) & {
  /** Documento citado com @ (ou lido por ferramenta): a fonte é DOC_<id>, com este cabeçalho. Sem isto, a fonte é ARQUIVO. */
  ref?: { id: string; cabecalho: string };
};
