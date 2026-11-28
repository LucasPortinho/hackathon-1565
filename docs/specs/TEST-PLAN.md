# TEST-PLAN — Matriz de Testes Orientada aos Agentes · Emprio

> Toda asserção usa `now = "2026-11-28"`, o profile e o seed do doc 00 §7, e `SELIC = 0.15`, salvo indicação.
> Valores monetários em **centavos** (`Cents`). `reais(x)` = entrada do modelo em reais.
> **Prioridade:** `P0` = obrigatório para a demo · `P1` = deve ter · `P2` = se sobrar tempo.

---

## 0. Como cada instância do Claude Code roda e valida

### 0.1 Ferramentas (instaladas no scaffold das 10h00, Dev 1)
- `vitest` (node environment), `typescript`, `tsx` e `zod`.
- Scripts do `package.json`:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:area": "vitest run --reporter=dot",
    "spec:coverage": "node scripts/spec-coverage.mjs",
    "verify": "npm run typecheck && npm run test && npm run spec:coverage -- --priority P0",
    "smoke:live": "tsx scripts/smoke-live.ts",
    "record:replays": "tsx scripts/record-replays.ts"
  }
}
```

### 0.2 Convenção obrigatória
- **O nome de cada teste começa com o ID entre colchetes:** `it("[T-H-010] bloqueia soma divergente", ...)`.
- Os arquivos ficam em `tests/<area>/<modulo>.test.ts`: `harness/`, `engines/`, `agent/`, `api/`, `demo/`, `ui/`.
- Fixtures compartilhadas ficam em `tests/fixtures.ts` (Dev 1 cria às 10h30): `PROFILE`, `SEED_NOTAS`, `SEED_LEDGER`, `NOW`, `CASO1_TEXT`, `CASO2_TEXT`, `CASO3_TEXT`, `ctx(stateOverrides?)`. **Qualquer dev pode só ACRESCENTAR exports a esse arquivo**, nunca alterar os existentes.
- `scripts/spec-coverage.mjs` (Dev 1) lê este arquivo, extrai os IDs `T-[A-Z]-\d{3}` com a sua prioridade, faz grep por `[ID]` em `tests/**` e falha (exit 1) se faltar algum da prioridade pedida. Flags: `--priority P0|P1|P2` e `--area H|F|L|C|T|A|R|D|U`.

### 0.3 Definition of Done de QUALQUER tarefa (o agente só declara "pronto" depois disto)
1. `npm run typecheck` sem erros.
2. `npx vitest run tests/<sua-area>` verde. Cole o resumo do output na resposta.
3. `npm run spec:coverage -- --area <letra>` sem nenhum ID P0 faltando.
4. Nenhum arquivo fora do seu ownership foi alterado (`git status`). Exceção: acréscimos em `tests/fixtures.ts`.
5. Commit: `feat(<area>): <o quê> [T-X-001,T-X-002]` e `git pull --rebase && git push`.
6. **Se um teste da spec parecer errado, não altere o teste nem o contrato.** Pare, descreva a divergência e peça confirmação ao humano.

### 0.4 Checkpoints de integração (todos os devs)
| Hora | Comando | Quem |
|---|---|---|
| 12h30 | `npm run verify` no `main` + deploy de preview | Dev 2 |
| 14h30 | `npm run verify` + `npm run smoke:live` | Dev 2 |
| 15h30 | Feature freeze: `npm run verify` + checklist manual §9 no celular | todos |
| 16h00 | Deploy de produção + checklist §9 completo na URL final | Dev 2 + Dev 3 |

---

## 1. Harness — validadores (`tests/harness/validators.test.ts`) · Dev 1

| ID | P | GIVEN | WHEN | THEN |
|---|---|---|---|---|
| T-H-001 | P0 | `"11222333000181"` | `validateCnpj` | `true` |
| T-H-002 | P0 | `"11222333000182"` | `validateCnpj` | `false` |
| T-H-003 | P1 | `"12ABC34501DE35"` / `"12ABC34501DE36"` | `validateCnpj` | `true` / `false` |
| T-H-004 | P0 | `"00000000000000"`, `"11111111111111"` | `validateCnpj` | `false`, `false` |
| T-H-005 | P0 | `"52998224725"` / `"52998224726"` | `validateCpf` | `true` / `false` |
| T-H-006 | P0 | `"11111111111"` | `validateCpf` | `false` |
| T-H-007 | P0 | `"37.291.584/0001-01"`, `"318.475.926-19"`, `"123"` | `classifyDoc` | `{tipo:"CNPJ",normalized:"37291584000101",valid:true}`, `{tipo:"CPF",normalized:"31847592619",valid:true}`, `null` |
| T-H-008 | P0 | os 8 documentos do doc 00 §7.3 | `classifyDoc(...).valid` | todos `true` |
| T-H-009 | P0 | `1150`, `0.1+0.2`, `-50`, `19.999` | `toCents` | `115000`, `30`, `-5000`, `2000` |

## 2. Harness — guards (`tests/harness/guards.test.ts`) · Dev 1

Base para todos: `extract(over)` = input válido do Caso 1:
```ts
const C1_OK: ExtractionInput = {
  caso: "NOTA_SERVICO_RECEITA", contraparte_nome: "Bar e Restaurante Sabor de Botafogo Ltda",
  contraparte_doc: "37.291.584/0001-01", descricao_fatos: "Troca do quadro de distribuição, 6 tomadas e material elétrico no bar.",
  bairro_rj: "Botafogo",
  itens: [
    { descricao: "Mão de obra — troca do quadro", quantidade: 1, valor_unitario: 650, valor_total_item: 650 },
    { descricao: "Substituição de tomadas 20A", quantidade: 6, valor_unitario: 50, valor_total_item: 300 },
    { descricao: "Disjuntores e material", quantidade: 1, valor_unitario: 250, valor_total_item: 250 },
    { descricao: "Desconto à vista", quantidade: 1, valor_unitario: -50, valor_total_item: -50 } ],
  valor_total: 1150, data_documento: "2026-11-28", numero_auto_ou_guia: "0142",
  tributo_cobrado: null, competencias: null, base_calculo: null, aliquota: null,
  data_ciencia: null, data_vencimento: null, confianca_leitura: 0.92 };
```

| ID | P | GIVEN | WHEN | THEN |
|---|---|---|---|---|
| T-H-010 | P0 | `C1_OK` sem o item de desconto | `handleToolCall("classify_and_extract_document", …)` | `status:"BLOCKED"`, `isError:true`, guard `MathIntegrityGuard` com code `MATH_SUM`; `toolResultContent` contém `"R$ 1.200,00"`, `"R$ 1.150,00"` e `"R$ 50,00"`; `nextState.blockedAttempts.classify_and_extract_document === 1`; `nextState.extraction === null` |
| T-H-011 | P0 | `C1_OK` | idem | `PASS`; `nextState.extraction.valorTotal === 115000`; `contraparteDoc === "37291584000101"`; `caso` gravado no state |
| T-H-012 | P0 | `valor_total: 1150.05` / `1150.06` | idem | `PASS` / `BLOCKED MATH_SUM` (tolerância 5¢) |
| T-H-013 | P1 | item 2 com `valor_total_item: 350` e `valor_total: 1200` | idem | `BLOCKED` com code `MATH_ITEM`, feedback cita `Item 2` |
| T-H-014 | P0 | input do Caso 2 (§5) / o mesmo com o item Imposto = 900 e total 1084 | idem | `PASS` / `BLOCKED MATH_TAX` |
| T-H-015 | P2 | `itens: []`, `valor_total: 500` | idem | `PASS` com note "sem itens" |
| T-H-016 | P0 | `C1_OK` sem `caso` / tool `"delete_everything"` | idem | `BLOCKED SchemaGuard` / `BLOCKED` com code `UNKNOWN_TOOL` |
| T-H-017 | P0 | `contraparte_doc: "37.291.584/0001-02"` | idem | `BLOCKED CpfCnpjModulo11Guard` com code `DOC_DV` |
| T-H-018 | P1 | `contraparte_doc: null` | idem | `PASS` com note; `contraparteDocTipo === null` |
| T-H-020 | P0 | state com extraction do `C1_OK`; audit `{cnae_sugerido:"4321-5/00", descricao_atividade:"Instalação e manutenção elétrica em estabelecimento comercial", notificacao_tipo:null, argumento_fatos:null}` | `handleToolCall("audit_rio_fiscal_compliance", …)` | `PASS`; `nextState.audit.enquadramento === "PERMITIDO"`; `audit.cnae.itemLc116 === "7.02"` |
| T-H-021 | P0 | mesma extraction; `cnae_sugerido:"7112-0/00"` | idem | `HARD_STOP` com code `MEI_VEDADO_CNAE`; `nextState.hardStop` preenchido |
| T-H-022 | P0 | `cnae_sugerido:"9999-9/99"`, descrição neutra | idem | `BLOCKED` com code `CNAE_DESCONHECIDO`; feedback contém `"4321-5/00"` |
| T-H-023 | P0 | rawInputText = `CASO3_TEXT`; extraction do Caso 3 (valor 15000, Construtora, CNPJ 84610295000108); `cnae_sugerido:"4321-5/00"` | idem | `HARD_STOP` com code `MEI_VEDADO_TERMO`; `details.termos` ⊇ `["engenharia","laudo tecnico","ART"]` |
| T-H-024 | P1 | descrição `"instalação na parte elétrica da galeria de arte"` com cnae 4321-5/00 | idem | `PASS` (não confunde `arte`/`parte` com `ART`) |
| T-H-025 | P1 | descrição `"LAUDO TÉCNICO de Engenharia"` | idem | `HARD_STOP` (normaliza acentos e caixa) |
| T-H-026 | P0 | extraction de notificação (Caso 2); audit `{cnae_sugerido:null, notificacao_tipo:"ISS_AVULSO_MEI", argumento_fatos:"O MEI recebeu cobrança de ISS sobre serviços já tributados no DAS mensal."}` | idem | `PASS`; `enquadramento:"NAO_APLICAVEL"`; o boundary guard não roda |
| T-H-030 | P0 | `descricao_fatos` = `"ISS já pago conforme LC 123/2006"` / `"ver art. 18-A"` / `"leitura do medidor e troca de disjuntor"` | extract | `BLOCKED CITATION_IN_FACTS` / `BLOCKED` / `PASS` |
| T-H-040 | P0 | state vazio | audit | `BLOCKED ORDER_EXTRACT_FIRST` |
| T-H-041 | P0 | extraction de receita, sem audit | sync | `BLOCKED ORDER_AUDIT_FIRST` |
| T-H-042 | P0 | extraction + audit do Caso 1; sync `{acao:"REGISTRAR_RECEITA", valor_total:1200, contraparte_nome:"…", contraparte_doc:"37291584000101", vencimento_dias:7}` | sync | `BLOCKED SYNC_VALUE_MISMATCH`; com `valor_total:1150` → `PASS` e `isRunComplete === true` |
| T-H-043 | P1 | extraction de notificação | sync | `BLOCKED SYNC_NOT_ALLOWED` |
| T-H-044 | P0 | — | `isRunComplete` | receita: false sem sync e true com os 3; despesa: true com extract + sync; notificação: true com extract + audit; hardStop: true |

## 3. Harness — entregáveis (`tests/harness/finalize.test.ts`) · Dev 1

| ID | P | GIVEN | WHEN | THEN |
|---|---|---|---|---|
| T-H-050 | P0 | state completo do Caso 1, ledger = seed | `finalizeRun` | `status:"COMPLETED"`; `deliverable.kind:"ESPELHO_NFSE"`; `espelho.valorServico 115000`; `issDestacado 0`; `emissaoObrigatoria true`; `localPrestacao.codigoIbge "3304557"`; `observacoes[0]` = OBS_SIMEI; `ledgerDelta.addNotas.length 1` com `vencimento "2026-12-05"`; `limitBefore.pctBps 7901` e `level "OK"`; `limitAfter.pctBps 8043` e `level "ATENCAO"`; `textoCopiavel` contém `"R$ 1.150,00"` e `"48.173.629/0001-60"` |
| T-H-051 | P1 | Caso 1 com tomador CPF `31847592619` | `finalizeRun` | `emissaoObrigatoria false`; `observacoes` contém OBS_PF |
| T-H-052 | P1 | Caso 1 com `contraparte_doc null` | `finalizeRun` | `observacoes` contém OBS_DOC; `tomador.tipo "DESCONHECIDO"` |
| T-H-053 | P2 | despesa (insumos R$ 300, fornecedor CNPJ 11222333000181) + sync `REGISTRAR_DESPESA` | `finalizeRun` | `REGISTRO_DESPESA`; `addDespesas.length 1`; `limitAfter` deep-equal a `limitBefore` |
| T-H-054 | P0 | HARD_STOP do Caso 3, ledger = seed / seed + nota do Caso 1 | `finalizeRun` | `status "HARD_STOP"`; `ALERTA_VEDACAO`; `impactoTeto.pctBps` 9753 / 9895, `level "CRITICO"`; 3 `alternativas`; `ledgerDelta null` |
| T-H-055 | P0 | `blockedAttempts.classify = 3` | `finalizeRun` | `status "NEEDS_REVIEW"`; `deliverable null` |

## 4. Motor financeiro (`tests/engines/treasury.test.ts`) · Dev 1
Base: `computeLimitStatus({ acumulado, ano: 2026, dataAbertura: "2022-03-01", now: "2026-11-28" })`

| ID | P | GIVEN `acumulado` | THEN |
|---|---|---|---|
| T-F-001 | P0 | 6400000 | `pctBps 7901`, `OK`, `saldo 1700000`, `projecaoAnual 6981818`, `projecaoLevel OK`, `teto 8100000` |
| T-F-002 | P0 | 6480000 | `pctBps 8000`, `ATENCAO` |
| T-F-003 | P0 | 6479999 | `OK` |
| T-F-004 | P0 | 7695000 | `pctBps 9500`, `CRITICO` |
| T-F-005 | P0 | 8100000 | `CRITICO`, `saldo 0` |
| T-F-006 | P0 | 8100001 | `EXCEDIDO_ATE_20` |
| T-F-007 | P1 | 9720000 / 9720001 | `EXCEDIDO_ATE_20` / `EXCEDIDO_ACIMA_20` |
| T-F-008 | P1 | 3240000 com `dataAbertura "2026-07-15"` | `teto 4050000`, `pctBps 8000`, `ATENCAO`, `projecaoAnual 3888000` |
| T-F-009 | P0 | 6515000 | `pctBps 8043`, `ATENCAO`; `mensagem` começa com `"Atenção: 80,43% do teto MEI"` |
| T-F-010 | P0 | 7900000 / 8015000 | `9753 CRITICO` / `9895 CRITICO` |
| T-F-011 | P0 | `dasMensal("SERVICOS"|"COMERCIO_INDUSTRIA"|"AMBOS")` | `8605` / `8205` / `8705` (SM 2026 = R$ 1.621) |
| T-F-012 | P0 | `aporteSugerido({acumulado:6400000, now, pctPoupanca:0.10, tipo:"SERVICOS"})` | `66787` |
| T-F-013 | P0 | `simulateSelic({aporteMensal:10000, meses:12, selicAnual:0.15})` | `totalInvestido 120000`, `saldoBruto 129542`, `saldoLiquido 127571`, `rendimentoLiquido 7571` |
| T-F-014 | P1 | `{10000, 6, 0.15}` | `60000 / 62509 / 61944 / 1944` |
| T-F-015 | P0 | `{66272, 12, 0.15}` | `795264 / 858500 / 845437 / 50173` |
| T-F-016 | P1 | resultado de T-F-013 | `serie.length 12`; `serie[11].saldoBruto === saldoBruto`; série estritamente crescente |
| T-F-017 | P0 | `formatBps(8043)`, `formatBps(7901)` | `"80,43%"`, `"79,01%"` |
| T-F-018 | P0 | `computeAnnualRevenue(SEED_LEDGER, 2026)` | `6400000` |

## 5. Motor legal (`tests/engines/legal.test.ts`) · Dev 1
Base Caso 2 (extract):
```ts
const C2_OK: ExtractionInput = {
  caso: "NOTIFICACAO_DEFESA_FISCAL", contraparte_nome: "Prefeitura da Cidade do Rio de Janeiro - SMF",
  contraparte_doc: null, descricao_fatos: "Notificação de lançamento de ISS sobre serviços de instalação elétrica de 03/2026 a 08/2026.",
  bairro_rj: "Centro",
  itens: [ { descricao: "Imposto (ISS)", quantidade: 1, valor_unitario: 920, valor_total_item: 920 },
           { descricao: "Multa", quantidade: 1, valor_unitario: 184, valor_total_item: 184 } ],
  valor_total: 1104, data_documento: "2026-11-10", numero_auto_ou_guia: "2026/004417",
  tributo_cobrado: "ISS", competencias: ["2026-03","2026-04","2026-05","2026-06","2026-07","2026-08"],
  base_calculo: 18400, aliquota: 0.05, data_ciencia: "2026-11-10", data_vencimento: null, confianca_leitura: 0.95 };
```

| ID | P | GIVEN | WHEN | THEN |
|---|---|---|---|---|
| T-L-001 | P0 | `C2_OK` normalizado, profile seed | `classificarNotificacao` | `"ISS_AVULSO_MEI"` |
| T-L-002 | P1 | competências `["2021-05","2021-06"]` | idem | `"OUTRO"` |
| T-L-003 | P1 | audit com `notificacao_tipo:"DAS_EM_ATRASO"` para `C2_OK` | `handleToolCall(audit)` | `PASS`; `nextState.audit.notificacaoTipo === "ISS_AVULSO_MEI"`; `guardResults` contém um note de override |
| T-L-004 | P0 | `C2_OK` | `finalizeRun` | `peticao.prazo` = `{dataCiencia:"2026-11-10", dataLimite:"2026-12-10", diasRestantes:12}` |
| T-L-005 | P1 | `data_ciencia:"2026-10-01"` | `finalizeRun` | `diasRestantes === -28`; `deliverable` ainda é PETICAO |
| T-L-006 | P0 | `C2_OK` + audit do T-H-026 | `finalizeRun` | `status COMPLETED`; `kind PETICAO_ADMINISTRATIVA`; `doDireito.map(d=>d.id)` = `["LB_SIMEI_ISS_FIXO","LB_SIMPLES_ISS_UNIFICADO","LB_TRATAMENTO_DIFERENCIADO","LB_SUSPENSAO","LB_RESTITUICAO","LB_AMPLA_DEFESA"]`; `valorContestado 110400`; `dosPedidos.length 4`; `numeroAuto "2026/004417"`; `ledgerDelta null`; `textoCopiavel` contém `"03/2026 a 08/2026"`, `"48.173.629/0001-60"` e `"28 de novembro de 2026"` |
| T-L-007 | P0 | audit com `argumento_fatos:"Cobrança indevida, pois o ISS é pago no DAS conforme LC 123/2006."` | `handleToolCall(audit)` | `BLOCKED CITATION_IN_FACTS` |
| T-L-008 | P1 | `planoDas({competencias:["2026-08"], tipo:"SERVICOS", now})` | — | `valorOriginal 8605, multa 1721, juros 187, totalEstimado 10513` |
| T-L-009 | P1 | `["2026-08","2026-09"]` | — | `valorOriginal 17210, multa 2828, juros 273, totalEstimado 20311` |
| T-L-010 | P0 | `textoCopiavel` de T-L-006 | extrair `/(LC|CF\/88|CTN|Lei)[^()\n]*?art\.[^()\n]*/g` | cada match começa por alguma `citacao` de `LEGAL_BASIS` ou está dentro de OBS_SIMEI |

## 6. CRM e trace (`tests/engines/crm.test.ts`, `tests/harness/trace.test.ts`) · Dev 1

| ID | P | GIVEN | WHEN | THEN |
|---|---|---|---|---|
| T-C-001 | P0 | `SEED_NOTAS` | `aggregateClients(_, NOW)` | 6 clientes na ordem e com os valores da tabela do FLOW-04 §4.2 |
| T-C-002 | P0 | seed + nota do Caso 1 (115000, doc 37291584000101, venc 2026-12-05, !pago) | idem | 6 clientes; Sabor: `qtdNotas 3`, `ltv 1125000`, `status "A_VENCER"`, índice 4 |
| T-C-003 | P1 | 2 notas sem doc: `"José da Silva"` e `"jose  da silva "` | idem | 1 cliente, `qtdNotas 2` |
| T-C-004 | P0 | Academia + nota s11 | `buildWhatsappCobranca` | `tom "COBRANCA_FORMAL"`; texto contém `"R$ 4.300,00"`, `"07/11/2026"`, `"21 dias de atraso"` e `"48.173.629/0001-60"` |
| T-C-005 | P0 | Mariana + nota s12 | idem | `tom "LEMBRETE"`; o texto começa com `"Olá, Mariana!"` |
| T-C-006 | P1 | nota vencida em 2026-10-28 | idem | `"NOTIFICACAO_EXTRAJUDICIAL"` (31 dias) |
| T-C-007 | P0 | resultado de T-C-004 | — | `waLink.startsWith("https://wa.me/?text=")` e `decodeURIComponent(waLink.split("text=")[1]) === texto` |
| T-T-001 | P0 | decision BLOCKED com 2 guards reprovados, `seqStart 3` | `decisionToEvents` | 2 eventos `HARNESS_BLOCK` com `status BLOCKED`, seq 3 e 4, ids `${runId}-3` e `${runId}-4` |
| T-T-002 | P0 | decision PASS, `previouslyBlocked:true` | idem | `[SELF_CORRECTION(RETRIED), HARNESS_PASS(PASS)]` |
| T-T-003 | P0 | resultado de T-H-050 | `finalEvents` | `[LIMIT_CHECK{status PASS, details.crossed true, title "Teto: 79,01% → 80,43% (ATENÇÃO)"}, FINAL{status PASS}]` |
| T-T-004 | P1 | resultado de T-H-054 | `finalEvents` | `LIMIT_CHECK.details.simulated === true`; `FINAL.status === "BLOCKED"` |

## 7. Loop agêntico com modelo mockado (`tests/agent/loop.test.ts`) · Dev 2
Helper: `scripted(responses)` = `ReplayModelClient` que também registra os `params` recebidos. Cada resposta é `{content:[{type:"text",text:"…"},{type:"tool_use",id:"tu_n",name,input}], stop_reason:"tool_use", usage:{input_tokens:100,output_tokens:50}}`.

| ID | P | GIVEN (respostas do modelo) | WHEN | THEN |
|---|---|---|---|---|
| T-A-001 | P0 | [extract `C1_OK` sem desconto] → [extract `C1_OK`] → [audit 4321-5/00] → [sync 1150] | `runAgent(req Caso 1, seed, faultInjection null)` | `COMPLETED`; `metrics.modelCalls 4`, `blocks 1`, `selfCorrections 1`; `deliverable.kind ESPELHO_NFSE`; `ledgerDelta.limitAfter.pctBps 8043`; os params da 2ª chamada contêm um `tool_result` com `is_error:true` cujo conteúdo inclui `"R$ 1.200,00"` |
| T-A-002 | P0 | 3× extract sem desconto | idem | `NEEDS_REVIEW`; `modelCalls 3`; `deliverable null` |
| T-A-003 | P0 | [extract Caso 3] → [audit 4321-5/00] | `runAgent(req Caso 3)` | `HARD_STOP`; `modelCalls 2` (sem 3ª chamada); `ALERTA_VEDACAO`; `ledgerDelta null`; o trace contém `HARD_STOP` com guard `MeiLegalBoundaryGuard` |
| T-A-004 | P0 | [extract `C1_OK` correto] → [extract `C1_OK`] → [audit] → [sync] com `faultInjection:"MATH_DRIFT_FIRST_CALL"` | idem | `COMPLETED`; ordem do trace no step 1: `TOOL_CALL, FAULT_INJECTED, HARNESS_BLOCK`; na 2ª chamada, `params.messages` tem o bloco assistant `tool_use` com `itens[0].valor_total_item === 700`; o chaos **não** é aplicado na 2ª extract |
| T-A-005 | P0 | [extract `C2_OK`] → [audit com "LC 123/2006"] → [audit limpo] | `runAgent(req Caso 2)` | `COMPLETED`; `modelCalls 3`; `PETICAO_ADMINISTRATIVA`; `selfCorrections 1` |
| T-A-006 | P1 | 6× extract `C1_OK` válido (sem nunca chamar audit) | idem | `NEEDS_REVIEW`; `modelCalls 5` (MAX_STEPS) |
| T-A-007 | P0 | T-A-001 | inspecionar params | chamada 1: `tool_choice {type:"tool",name:"classify_and_extract_document"}`; chamada 2: `{type:"auto"}`; `model === "claude-haiku-4-5-20251001"`; `temperature 0` |
| T-A-008 | P1 | resposta 1 com 2 tool_use: [extract sem desconto, audit] | idem | o 2º `tool_result` tem `is_error:true` e o texto "Corrija a ferramenta anterior primeiro."; `blockedAttempts.audit === 0` |
| T-A-009 | P1 | `TOOLS` (JSON Schema) e os schemas zod | comparar | os nomes das 3 tools batem; o `required` de cada JSON Schema é igual às chaves do zod |
| T-A-010 | P1 | resposta com `stop_reason:"end_turn"` sem tool_use depois da extract | idem | `NEEDS_REVIEW` |
| T-A-011 | P0 | qualquer run | — | `trace[i].seq === i`; `tsMs` não decrescente; contagens de `metrics` batem com o trace |

## 8. API e demo (`tests/api/route.test.ts`, `tests/demo/scenarios.test.ts`) · Dev 2

| ID | P | GIVEN | WHEN | THEN |
|---|---|---|---|---|
| T-R-001 | P1 | ReplayModelClient com 1 resposta, e o run precisa de 2 | `runAgent` | `ERROR`; `errorMessage` contém `REPLAY_EXHAUSTED` |
| T-R-002 | P0 | body `{}` | `POST(Request)` (import direto do handler) | HTTP 400 |
| T-R-003 | P0 | `mode:"live"`, `scenarioId:"CASO_2_DEFESA_ISS"`, `ANTHROPIC_API_KEY` ausente | `POST` | 200; `mode "replay"`; `fallbackReason` definido; `status COMPLETED` |
| T-R-004 | P0 | `mode:"replay"` sem `scenarioId` | `POST` | HTTP 400 |
| T-D-001 | P0 | Caso 1 em replay, seed, `faultInjection` do arquivo | `POST` | `COMPLETED`; `ESPELHO_NFSE`; `limitBefore.level OK` → `limitAfter.level ATENCAO`, pctBps 8043; o trace contém ≥ 1 `BLOCKED` e ≥ 1 `RETRIED` |
| T-D-002 | P0 | Caso 2 em replay, seed | `POST` | `COMPLETED`; `PETICAO_ADMINISTRATIVA`; `prazo.diasRestantes 12`; `ledgerDelta null`; ≥ 1 `RETRIED` (o roteiro inclui um audit com citação) |
| T-D-003 | P0 | Caso 3 em replay, seed | `POST` | `HARD_STOP`; `impactoTeto.pctBps 9753` |
| T-D-004 | P0 | ledger = seed + `addNotas` do T-D-001 | Caso 3 em replay | `impactoTeto.pctBps 9895` |
| T-D-005 | P1 | `CASO*_TEXT` de `tests/fixtures.ts` | comparar com `src/demo/scenarios.ts` | strings idênticas às do doc 00 §7.5 |

## 9. UI e store (`tests/ui/store.test.ts`) · Dev 3, mais o checklist manual

| ID | P | GIVEN | WHEN | THEN |
|---|---|---|---|---|
| T-U-001 | P0 | seed + run do T-D-001 | `applyRunToState` 2× | `ledger.notas.length === 13`; `runs.length === 1`; `appliedRunIds` sem duplicata |
| T-U-002 | P0 | `localStorage["emprio:v1"] = "{corrupt"` (mock de Storage) | `loadState` | igual a `buildSeedState()` |
| T-U-003 | P0 | — | `buildSeedState()` | 12 notas; Σ valor `6400000`; 2 com `pago:false`; profile do doc 00 §7.2; `settings.now "2026-11-28"` |
| T-U-004 | P1 | seed | `markPaid(s, "s11")` → `aggregateClients` | Academia `status "EM_DIA"` |
| T-U-005 | P1 | 25 runs aplicados | `applyRunToState` | `runs.length === 20`, o mais recente primeiro |
| T-U-006 | P1 | run HARD_STOP (`ledgerDelta null`) | `applyRunToState` | ledger inalterado; o run entra em `runs` |

### Checklist manual (M-*) · executar às 15h30 e às 16h00 na URL da Vercel

| ID | Dispositivo | Passos | Esperado |
|---|---|---|---|
| M-01 | Desktop | Abrir a URL | QR Code visível no header; data de referência 28/11/2026 |
| M-02 | Celular (Android Chrome **e** iOS Safari) | Escanear o QR | O app abre em ≤ 3 s; 4 abas no bottom nav; nada quebra a 360 px |
| M-03 | Celular | Caso 1 | Timeline anima: FAULT_INJECTED → BLOCKED → RETRIED → PASS; espelho aparece; o termômetro (aba Caixa) mostra 80,43% âmbar; toast de mudança de faixa |
| M-04 | Celular | Caso 2 | Petição com badge "12 dias"; "Copiar Peça Oficial" copia (colar no app de notas para conferir) |
| M-05 | Celular | Caso 3 | Card vermelho "Emissão bloqueada"; impacto 98,95% (após o C1); 3 alternativas; nada novo no CRM |
| M-06 | Celular | CRM → Academia → Gerar cobrança → Abrir WhatsApp | O WhatsApp abre com o texto formal |
| M-07 | Celular | Caixa → slider em 20% | O saldo líquido muda na hora; o gráfico redesenha |
| M-08 | Celular | Audit Trail | Placar com bloqueios ≥ 2, autocorreções ≥ 2, hard stops 1 |
| M-09 | Celular | Resetar Demo | 79,01%; 6 clientes; placar zerado |
| M-10 | Celular | Central → Fotografar → foto de um recibo real | Request < 1,5 MB; o run termina (qualquer status válido) em < 25 s |
| M-11 | Desktop | DevTools → Offline → Caso 1 | Não é possível (a API está offline): a UI mostra o erro "Sem conexão" sem travar. (O fallback de replay é do servidor e cobre falha da Anthropic, não do client.) |

---

## 10. Smoke live (`scripts/smoke-live.ts`, Dev 2)
Roda os 3 cenários com `mode:"live"`, seed e `DEMO_NOW`, chamando `runAgent` com `AnthropicModelClient`. Para cada um, imprime `status`, `modelCalls`, `blocks`, `selfCorrections` e `latencyMs`, e sai com exit 1 se o status divergir do esperado no doc 00 §7.5. Rodar às 14h30 e às 16h00. Não faz parte do `npm test` (custa tokens e depende de rede).
