// src/contracts/index.ts — cópia literal de docs/specs/00-PRODUCT-ARCHITECTURE.md §5.
// Mudança = anunciar antes (contrato entre módulos).

// ───────── Primitivos ─────────
export type Cents = number;        // inteiro, centavos de BRL
export type ISODate = string;      // "2026-11-28"
export type Bps = number;          // basis points inteiros: 8043 = 80,43%

// ───────── Domínio ─────────
export type CasoTipo = "NOTA_SERVICO_RECEITA" | "NOTA_INSUMO_DESPESA" | "NOTIFICACAO_DEFESA_FISCAL";
export type NotificacaoTipo = "ISS_AVULSO_MEI" | "DAS_EM_ATRASO" | "AVISO_DESENQUADRAMENTO" | "OUTRO";
export type TipoAtividadeMei = "SERVICOS" | "COMERCIO_INDUSTRIA" | "AMBOS";
export type DocTipo = "CPF" | "CNPJ";

export interface MeiProfile {
  nome: string;
  nomeEmpresarial: string;
  cnpj: string;
  cnaePrincipal: string;
  tipoAtividade: TipoAtividadeMei;
  dataAbertura: ISODate;
  optanteSimeiDesde: ISODate;
  bairro: string;
  municipio: "Rio de Janeiro";
  uf: "RJ";
  chavePix: string;
}

export interface NotaRegistrada {
  id: string;
  runId: string | null;
  dataEmissao: ISODate;
  tomadorNome: string;
  tomadorDoc: string | null;
  tomadorTipo: "PF" | "PJ" | "DESCONHECIDO";
  descricao: string;
  valor: Cents;
  cnae: string;
  vencimento: ISODate;
  pago: boolean;
}

export interface DespesaRegistrada {
  id: string;
  runId: string | null;
  data: ISODate;
  fornecedorNome: string;
  fornecedorDoc: string | null;
  descricao: string;
  valor: Cents;
}

export interface LedgerSnapshot {
  ano: number;
  notas: NotaRegistrada[];
  despesas: DespesaRegistrada[];
}

// ───────── Inputs das ferramentas (o que o Haiku envia; valores em REAIS) ─────────
export interface ExtractItem {
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  valor_total_item: number;
}

export interface ExtractionInput {
  caso: CasoTipo;
  contraparte_nome: string | null;
  contraparte_doc: string | null;
  descricao_fatos: string;
  bairro_rj: string | null;
  itens: ExtractItem[];
  valor_total: number | null;
  data_documento: string | null;
  numero_auto_ou_guia: string | null;
  tributo_cobrado: "ISS" | "DAS" | "SIMEI_DESENQUADRAMENTO" | "OUTRO" | null;
  competencias: string[] | null;
  base_calculo: number | null;
  aliquota: number | null;
  data_ciencia: string | null;
  data_vencimento: string | null;
  confianca_leitura: number;
}

export interface AuditInput {
  cnae_sugerido: string | null;
  descricao_atividade: string;
  notificacao_tipo: NotificacaoTipo | null;
  argumento_fatos: string | null;
}

export interface SyncInput {
  acao: "REGISTRAR_RECEITA" | "REGISTRAR_DESPESA";
  valor_total: number;
  contraparte_nome: string;
  contraparte_doc: string | null;
  vencimento_dias: number;
}

export type ToolName = "classify_and_extract_document" | "audit_rio_fiscal_compliance" | "sync_crm_and_treasury";

// ───────── Harness ─────────
export type GuardName =
  | "SchemaGuard" | "MathIntegrityGuard" | "CpfCnpjModulo11Guard" | "MeiLegalBoundaryGuard"
  | "LegalCitationGuard" | "CrossStepConsistencyGuard" | "MeiLimitSentinel"
  // Chat (docs/specs/PLANO-FASE-2.md §4)
  | "NumericGrounding" | "CitationGrounding" | "EvidenceRequired" | "IntentCoverage" | "ActionClaim" | "ResponseSchema";

export type GuardResult =
  | { guard: GuardName; ok: true; note?: string }
  | { guard: GuardName; ok: false; kind: "CORRECTABLE" | "HARD_STOP"; code: string;
      message: string;
      feedbackToModel: string;
      details?: Record<string, unknown> };

export interface NormalizedExtraction {
  caso: CasoTipo;
  contraparteNome: string | null;
  contraparteDoc: string | null;
  contraparteDocTipo: DocTipo | null;
  descricaoFatos: string;
  bairro: string | null;
  itens: { descricao: string; quantidade: number; valorUnitario: Cents; valorTotalItem: Cents }[];
  valorTotal: Cents | null;
  dataDocumento: ISODate | null;
  numeroAutoOuGuia: string | null;
  tributoCobrado: ExtractionInput["tributo_cobrado"];
  competencias: string[];
  baseCalculo: Cents | null;
  aliquota: number | null;
  dataCiencia: ISODate | null;
  dataVencimento: ISODate | null;
  confiancaLeitura: number;
}

export interface CnaeEntry {
  cnae: string; ocupacao: string; itemLc116: string; descricaoServico: string;
}

export interface AuditOutcome {
  enquadramento: "PERMITIDO" | "VEDADO" | "NAO_APLICAVEL";
  cnae: CnaeEntry | null;
  notificacaoTipo: NotificacaoTipo | null;
  argumentoFatos: string | null;
}

export interface SyncOutcome {
  acao: SyncInput["acao"];
  vencimentoDias: number;
}

export interface RunState {
  caso: CasoTipo | null;
  extraction: NormalizedExtraction | null;
  audit: AuditOutcome | null;
  sync: SyncOutcome | null;
  blockedAttempts: Record<ToolName, number>;
  hardStop: Extract<GuardResult, { ok: false }> | null;
}

export interface HarnessContext {
  runId: string;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  now: ISODate;
  rawInputText: string;
  state: RunState;
}

export interface HarnessDecision {
  tool: ToolName | string;
  status: "PASS" | "BLOCKED" | "HARD_STOP";
  guardResults: GuardResult[];
  toolResultContent: string;
  isError: boolean;
  nextState: RunState;
}

// ───────── Tesouraria ─────────
export type LimitLevel = "OK" | "ATENCAO" | "CRITICO" | "EXCEDIDO_ATE_20" | "EXCEDIDO_ACIMA_20";

export interface LimitStatus {
  ano: number;
  teto: Cents;
  acumulado: Cents;
  saldo: Cents;
  pctBps: Bps;
  level: LimitLevel;
  projecaoAnual: Cents;
  projecaoLevel: LimitLevel;
  mensagem: string;
}

export interface SelicSimulation {
  aporteMensal: Cents;
  meses: number;
  selicAnual: number;
  totalInvestido: Cents;
  saldoBruto: Cents;
  saldoLiquido: Cents;
  rendimentoLiquido: Cents;
  serie: { mes: number; saldoBruto: Cents }[];
}

// ───────── Entregáveis ─────────
export interface EspelhoNfse {
  numeroRascunho: string;
  dataCompetencia: ISODate;
  prestador: { nomeEmpresarial: string; cnpj: string; regime: "MEI - SIMEI" };
  tomador: { nome: string; doc: string | null; docTipo: DocTipo | null; tipo: "PF" | "PJ" | "DESCONHECIDO" };
  localPrestacao: { municipio: "Rio de Janeiro"; uf: "RJ"; codigoIbge: "3304557"; bairro: string | null };
  servico: { cnae: string; itemLc116: string; descricao: string };
  itens: NormalizedExtraction["itens"];
  valorServico: Cents;
  issDestacado: 0;
  observacoes: string[];
  emissaoObrigatoria: boolean;
}

export interface PeticaoAdministrativa {
  titulo: string;
  enderecamento: string;
  qualificacao: string;
  numeroAuto: string | null;
  dosFatos: string;
  doDireito: { id: string; citacao: string; texto: string }[];
  dosPedidos: string[];
  anexos: string[];
  instrucoesProtocolo: string[];
  prazo: { dataCiencia: ISODate | null; dataLimite: ISODate | null; diasRestantes: number | null };
  valorContestado: Cents | null;
  rodape: string;
}

export interface PlanoRegularizacaoDas {
  competencias: string[];
  valorOriginal: Cents;
  multa: Cents;
  juros: Cents;
  totalEstimado: Cents;
  passos: string[];
}

export interface AlertaVedacao {
  motivo: string;
  cnaeSugerido: string | null;
  termosDetectados: string[];
  valorPretendido: Cents | null;
  impactoTeto: LimitStatus | null;
  alternativas: string[];
}

export type Deliverable =
  | { kind: "ESPELHO_NFSE"; espelho: EspelhoNfse; textoCopiavel: string }
  | { kind: "PETICAO_ADMINISTRATIVA"; peticao: PeticaoAdministrativa; textoCopiavel: string }
  | { kind: "PLANO_REGULARIZACAO_DAS"; plano: PlanoRegularizacaoDas; textoCopiavel: string }
  | { kind: "ALERTA_VEDACAO"; alerta: AlertaVedacao; textoCopiavel: string }
  | { kind: "REGISTRO_DESPESA"; despesa: DespesaRegistrada; textoCopiavel: string }
  /** Nota já emitida, lida do XML sem o modelo. */
  | { kind: "NOTA_IMPORTADA"; papel: "RECEITA" | "DESPESA"; modelo: "NFSE_NACIONAL" | "NFE"; numero: string | null; chave: string | null;
      data: ISODate; contraparte: { nome: string; doc: string | null }; descricao: string; valor: Cents; textoCopiavel: string };

export interface LedgerDelta {
  runId: string;
  addNotas: NotaRegistrada[];
  addDespesas: DespesaRegistrada[];
  limitBefore: LimitStatus;
  limitAfter: LimitStatus;
}

// ───────── Audit Trail ─────────
export type AuditEventType =
  | "AGENT_PLAN" | "TOOL_CALL" | "FAULT_INJECTED" | "HARNESS_PASS" | "HARNESS_BLOCK"
  | "SELF_CORRECTION" | "HARD_STOP" | "LIMIT_CHECK" | "FINAL" | "ERROR";
export type AuditStatus = "PASS" | "BLOCKED" | "RETRIED" | "INFO";

export interface AuditEvent {
  id: string;
  runId: string;
  seq: number;
  step: number;
  tsMs: number;
  type: AuditEventType;
  status: AuditStatus;
  tool?: ToolName;
  guard?: GuardName;
  title: string;
  message: string;
  details?: Record<string, unknown>;
}

// ───────── API ─────────
export type ScenarioId = "CASO_1_SOMA_AUTOCORRECAO" | "CASO_2_DEFESA_ISS" | "CASO_3_VEDADA_TETO";
export type FaultInjection = "MATH_DRIFT_FIRST_CALL" | null;

export type AgentInput =
  | { kind: "text"; text: string }
  | { kind: "image"; mediaType: "image/jpeg" | "image/png"; base64: string; caption?: string }
  | { kind: "pdf"; base64: string; caption?: string };

export interface AgentRunRequest {
  input: AgentInput;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  scenarioId?: ScenarioId;
  mode: "live" | "replay";
  faultInjection?: FaultInjection;
  now?: ISODate;
}

export type RunStatus = "COMPLETED" | "HARD_STOP" | "NEEDS_REVIEW" | "ERROR";

/** PENDENTE: há nota ou despesa aguardando o ok da pessoa (POST /api/runs/:id/confirm). */
export type Confirmacao = "PENDENTE" | "CONFIRMADA" | "NAO_SE_APLICA";

export interface AgentRunResponse {
  /** Preenchido pela API. Enquanto PENDENTE, `ledgerDelta` é só uma prévia. */
  confirmacao?: Confirmacao;
  /** Registro já existente com mesmo cliente, valor e data. null = nenhum. */
  possivelDuplicata?: { id: string } | null;
  runId: string;
  status: RunStatus;
  caso: CasoTipo | null;
  mode: "live" | "replay";
  fallbackReason?: string;
  deliverable: Deliverable | null;
  ledgerDelta: LedgerDelta | null;
  trace: AuditEvent[];
  metrics: { modelCalls: number; toolCalls: number; blocks: number; selfCorrections: number;
             inputTokens: number; outputTokens: number; latencyMs: number };
  errorMessage?: string;
}
