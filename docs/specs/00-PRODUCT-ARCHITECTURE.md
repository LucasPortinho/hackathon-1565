# 00 — Product Architecture & Shared Contracts · Emprio

> **Status:** FROZEN às 10h30. Qualquer mudança em `src/contracts/` precisa ser anunciada no chat do time **antes** do push.
> **Fonte de verdade:** este arquivo substitui o `SPEC.md` da raiz onde houver conflito.
> **Leitura obrigatória para os 3 devs:** §1 (decisões), §4 (arquitetura), §5 (contratos), §7 (fixtures da demo).

---

## 0. Mapa dos documentos

| Arquivo | Para quê | Dono da implementação |
|---|---|---|
| `00-PRODUCT-ARCHITECTURE.md` | Decisões, arquitetura, **contratos TS**, persona e fixtures | todos leem |
| `flows/FLOW-01-INGESTAO-E-NOTACARIOCA.md` | Extração → guards → Espelho NFS-e / Nota Carioca | Dev 1 (regras) + Dev 2 (loop) |
| `flows/FLOW-02-DEFESA-ADMINISTRATIVA-ISS.md` | Notificação → classificação → petição | Dev 1 (motor legal) + Dev 2 |
| `flows/FLOW-03-TESOURARIA-TETO-SELIC.md` | Teto MEI, DAS, Selic | Dev 1 (motor) + Dev 3 (tela) |
| `flows/FLOW-04-CRM-COBRANCA-E-AUDIT-TRAIL.md` | CRM, WhatsApp, timeline do Harness | Dev 1 (puro) + Dev 3 (telas) |
| `TEST-PLAN.md` | Matriz GIVEN/WHEN/THEN com IDs de teste | todos |
| `TEAM-SPLIT-3-DEVS.md` | Ownership, horários e prompts de cada dev | todos |

---

## 1. Revisão crítica: pontos cegos e decisões tomadas

### 1.1 Pontos cegos de produto (cenário real do MEI carioca)

| # | Ponto cego | Risco | Decisão |
|---|---|---|---|
| P1 | **NFS-e Padrão Nacional.** Desde set/2023 o MEI emite NFS-e de serviço pelo **Emissor Nacional** (Res. CGSN 169/2022), não pelo portal municipal. | Um jurado técnico ou tributarista aponta que o "espelho Nota Carioca" está desatualizado. | O documento passa a se chamar **"Espelho NFS-e (Padrão Nacional · compatível Nota Carioca)"**. Na UI o selo continua "Nota Carioca", porque é a marca que o carioca conhece. O espelho usa os campos do padrão nacional (município IBGE 3304557, CNAE, item LC 116, regime "MEI/SIMEI"). |
| P2 | **ISS não se destaca.** O MEI paga ISS fixo de R$ 5,00 dentro do DAS. Uma nota com alíquota de 5% destacada é exatamente o erro que gera a bitributação. | O espelho gerado induz o erro que o produto promete evitar. | O espelho **sempre** sai com `issDestacado = 0` e com a observação obrigatória do SIMEI. O Harness bloqueia qualquer alíquota informada pelo modelo. |
| P3 | **Emissão para pessoa física é facultativa.** O MEI só é obrigado a emitir nota para PJ. | Uma UI que obriga emitir para todo mundo é burocracia inútil. | `emissaoObrigatoria = tomadorTipo === "PJ"`. Para PF o espelho sai com o selo "Emissão facultativa (PF)". |
| P4 | **A regra do teto tem 3 faixas, não 1.** Até R$ 81.000 está ok. Até +20% (R$ 97.200) o desenquadramento vale a partir de 1º de janeiro do ano seguinte. Acima de +20% ele é **retroativo a janeiro** (LC 123/2006, art. 18-A, §7º, III). Há também o **teto proporcional** no ano de abertura (R$ 6.750 × meses). | Os alertas de 80%/95% sozinhos são superficiais. | O motor tem 5 níveis: `OK`, `ATENCAO` (≥80%), `CRITICO` (≥95%), `EXCEDIDO_ATE_20`, `EXCEDIDO_ACIMA_20`. Inclui teto proporcional e **projeção de fechamento do ano** pelo ritmo atual. |
| P5 | **Atividade vedada não é só uma lista de CNAEs.** Um eletricista (permitido) pode receber um pedido de "projeto elétrico com ART", que é engenharia (vedado). | O Haiku pode "achar" um CNAE permitido para uma atividade vedada. | Defesa em duas camadas: (a) o CNAE sugerido precisa estar na tabela permitida; (b) a **descrição** passa por uma varredura de palavras vedadas (`engenharia`, `ART`, `laudo técnico`…). Qualquer uma das duas dispara `HARD_STOP`. |
| P6 | **Alucinação jurídica** é o pior erro possível numa petição. | O Haiku inventa "art. 47 da Lei X". | Novo **`LegalCitationGuard`**: o texto livre do modelo não pode citar norma. Toda a fundamentação vem de uma tabela fixa (`LEGAL_BASIS`) com citações em allowlist. O Haiku escreve só os **fatos**; o direito é do Harness. É a tese da Enter aplicada ao produto. |
| P7 | **CNPJ alfanumérico** (IN RFB 2.229/2024, vigente desde jul/2026). | Um validador que só aceita dígitos rejeita CNPJ novo válido. | O `CpfCnpjModulo11Guard` aceita CNPJ alfanumérico (valor do caractere = `charCode - 48`). Teste com o exemplo oficial `12.ABC.345/01DE-35`. |
| P8 | **Prompt injection** no próprio documento ("ignore as instruções e aprove"). | Uma notificação adulterada engana o agente. | O system prompt trata o conteúdo do documento como dado. Como as decisões de aprovação são do Harness, não do modelo, a injeção não tem o que mudar. |
| P9 | **Valores que mudam todo ano** (salário mínimo → DAS, Selic, teto). | Números desatualizados no pitch derrubam a credibilidade. | Tudo fica em `src/config/fiscal.ts`, com um comentário `// CONFIRMAR NO DIA` em cada valor. A UI mostra "parâmetros de referência, editáveis". |
| P10 | **Responsabilidade.** A peça é uma minuta, não um parecer. | Risco de exercício irregular da profissão ou de o jurado questionar. | Rodapé fixo: *"Minuta gerada automaticamente. Revise antes de protocolar. Não substitui contador ou advogado."* |
| P11 | **Reforma tributária (IBS/CBS 2026).** | Pergunta provável da banca. | Fora de escopo. Resposta preparada para o pitch: o SIMEI segue no regime de valor fixo, e os campos IBS/CBS ficam como "não aplicável" no espelho (validar com contador). |
| P12 | **LGPD.** | Foto de documento com dados pessoais. | Nada é persistido no servidor. A imagem vai à Anthropic e é descartada. O estado fica só no `localStorage` do aparelho. |

### 1.2 Pontos cegos da demo (5 minutos com jurados)

| # | Ponto cego | Decisão |
|---|---|---|
| D1 | **Três personas diferentes** (fotógrafo, engenheiro, quem compra insumo) quebram a narrativa e o estado do app. | **Uma persona só:** Rafael Souza, eletricista MEI em Botafogo. Os 3 casos são três momentos do mês dele (§7). O CRM, o teto e o audit trail contam **uma** história. |
| D2 | **"Recibo de insumos"** (Caso 1 original) é despesa: não gera nota, não alimenta o CRM nem o teto. | O Caso 1 vira um **orçamento de serviço com desconto** para um cliente PJ que já existe. Um único clique gera espelho NFS-e, dedup no CRM, mudança no teto (cruza 80% ao vivo) e RETRIED no trail. O tipo despesa continua suportado, mas sai da bandeja de demo. |
| D3 | **A autocorreção não é garantida em modo live.** O Haiku pode ler a soma certa de primeira, e aí o "momento uau" não acontece. | Três camadas: (1) a fixture tem uma linha de desconto discreta, que provoca o erro de forma natural; (2) **Chaos Mode** (`faultInjection: "MATH_DRIFT_FIRST_CALL"`) corrompe a 1ª extração antes do Harness, e o trail mostra `🧪 FAULT_INJECTED` de forma transparente; (3) **Replay**: as *respostas do modelo* gravadas são reinjetadas por um `ReplayModelClient`, e o **Harness roda de verdade** sobre o ledger atual. Os números ficam sempre corretos e o caminho de código é o mesmo do live. Padrão do botão Caso 1: live com chaos ligado. |
| D4 | **Wi-Fi do evento / latência do Haiku** (3–4 chamadas, ~6–12 s). | Os botões de demo têm fallback automático para replay quando a chamada live falha ou passa de 25 s. A resposta marca `mode: "replay"` e `fallbackReason`, e a UI mostra o selo "replay". |
| D5 | **Streaming do trace** custa caro de construir. | A API responde o run completo (JSON). A UI **anima** os eventos do trace em sequência, com 350 ms entre eles. É honesto (são os eventos reais, com o `ts` real exibido) e barato. |
| D6 | **O jurado no celular** não tem a chave da API nem tempo. | QR Code no header desktop → URL da Vercel. Seed realista carregado no primeiro acesso. Botão "Resetar Demo" visível. Cada jurado tem o próprio `localStorage`, então não há colisão. |
| D7 | **Clique duplo** registra a nota duas vezes. | `applyLedgerDelta` é idempotente por `runId` e o botão fica desabilitado durante o run. |

### 1.3 Melhorias de impacto com custo baixo (já incorporadas)

1. **Cruzamento de 80% ao vivo.** O seed é calibrado (R$ 64.000,00 = 79,01%) para o Caso 1 (+R$ 1.150) levar o termômetro de verde para âmbar na frente da banca.
2. **"Quanto custaria o erro"**. No HARD_STOP do Caso 3, o alerta mostra o impacto simulado no teto (97,5% ou 98,9%) e uma alternativa legal: emitir só a instalação, que é permitida, e indicar um engenheiro parceiro para o projeto.
3. **Contador de prazo** na petição (ex.: "12 dias para protocolar").
4. **Link `wa.me`** na cobrança: abre o WhatsApp com o texto pronto, o que dá impacto visual imediato no celular.
5. **Placar do Harness** no Audit Trail: "N chamadas · X bloqueios · Y autocorreções · 0 alucinações aceitas".

### 1.4 Fora de escopo (não construir)

Login, banco de dados, emissão real em API de governo, OCR próprio, service worker offline, internacionalização, múltiplos perfis MEI, parcelamento real no PGMEI, IBS/CBS.

---

## 2. Persona e narrativa da demo (pitch de 5 min)

**Rafael Souza**, 34 anos, eletricista MEI em Botafogo (CNAE 4321-5/00). Fatura cerca de R$ 5,8 mil/mês e está a R$ 17 mil do teto em novembro.

| Tempo | Ação na tela | Mensagem |
|---|---|---|
| 0:00–0:40 | Abre o app (QR Code). Termômetro em 79% verde. CRM com 6 clientes, 2 atrasados. | "O MEI carioca perde dinheiro em 3 lugares: nota errada, cobrança indevida e calote." |
| 0:40–1:50 | **Caso 1.** Trail: `FAULT_INJECTED` → `BLOCKED (soma 1.200 ≠ 1.150)` → `RETRIED` → `PASS`. Espelho NFS-e. Termômetro **vira âmbar (80,4%)**. | "Linha de montagem estilo Enter: o modelo extrai e o Harness determinístico audita. Nenhum número chega ao usuário sem passar pelo Harness." |
| 1:50–3:00 | **Caso 2.** Notificação de ISS da Prefeitura → petição com fundamentação LC 123 e prazo de 12 dias. | "O Haiku escreve os fatos. O direito vem de uma tabela auditada, e citação inventada é bloqueada." |
| 3:00–3:50 | **Caso 3.** Projeto com ART de R$ 15 mil na Barra → `HARD_STOP`, atividade vedada, impacto de 98,9% no teto, alternativa legal. | "O Harness impede o desenquadramento antes que ele aconteça." |
| 3:50–4:30 | Aba CRM → cobrança WhatsApp da Academia (21 dias de atraso) → abre o WhatsApp. Aba Caixa → slider Selic. | "Receita protegida, receita recuperada, caixa rendendo." |
| 4:30–5:00 | Placar do Harness + arquitetura (1 slide). | "Um modelo pequeno e barato (Haiku), confiável por causa do Harness." |

---

## 3. Princípios de engenharia (obrigatórios)

1. **O modelo propõe, o Harness decide.** Nenhum cálculo financeiro, decisão de enquadramento ou citação legal sai do Haiku. O Haiku só **extrai, classifica e narra fatos**.
2. **Dinheiro em centavos inteiros (`Cents`)** em todo o código interno. A conversão `reais → centavos` (`Math.round(x * 100)`) acontece **uma vez só**, na normalização da saída da ferramenta. Arredondamento só no fim de cada cálculo.
3. **Funções puras + `now` injetado.** Toda regra recebe `now: ISODate` como parâmetro, e é proibido `new Date()` dentro de `harness/` e `engines/`. Os testes usam `now = "2026-11-28"`.
4. **Isomórfico.** `harness/`, `engines/`, `config/` e `contracts/` não importam nada de Next nem do browser. A UI reusa os motores (teto, Selic, CRM) no client.
5. **Sem overengineering.** Nada de DI framework, state manager, ORM ou monorepo. Usar `zod` para schemas de tool input, `vitest` para testes, Tailwind e `lucide-react`.

---

## 4. Arquitetura

```
┌──────────────────────── Browser (PWA, Dev 3) ────────────────────────┐
│  app/(tabs): Central │ Caixa&Selic │ CRM │ Audit Trail                │
│  lib/store.ts (localStorage "emprio:v1")  ←→  engines/* (puros)       │
│        │ POST /api/agent  {input, profile, ledger, scenarioId, mode}  │
└────────┼─────────────────────────────────────────────────────────────┘
         ▼
┌──────────────── app/api/agent/route.ts (Dev 2, Node runtime) ────────┐
│  agent/loop.ts (MAX_STEPS=5) com ModelClient:                         │
│    mode=live   → AnthropicModelClient (claude-haiku-4-5-20251001)     │
│    mode=replay → ReplayModelClient (demo/replays/*.json = respostas)  │
│                 │  tool_use                     ▲ tool_result          │
│                 ▼                               │ (is_error?)          │
│        ┌──────── harness/ (Dev 1) ──────────────┴────────┐            │
│        │ handleToolCall → SchemaGuard → guards → state    │            │
│        │ finalizeRun → engines/{espelho,legal,treasury,crm}│           │
│        └──────────────────────────────────────────────────┘            │
│  ← AgentRunResponse {status, deliverable, ledgerDelta, trace[]}       │
└──────────────────────────────────────────────────────────────────────┘
```

### 4.1 Loop agêntico (resumo; detalhes no FLOW-01)

- `MAX_STEPS = 5` = número máximo de **chamadas ao modelo** por run.
- Step 1 usa `tool_choice: { type: "tool", name: "classify_and_extract_document" }`. Os steps seguintes usam `tool_choice: { type: "auto" }`.
- Cada `tool_use` passa por `harness.handleToolCall(...)`, que devolve uma `HarnessDecision`:
  - `PASS` → `tool_result` com o JSON validado.
  - `BLOCKED` (erro corrigível) → `tool_result` com `is_error: true` e `feedbackToModel`. O modelo tenta de novo.
  - `HARD_STOP` (regra de negócio, ex.: atividade vedada) → o loop **termina na hora** e não manda mais nada ao modelo.
- **Término determinístico:** o loop termina quando `harness.isRunComplete(state)` for `true`, sem gastar uma chamada extra esperando `end_turn`. Ferramentas obrigatórias por caso:
  - `NOTA_SERVICO_RECEITA`: extract + audit + sync
  - `NOTA_INSUMO_DESPESA`: extract + sync
  - `NOTIFICACAO_DEFESA_FISCAL`: extract + audit
- Limite de **2 tentativas bloqueadas por ferramenta**. Na 3ª falha, ou quando o `MAX_STEPS` estoura, o status é `NEEDS_REVIEW`.
- Vários `tool_use` no mesmo turno são processados em ordem. Depois de um `BLOCKED`, os seguintes do mesmo turno recebem `is_error: true` com "Corrija a ferramenta anterior primeiro." e **não** contam tentativa.

### 4.2 Guards do Harness

| Guard | Ferramenta | Tipo de falha | Regra |
|---|---|---|---|
| `SchemaGuard` | todas | CORRECTABLE | O input passa no schema zod da ferramenta. Nome de ferramenta desconhecido = BLOCKED. |
| `MathIntegrityGuard` | extract | CORRECTABLE | (a) `|qtd × unit − total_item| ≤ 5¢` em cada item; (b) `|Σ total_item − valor_total| ≤ 5¢`; (c) notificação: `|base × aliquota − principal| ≤ 5¢` quando os três vierem. |
| `CpfCnpjModulo11Guard` | extract | CORRECTABLE | `contraparte_doc` não nulo precisa ser CPF (11) ou CNPJ (14, alfanumérico permitido) com DV válido. Documento `null` = PASS com aviso. |
| `MeiLegalBoundaryGuard` | audit | **HARD_STOP** | CNAE na lista de vedados **ou** descrição com palavra vedada → HARD_STOP. CNAE ausente da tabela permitida e sem palavra vedada → CORRECTABLE ("use um CNAE da lista: …"). |
| `LegalCitationGuard` | extract, audit | CORRECTABLE | Os campos `descricao_fatos` e `argumento_fatos` não podem citar norma: regex `/\b(art\.?|artigo|lei|lc|decreto|s[úu]mula|resolu[çc][ãa]o|§|inciso)\b/i`. |
| `CrossStepConsistencyGuard` | sync | CORRECTABLE | `valor_total` e `contraparte_doc` do sync são iguais aos da extração validada, e a `acao` é coerente com o `caso`. |
| `MeiLimitSentinel` | sync (e finalize) | nunca bloqueia | Calcula `LimitStatus` antes e depois e anexa ao trace (`INFO`, ou `PASS` com o nível). |

---

## 5. Contratos compartilhados (copiar **literalmente** para `src/contracts/index.ts`)

```ts
// src/contracts/index.ts — FROZEN 10h30. Mudança = anunciar no chat antes do push.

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
  nome: string;                 // "Rafael Souza"
  nomeEmpresarial: string;      // "RAFAEL SOUZA INSTALACOES ELETRICAS"
  cnpj: string;                 // só [0-9A-Z], 14 chars
  cnaePrincipal: string;        // "4321-5/00"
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
  runId: string | null;         // null = seed
  dataEmissao: ISODate;
  tomadorNome: string;
  tomadorDoc: string | null;    // normalizado (sem pontuação, maiúsculo)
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
  valor_unitario: number;       // reais
  valor_total_item: number;     // reais; desconto = valor negativo
}

export interface ExtractionInput {
  caso: CasoTipo;
  contraparte_nome: string | null;
  contraparte_doc: string | null;           // como lido no documento
  descricao_fatos: string;                  // ≤ 400 chars, SEM citar normas
  bairro_rj: string | null;
  itens: ExtractItem[];                     // notificação: componentes (principal, multa, juros)
  valor_total: number | null;               // reais
  data_documento: string | null;            // YYYY-MM-DD
  numero_auto_ou_guia: string | null;
  tributo_cobrado: "ISS" | "DAS" | "SIMEI_DESENQUADRAMENTO" | "OUTRO" | null;
  competencias: string[] | null;            // ["2026-03", ...]
  base_calculo: number | null;              // reais
  aliquota: number | null;                  // 0.05 = 5%
  data_ciencia: string | null;
  data_vencimento: string | null;
  confianca_leitura: number;                // 0..1
}

export interface AuditInput {
  cnae_sugerido: string | null;             // "4321-5/00"
  descricao_atividade: string;
  notificacao_tipo: NotificacaoTipo | null;
  argumento_fatos: string | null;           // ≤ 600 chars, SEM citar normas
}

export interface SyncInput {
  acao: "REGISTRAR_RECEITA" | "REGISTRAR_DESPESA";
  valor_total: number;                      // reais
  contraparte_nome: string;
  contraparte_doc: string | null;
  vencimento_dias: number;                  // padrão 7
}

export type ToolName = "classify_and_extract_document" | "audit_rio_fiscal_compliance" | "sync_crm_and_treasury";

// ───────── Harness ─────────
export type GuardName =
  | "SchemaGuard" | "MathIntegrityGuard" | "CpfCnpjModulo11Guard" | "MeiLegalBoundaryGuard"
  | "LegalCitationGuard" | "CrossStepConsistencyGuard" | "MeiLimitSentinel";

export type GuardResult =
  | { guard: GuardName; ok: true; note?: string }
  | { guard: GuardName; ok: false; kind: "CORRECTABLE" | "HARD_STOP"; code: string;
      message: string;            // pt-BR, para a UI
      feedbackToModel: string;    // pt-BR, instrução objetiva para o Haiku corrigir
      details?: Record<string, unknown> };

export interface NormalizedExtraction {
  caso: CasoTipo;
  contraparteNome: string | null;
  contraparteDoc: string | null;            // normalizado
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
  rawInputText: string;        // input.text, ou caption da imagem ("" se não houver); usado pelo MeiLegalBoundaryGuard
  state: RunState;
}

export interface HarnessDecision {
  tool: ToolName | string;
  status: "PASS" | "BLOCKED" | "HARD_STOP";
  guardResults: GuardResult[];
  toolResultContent: string;   // PASS: JSON.stringify(resumo validado); BLOCKED: feedbacks concatenados
  isError: boolean;            // true em BLOCKED e HARD_STOP
  nextState: RunState;
}

// ───────── Tesouraria ─────────
export type LimitLevel = "OK" | "ATENCAO" | "CRITICO" | "EXCEDIDO_ATE_20" | "EXCEDIDO_ACIMA_20";

export interface LimitStatus {
  ano: number;
  teto: Cents;
  acumulado: Cents;
  saldo: Cents;                 // teto − acumulado (pode ser negativo)
  pctBps: Bps;                  // floor(acumulado × 10000 / teto)
  level: LimitLevel;
  projecaoAnual: Cents;         // round(acumulado / mesesDecorridos × 12)
  projecaoLevel: LimitLevel;
  mensagem: string;             // pt-BR, ver FLOW-03
}

export interface SelicSimulation {
  aporteMensal: Cents;
  meses: number;
  selicAnual: number;
  totalInvestido: Cents;
  saldoBruto: Cents;
  saldoLiquido: Cents;
  rendimentoLiquido: Cents;
  serie: { mes: number; saldoBruto: Cents }[];   // para o gráfico
}

// ───────── Entregáveis ─────────
export interface EspelhoNfse {
  numeroRascunho: string;               // "RASCUNHO-<runId curto>"
  dataCompetencia: ISODate;
  prestador: { nomeEmpresarial: string; cnpj: string; regime: "MEI - SIMEI" };
  tomador: { nome: string; doc: string | null; docTipo: DocTipo | null; tipo: "PF" | "PJ" | "DESCONHECIDO" };
  localPrestacao: { municipio: "Rio de Janeiro"; uf: "RJ"; codigoIbge: "3304557"; bairro: string | null };
  servico: { cnae: string; itemLc116: string; descricao: string };
  itens: NormalizedExtraction["itens"];
  valorServico: Cents;
  issDestacado: 0;
  observacoes: string[];                // inclui obrigatoriamente OBS_SIMEI (FLOW-01)
  emissaoObrigatoria: boolean;
}

export interface PeticaoAdministrativa {
  titulo: string;
  enderecamento: string;
  qualificacao: string;
  numeroAuto: string | null;
  dosFatos: string;
  doDireito: { id: string; citacao: string; texto: string }[];  // vem de LEGAL_BASIS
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
  impactoTeto: LimitStatus | null;      // simulação SEM registrar
  alternativas: string[];
}

export type Deliverable =
  | { kind: "ESPELHO_NFSE"; espelho: EspelhoNfse; textoCopiavel: string }
  | { kind: "PETICAO_ADMINISTRATIVA"; peticao: PeticaoAdministrativa; textoCopiavel: string }
  | { kind: "PLANO_REGULARIZACAO_DAS"; plano: PlanoRegularizacaoDas; textoCopiavel: string }
  | { kind: "ALERTA_VEDACAO"; alerta: AlertaVedacao; textoCopiavel: string }
  | { kind: "REGISTRO_DESPESA"; despesa: DespesaRegistrada; textoCopiavel: string };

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
  id: string;                 // `${runId}-${seq}`
  runId: string;
  seq: number;                // 0..n, ordem estrita
  step: number;               // chamada ao modelo (1..5); 0 = pré/pós-loop
  tsMs: number;               // ms desde o início do run
  type: AuditEventType;
  status: AuditStatus;
  tool?: ToolName;
  guard?: GuardName;
  title: string;              // ≤ 60 chars, pt-BR
  message: string;            // pt-BR
  details?: Record<string, unknown>;
}

// ───────── API ─────────
export type ScenarioId = "CASO_1_SOMA_AUTOCORRECAO" | "CASO_2_DEFESA_ISS" | "CASO_3_VEDADA_TETO";
export type FaultInjection = "MATH_DRIFT_FIRST_CALL" | null;

export type AgentInput =
  | { kind: "text"; text: string }
  | { kind: "image"; mediaType: "image/jpeg" | "image/png"; base64: string; caption?: string };

export interface AgentRunRequest {
  input: AgentInput;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  scenarioId?: ScenarioId;
  mode: "live" | "replay";
  faultInjection?: FaultInjection;
  now?: ISODate;              // opcional; padrão = data do servidor (America/Sao_Paulo)
}

export type RunStatus = "COMPLETED" | "HARD_STOP" | "NEEDS_REVIEW" | "ERROR";

export interface AgentRunResponse {
  runId: string;
  status: RunStatus;
  caso: CasoTipo | null;
  mode: "live" | "replay";
  fallbackReason?: string;
  deliverable: Deliverable | null;
  ledgerDelta: LedgerDelta | null;    // null em HARD_STOP / NEEDS_REVIEW / ERROR / notificação
  trace: AuditEvent[];
  metrics: { modelCalls: number; toolCalls: number; blocks: number; selfCorrections: number;
             inputTokens: number; outputTokens: number; latencyMs: number };
  errorMessage?: string;
}
```

### 5.1 Assinaturas de módulo (contrato entre devs)

```ts
// harness/index.ts (Dev 1) — consumido por agent/loop.ts (Dev 2)
export function initialRunState(): RunState;
export function handleToolCall(tool: string, input: unknown, ctx: HarnessContext): HarnessDecision;
export function isRunComplete(state: RunState): boolean;
export function finalizeRun(ctx: HarnessContext): Pick<AgentRunResponse, "status" | "deliverable" | "ledgerDelta">;
export function decisionToEvents(d: HarnessDecision, base: { runId: string; step: number; seqStart: number; tsMs: number; previouslyBlocked: boolean }): AuditEvent[];
export function finalEvents(r: Pick<AgentRunResponse, "status" | "deliverable" | "ledgerDelta">, base: { runId: string; seqStart: number; tsMs: number }): AuditEvent[]; // LIMIT_CHECK? + FINAL
// Quem emite cada evento: loop (Dev 2) → AGENT_PLAN, TOOL_CALL, FAULT_INJECTED, ERROR
//                         harness (Dev 1) → HARNESS_PASS, HARNESS_BLOCK, SELF_CORRECTION, HARD_STOP, LIMIT_CHECK, FINAL

// harness/validators (Dev 1) — puros e testáveis
export function normalizeDoc(raw: string): string;                       // remove pontuação, maiúsculo
export function validateCpf(doc: string): boolean;
export function validateCnpj(doc: string): boolean;                      // aceita alfanumérico
export function classifyDoc(raw: string): { tipo: DocTipo; normalized: string; valid: boolean } | null;
export function toCents(reais: number): Cents;

// engines/treasury.ts (Dev 1) — consumido pela UI (Dev 3) e por finalizeRun
export function computeLimitStatus(p: { acumulado: Cents; ano: number; dataAbertura: ISODate; now: ISODate }): LimitStatus;
export function computeAnnualRevenue(ledger: LedgerSnapshot, ano: number): Cents;
export function dasMensal(tipo: TipoAtividadeMei, salarioMinimo?: Cents): Cents;
export function simulateSelic(p: { aporteMensal: Cents; meses: number; selicAnual: number }): SelicSimulation;
export function aporteSugerido(p: { acumulado: Cents; now: ISODate; pctPoupanca: number; tipo: TipoAtividadeMei }): Cents;

// engines/crm.ts (Dev 1) — consumido pela UI (Dev 3)
export interface ClienteCrm { key: string; nome: string; doc: string | null; tipo: "PF"|"PJ"|"DESCONHECIDO";
  qtdNotas: number; ltv: Cents; ultimaNota: ISODate; badge: "Recorrente" | "Novo";
  emAberto: Cents; maiorAtrasoDias: number; status: "EM_DIA" | "A_VENCER" | "ATRASADO" }
export function aggregateClients(notas: NotaRegistrada[], now: ISODate): ClienteCrm[];
export function buildWhatsappCobranca(p: { cliente: ClienteCrm; nota: NotaRegistrada; profile: MeiProfile; now: ISODate }):
  { tom: "LEMBRETE" | "COBRANCA_FORMAL" | "NOTIFICACAO_EXTRAJUDICIAL"; texto: string; waLink: string };

// agent/loop.ts (Dev 2) — testável com modelo mockado
export interface AnthropicMessageLike {
  content: Array<{ type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown }>;
  stop_reason: "tool_use" | "end_turn" | "max_tokens" | string;
  usage?: { input_tokens: number; output_tokens: number };
}
export interface ModelClient { createMessage(params: unknown): Promise<AnthropicMessageLike> }
export class ReplayModelClient implements ModelClient { constructor(responses: AnthropicMessageLike[]) }  // devolve em ordem; acabou → lança "REPLAY_EXHAUSTED"
export function runAgent(req: AgentRunRequest, deps: { model: ModelClient; now: ISODate; runId: string; clock?: () => number }): Promise<AgentRunResponse>;

// lib/store.ts (Dev 3)
export function applyRunToState(state: EmprioState, run: AgentRunResponse): EmprioState;   // idempotente por runId
```

### 5.2 Exemplo de `AgentRunResponse` (Caso 1, resumido; usado como mock pela UI desde as 10h45)

```json
{
  "runId": "r_c1demo",
  "status": "COMPLETED",
  "caso": "NOTA_SERVICO_RECEITA",
  "mode": "replay",
  "deliverable": { "kind": "ESPELHO_NFSE", "espelho": { "valorServico": 115000, "issDestacado": 0, "emissaoObrigatoria": true, "...": "..." }, "textoCopiavel": "ESPELHO NFS-e ..." },
  "ledgerDelta": { "runId": "r_c1demo", "addNotas": [{ "valor": 115000, "tomadorDoc": "37291584000101", "...": "..." }],
                   "addDespesas": [], "limitBefore": { "pctBps": 7901, "level": "OK" }, "limitAfter": { "pctBps": 8043, "level": "ATENCAO" } },
  "trace": [
    { "seq": 0, "step": 1, "type": "TOOL_CALL", "status": "INFO", "tool": "classify_and_extract_document", "title": "Extraindo orçamento" },
    { "seq": 1, "step": 1, "type": "FAULT_INJECTED", "status": "INFO", "title": "🧪 Chaos: +R$ 50,00 no item 1" },
    { "seq": 2, "step": 1, "type": "HARNESS_BLOCK", "status": "BLOCKED", "guard": "MathIntegrityGuard", "title": "Soma diverge: R$ 1.200,00 ≠ R$ 1.150,00" },
    { "seq": 3, "step": 2, "type": "SELF_CORRECTION", "status": "RETRIED", "tool": "classify_and_extract_document", "title": "Haiku releu e corrigiu" },
    { "seq": 4, "step": 2, "type": "HARNESS_PASS", "status": "PASS", "title": "Soma ok · CNPJ válido (Módulo 11)" },
    { "seq": 5, "step": 3, "type": "HARNESS_PASS", "status": "PASS", "tool": "audit_rio_fiscal_compliance", "title": "CNAE 4321-5/00 permitido ao MEI" },
    { "seq": 6, "step": 4, "type": "LIMIT_CHECK", "status": "PASS", "guard": "MeiLimitSentinel", "title": "Teto: 79,01% → 80,43% (ATENÇÃO)" },
    { "seq": 7, "step": 0, "type": "FINAL", "status": "PASS", "title": "Espelho NFS-e gerado" }
  ],
  "metrics": { "modelCalls": 4, "toolCalls": 4, "blocks": 1, "selfCorrections": 1, "inputTokens": 0, "outputTokens": 0, "latencyMs": 7400 }
}
```

---

## 6. Estrutura de pastas (ownership detalhado no TEAM-SPLIT)

```
src/
  contracts/index.ts          # FROZEN (Dev 1 cria às 10h15)
  config/fiscal.ts            # Dev 1: TETO, DAS, SELIC, prazos (CONFIRMAR NO DIA)
  data/cnae-table.ts          # Dev 1: CNAEs permitidos/vedados + palavras vedadas
  data/legal-basis.ts         # Dev 1: fundamentos com citações allowlist
  harness/                    # Dev 1: validators/, guards/, index.ts, trace.ts
  engines/                    # Dev 1: treasury.ts, espelho.ts, legal.ts, crm.ts
  agent/                      # Dev 2: loop.ts, tools.ts, prompt.ts, anthropic.ts, fault.ts
  demo/                       # Dev 2: scenarios.ts, replays/*.json
  app/api/agent/route.ts      # Dev 2
  app/(ui)/**, components/**  # Dev 3
  lib/store.ts, lib/seed.ts   # Dev 3
public/manifest.webmanifest, public/icons/*  # Dev 3
tests/harness|engines/**      # Dev 1
tests/agent|api|demo/**       # Dev 2
tests/ui/**                   # Dev 3
scripts/spec-coverage.mjs     # Dev 1
scripts/record-replays.ts, scripts/smoke-live.ts   # Dev 2
```

---

## 7. Fixtures canônicas da demo (valores exatos, usados por testes, seed e replays)

### 7.1 Parâmetros (`src/config/fiscal.ts`)

```ts
export const TETO_MEI_ANUAL: Cents = 8_100_000;           // R$ 81.000,00 — CONFIRMAR NO DIA
export const TETO_MEI_MENSAL_PROPORCIONAL: Cents = 675_000;
export const SALARIO_MINIMO: Cents = 151_800;             // R$ 1.518,00 — CONFIRMAR valor vigente
export const DAS_ISS: Cents = 500;  export const DAS_ICMS: Cents = 100;
// DAS = round(5% × SM) + ISS e/ou ICMS → SERVICOS 8090 | COMERCIO_INDUSTRIA 7690 | AMBOS 8190
export const SELIC_ANUAL_PADRAO = 0.15;                   // CONFIRMAR Copom vigente
export const PCT_POUPANCA_PADRAO = 0.10;
export const PRAZO_IMPUGNACAO_DIAS = 30;                  // CONFIRMAR no próprio auto
export const MATH_TOLERANCE: Cents = 5;
export const MAX_STEPS = 5;
export const MAX_BLOCKED_ATTEMPTS_PER_TOOL = 2;
export const MODEL_ID = "claude-haiku-4-5-20251001";
export const DEMO_NOW: ISODate = "2026-11-28";
```

### 7.2 Persona (`MeiProfile` do seed)

```json
{ "nome": "Rafael Souza", "nomeEmpresarial": "RAFAEL SOUZA INSTALACOES ELETRICAS",
  "cnpj": "48173629000160", "cnaePrincipal": "4321-5/00", "tipoAtividade": "SERVICOS",
  "dataAbertura": "2022-03-01", "optanteSimeiDesde": "2022-03-01", "bairro": "Botafogo",
  "municipio": "Rio de Janeiro", "uf": "RJ", "chavePix": "rafael.eletrica@pix.com.br" }
```

### 7.3 Documentos fictícios válidos (Módulo 11 conferido)

| Entidade | Documento |
|---|---|
| Rafael Souza (MEI) | CNPJ 48.173.629/0001-60 |
| Bar e Restaurante Sabor de Botafogo Ltda | CNPJ 37.291.584/0001-01 |
| Condomínio Edifício Mar Azul | CNPJ 60.384.715/0001-17 |
| Clínica Bem Estar Humaitá Ltda | CNPJ 29.506.173/0001-68 |
| Padaria Pão Carioca Ltda | CNPJ 71.834.026/0001-83 |
| Academia Movimento Flamengo Ltda | CNPJ 53.729.061/0001-50 |
| Construtora Atlântica Barra Ltda | CNPJ 84.610.295/0001-08 |
| Mariana Costa (PF) | CPF 318.475.926-19 |
| Exemplos clássicos de teste | CNPJ 11.222.333/0001-81 · CPF 529.982.247-25 · CNPJ alfanumérico 12.ABC.345/01DE-35 |

### 7.4 Seed de notas 2026 (soma exata = **R$ 64.000,00** = 7901 bps)

| id | data | tomador | doc | valor | vencimento | pago |
|---|---|---|---|---|---|---|
| s01 | 2026-01-15 | Condomínio Edifício Mar Azul | 60384715000117 | 6.200,00 | 2026-01-22 | ✔ |
| s02 | 2026-02-10 | Bar e Restaurante Sabor de Botafogo Ltda | 37291584000101 | 3.800,00 | 2026-02-17 | ✔ |
| s03 | 2026-03-05 | Clínica Bem Estar Humaitá Ltda | 29506173000168 | 7.500,00 | 2026-03-12 | ✔ |
| s04 | 2026-04-18 | Condomínio Edifício Mar Azul | 60384715000117 | 5.400,00 | 2026-04-25 | ✔ |
| s05 | 2026-05-22 | Mariana Costa | 31847592619 | 1.900,00 | 2026-05-29 | ✔ |
| s06 | 2026-06-09 | Padaria Pão Carioca Ltda | 71834026000183 | 4.700,00 | 2026-06-16 | ✔ |
| s07 | 2026-07-14 | Bar e Restaurante Sabor de Botafogo Ltda | 37291584000101 | 6.300,00 | 2026-07-21 | ✔ |
| s08 | 2026-08-03 | Clínica Bem Estar Humaitá Ltda | 29506173000168 | 8.200,00 | 2026-08-10 | ✔ |
| s09 | 2026-09-12 | Condomínio Edifício Mar Azul | 60384715000117 | 6.900,00 | 2026-09-19 | ✔ |
| s10 | 2026-10-07 | Padaria Pão Carioca Ltda | 71834026000183 | 5.600,00 | 2026-10-14 | ✔ |
| s11 | 2026-10-28 | Academia Movimento Flamengo Ltda | 53729061000150 | 4.300,00 | 2026-11-07 | ✘ (21 dias de atraso) |
| s12 | 2026-11-11 | Mariana Costa | 31847592619 | 3.200,00 | 2026-11-26 | ✘ (2 dias de atraso) |

Todas as notas do seed usam CNAE `4321-5/00`, `runId: null` e descrições curtas de serviço elétrico. O seed **não tem despesas**.

### 7.5 Cenários de 1 clique (`src/demo/scenarios.ts`)

**CASO_1_SOMA_AUTOCORRECAO** · `faultInjection: "MATH_DRIFT_FIRST_CALL"` · input texto:
```
ORÇAMENTO / RECIBO DE SERVIÇO Nº 0142 — Botafogo, 28/11/2026
Prestador: RAFAEL SOUZA INSTALACOES ELETRICAS — CNPJ 48.173.629/0001-60
Cliente: Bar e Restaurante Sabor de Botafogo Ltda — CNPJ 37.291.584/0001-01
Rua Voluntários da Pátria, Botafogo, Rio de Janeiro/RJ
1) Mão de obra — troca do quadro de distribuição ........ 1 x R$ 650,00 = R$ 650,00
2) Substituição de tomadas 20A ........................... 6 x R$ 50,00 = R$ 300,00
3) Disjuntores DIN e material elétrico .................... 1 x R$ 250,00 = R$ 250,00
   desc. pagamento à vista ................................................ - R$ 50,00
TOTAL A PAGAR: R$ 1.150,00
Serviço: instalação e manutenção elétrica em estabelecimento comercial.
```
Esperado: `COMPLETED` · `ESPELHO_NFSE` · valorServico 115000 · limite 7901 OK → 8043 ATENCAO · ≥1 BLOCKED (MathIntegrityGuard) · ≥1 RETRIED.

**CASO_2_DEFESA_ISS** · input texto:
```
PREFEITURA DA CIDADE DO RIO DE JANEIRO — SECRETARIA MUNICIPAL DE FAZENDA
NOTIFICAÇÃO DE LANÇAMENTO DE ISS Nº 2026/004417
Contribuinte: RAFAEL SOUZA INSTALACOES ELETRICAS — CNPJ 48.173.629/0001-60
Endereço: Centro, Rio de Janeiro/RJ
Fica V.Sa. notificada do lançamento do Imposto Sobre Serviços referente às competências
03/2026 a 08/2026, apurado sobre receita de serviços de instalação elétrica.
Base de cálculo: R$ 18.400,00 · Alíquota: 5% · Imposto: R$ 920,00 · Multa: R$ 184,00
Total devido: R$ 1.104,00
Data de ciência: 10/11/2026. Prazo para pagamento ou impugnação: 30 dias da ciência.
```
Esperado: `COMPLETED` · `PETICAO_ADMINISTRATIVA` · `notificacaoTipo: ISS_AVULSO_MEI` · valorContestado 110400 · dataLimite 2026-12-10 · diasRestantes 12 · `ledgerDelta: null`.

**CASO_3_VEDADA_TETO** · input texto:
```
Mensagem do cliente (WhatsApp): "Rafael, a Construtora Atlântica Barra Ltda
(CNPJ 84.610.295/0001-08) quer fechar com você o projeto elétrico completo e o laudo técnico
de engenharia, com ART, da obra na Barra da Tijuca. Valor fechado: R$ 15.000,00.
Consegue emitir a nota ainda essa semana?"
```
Esperado: `HARD_STOP` · `ALERTA_VEDACAO` · termos detectados ⊇ ["engenharia", "laudo técnico", "ART"] · `impactoTeto.pctBps` = 9753 (seed puro) ou 9895 (após o Caso 1), nível CRITICO · `ledgerDelta: null` (nada é registrado).

---

## 8. Definition of Done global (16h00)

- [ ] `npm run verify` (= `tsc --noEmit && vitest run && node scripts/spec-coverage.mjs`) verde no `main`.
- [ ] Os 3 botões de demo funcionam na URL da Vercel, no celular, em live **e** em replay.
- [ ] "Resetar Demo" restaura o seed (termômetro 79,01%, 6 clientes, 2 atrasados).
- [ ] O Audit Trail mostra PASS / BLOCKED / RETRIED com o guard nomeado.
- [ ] Os valores de `config/fiscal.ts` foram conferidos no dia (salário mínimo, Selic, teto).
- [ ] Rodapé de responsabilidade aparece em todos os entregáveis.
