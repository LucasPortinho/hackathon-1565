// src/contracts/index.ts — cópia literal de docs/historico/00-PRODUCT-ARCHITECTURE.md §5.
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
  /** true = a pessoa ainda não informou o CNPJ (pulou as boas-vindas). Os números usam valores neutros. */
  incompleto?: boolean;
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

/** Parte de uma NFS-e como lida (valores como no documento). Tudo nullable: o que não foi lido fica null. */
export interface ParteNotaInput {
  nome?: string | null;
  /** CPF/CNPJ como aparece. CPF mascarado (***.123.456-**) conta como não lido. */
  documento?: string | null;
  municipio?: string | null;
  uf?: string | null;
}

export type DocumentoTipo = "NFSE" | "NFE" | "RECIBO_OU_CUPOM" | "NOTIFICACAO" | "MENSAGEM_DO_USUARIO" | "OUTRO";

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
  // ── NFS-e (todos opcionais: o texto livre e a notificação não preenchem) ──
  documento_tipo?: DocumentoTipo | null;
  emitente?: ParteNotaInput | null;
  tomador?: ParteNotaInput | null;
  numero_nfse?: string | null;
  chave_acesso?: string | null;
  serie_dps?: string | null;
  /** AAAA-MM */
  competencia?: string | null;
  data_emissao?: string | null;
  codigo_servico?: string | null;
  codigo_servico_descricao?: string | null;
  /** CNAE da atividade impresso na nota, se houver. */
  cnae_nota?: string | null;
  municipio_incidencia?: string | null;
  iss_retido?: boolean | null;
  /** Em reais (valor do ISS destacado). */
  iss_valor?: number | null;
  valor_servico?: number | null;
  /** Deduções e descontos (soma, positiva). */
  descontos?: number | null;
  /** Total retido na fonte (ISS retido e demais retenções), positivo. */
  valor_retencoes?: number | null;
  valor_liquido?: number | null;
  discriminacao?: string | null;
  /** O documento aparece girado na imagem (texto deitado ou de cabeça para baixo). */
  documento_rotacionado?: boolean | null;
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
  // Chat (docs/historico/PLANO-FASE-2.md §4)
  | "NumericGrounding" | "CitationGrounding" | "EvidenceRequired" | "IntentCoverage" | "ActionClaim" | "ResponseSchema";

export type GuardResult =
  | { guard: GuardName; ok: true; note?: string }
  | { guard: GuardName; ok: false; kind: "CORRECTABLE" | "HARD_STOP"; code: string;
      message: string;
      feedbackToModel: string;
      details?: Record<string, unknown> };

/** Papel da nota em relação ao MEI logado, decidido pelo código (nunca pelo modelo). */
export type PapelNota = "EMITIDA_PELO_MEI" | "RECEBIDA_PELO_MEI" | "DE_TERCEIROS" | "INDEFINIDO" | "NAO_SE_APLICA";

export interface ParteNota {
  nome: string | null;
  /** Só dígitos (ou letras do CNPJ alfanumérico). null = não lido ou mascarado. */
  doc: string | null;
  docTipo: DocTipo | null;
  municipio: string | null;
  uf: string | null;
}

/** Campos de NFS-e normalizados (dinheiro em centavos). */
export interface NotaLidaDados {
  documentoTipo: DocumentoTipo | null;
  emitente: ParteNota;
  tomador: ParteNota;
  numero: string | null;
  chaveAcesso: string | null;
  serieDps: string | null;
  competencia: string | null;
  dataEmissao: ISODate | null;
  codigoTributacao: string | null;
  codigoServicoDescricao: string | null;
  cnae: string | null;
  municipioIncidencia: string | null;
  issRetido: boolean | null;
  issValor: Cents | null;
  aliquota: number | null;
  valorServico: Cents | null;
  valorDeducoes: Cents | null;
  valorRetencoes: Cents | null;
  valorLiquido: Cents | null;
  discriminacao: string | null;
  /** Avisos de leitura (ex.: chave de acesso descartada por não conferir). */
  avisosLeitura: string[];
}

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
  /** Presente quando o documento é uma nota fiscal (partes e campos de NFS-e). */
  nota?: NotaLidaDados;
  /** Papel em relação ao MEI do perfil. Ausente = documento que não é nota (fluxo antigo). */
  papel?: PapelNota;
}

export interface CnaeEntry {
  cnae: string; ocupacao: string; itemLc116: string; descricaoServico: string;
}

export interface AuditOutcome {
  enquadramento: "PERMITIDO" | "VEDADO" | "NAO_APLICAVEL";
  cnae: CnaeEntry | null;
  notificacaoTipo: NotificacaoTipo | null;
  argumentoFatos: string | null;
  /** Avisos que não bloqueiam (ex.: CNAE fora da tabela do app). */
  avisos?: string[];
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
  /** Tipo da entrada. Texto digitado ou colado não tem leitura incerta: o código confere o valor no próprio texto. */
  inputKind?: "text" | "image" | "pdf";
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
  /** Nota (NFS-e) lida de foto/PDF: o que foi lido, o papel em relação ao MEI, avisos e ações propostas. Nada é registrado sozinho. */
  | { kind: "NOTA_LIDA"; lida: NotaLida; textoCopiavel: string }
  /** Nota já emitida, lida do XML sem o modelo. */
  | { kind: "NOTA_IMPORTADA"; papel: "RECEITA" | "DESPESA"; modelo: "NFSE_NACIONAL" | "NFSE_ABRASF" | "NFE"; numero: string | null; chave: string | null;
      data: ISODate; contraparte: { nome: string; doc: string | null }; descricao: string; valor: Cents; textoCopiavel: string };

/** Ação que o botão do chat executa (mesmo formato de AcaoChat REGISTRAR_NOTA / REGISTRAR_DESPESA; valores em centavos). */
export type AcaoNotaLida =
  | { tipo: "REGISTRAR_NOTA"; chave: string; rotulo: string; permitirDuplicata?: true;
      nota: { dataEmissao: ISODate; tomadorNome: string; tomadorDoc: string | null; descricao: string; valor: Cents } }
  | { tipo: "REGISTRAR_DESPESA"; chave: string; rotulo: string; permitirDuplicata?: true;
      despesa: { data: ISODate; fornecedorNome: string; fornecedorDoc: string | null; descricao: string; valor: Cents } };

export interface NotaLida {
  papel: PapelNota;
  caso: CasoTipo;
  nota: NotaLidaDados;
  /** Valor que vale para o registro (líquido, ou do serviço, ou o total lido). */
  valor: Cents | null;
  confiancaLeitura: number;
  /** Campos importantes que não foram lidos (nomes legíveis). */
  camposNaoLidos: string[];
  avisos: string[];
  acoes: AcaoNotaLida[];
  /** Perfil sem CNPJ: o papel precisa ser informado pela pessoa. */
  perfilSemCnpj: boolean;
  /** CNPJ do perfil (só dígitos), para explicar "não é do seu CNPJ". null = perfil sem CNPJ. */
  perfilCnpj: string | null;
}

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
  | "SELF_CORRECTION" | "MODEL_ESCALATION" | "HARD_STOP" | "LIMIT_CHECK" | "FINAL" | "ERROR"
  /** O modelo parou com etapa faltando e o código lembrou qual é a próxima (uma vez por run). */
  | "FLOW_REMINDER"
  /** Resposta do chat montada só pelo código, sem chamar o modelo. */
  | "DIRECT_ANSWER";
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
export type AgentInput =
  | { kind: "text"; text: string }
  | { kind: "image"; mediaType: "image/jpeg" | "image/png"; base64: string; caption?: string }
  | { kind: "pdf"; base64: string; caption?: string };

export interface AgentRunRequest {
  input: AgentInput;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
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
  /** Sempre "live": não há respostas gravadas. Análises antigas no banco podem ter "replay". */
  mode: "live";
  deliverable: Deliverable | null;
  ledgerDelta: LedgerDelta | null;
  trace: AuditEvent[];
  metrics: { modelCalls: number; toolCalls: number; blocks: number; selfCorrections: number;
             inputTokens: number; outputTokens: number; latencyMs: number };
  errorMessage?: string;
}
