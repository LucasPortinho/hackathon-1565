# FLOW-04 — CRM Anti-Calote, Cobrança WhatsApp, Audit Trail, Store e Replay

> Contratos: doc 00 §5 (`ClienteCrm`, `AuditEvent`, `AgentRunResponse`), §5.1, §7.4 (seed). Testes: T-C-*, T-T-*, T-U-*, T-R-*.

## 1. Contexto

Este fluxo fecha o ciclo da linha de montagem:
- **CRM**: cada nota validada pelo Harness alimenta a carteira de clientes, com dedup por documento. Não há cadastro manual.
- **Anti-calote**: para nota vencida, a mensagem de cobrança sai com o tom proporcional ao atraso e um link `wa.me`.
- **Audit Trail**: a timeline que prova para a banca técnica que nenhuma saída do Haiku chegou ao usuário sem validação.
- **Store e Replay**: a persistência local e o modo de demonstração offline.

## 2. Atores
MEI, jurado, `engines/crm.ts` e `harness/trace.ts` (Dev 1), `lib/store.ts` e as abas CRM e Audit (Dev 3), `ReplayModelClient`, `scripts/record-replays.ts` e a rota (Dev 2).

## 3. Pré-condições
- O store está inicializado (seed §7.4 do doc 00 no 1º acesso ou depois de "Resetar Demo").
- `settings.now = DEMO_NOW ("2026-11-28")`, exibido no header como "Data de referência: 28/11/2026".

## 4. CRM e Cobrança

### 4.1 Passo a passo
1. `applyRunToState` anexa `ledgerDelta.addNotas` ao ledger.
2. A aba CRM chama `aggregateClients(ledger.notas, now)` a cada render (é puro e barato).
3. O usuário toca num cliente `ATRASADO` → "Gerar cobrança WhatsApp" → `buildWhatsappCobranca` → modal com o texto (editável), o botão "Copiar" e o botão "Abrir WhatsApp" (`waLink`).
4. "Marcar como pago" → `store.markPaid(notaId)` → o cliente sai de `ATRASADO`.

### 4.2 `aggregateClients(notas, now)` — regras
- `key = tomadorDoc ?? "nome:" + normalizeName(tomadorNome)`, onde `normalizeName` = minúsculas, sem acentos, espaços colapsados e trim.
- `nome` = nome da nota mais recente; `doc` e `tipo` da nota mais recente.
- `qtdNotas`, `ltv = Σ valor`, `ultimaNota = max(dataEmissao)`; `badge = qtdNotas ≥ 2 ? "Recorrente" : "Novo"`.
- `emAberto = Σ valor` das notas `!pago`; `maiorAtrasoDias = max(0, diffDias(now, vencimento))` sobre as notas `!pago`.
- `status`: alguma `!pago` com atraso > 0 → `ATRASADO`; alguma `!pago` sem atraso → `A_VENCER`; nenhuma → `EM_DIA`.
- **Ordenação:** `ATRASADO` primeiro (por `maiorAtrasoDias` desc), depois o resto por `ltv` desc; empate desfeito por `nome` asc.

**Resultado esperado com o seed (now 2026-11-28):**

| # | cliente | qtd | ltv | badge | emAberto | atraso | status |
|---|---|---|---|---|---|---|---|
| 1 | Academia Movimento Flamengo Ltda | 1 | 430000 | Novo | 430000 | 21 | ATRASADO |
| 2 | Mariana Costa | 2 | 510000 | Recorrente | 320000 | 2 | ATRASADO |
| 3 | Condomínio Edifício Mar Azul | 3 | 1850000 | Recorrente | 0 | 0 | EM_DIA |
| 4 | Clínica Bem Estar Humaitá Ltda | 2 | 1570000 | Recorrente | 0 | 0 | EM_DIA |
| 5 | Padaria Pão Carioca Ltda | 2 | 1030000 | Recorrente | 0 | 0 | EM_DIA |
| 6 | Bar e Restaurante Sabor de Botafogo Ltda | 2 | 1010000 | Recorrente | 0 | 0 | EM_DIA |

**Depois do Caso 1:** Sabor de Botafogo passa a qtd 3, ltv 1125000, emAberto 115000, status `A_VENCER` (vencimento 2026-12-05) e posição 5, à frente da Padaria. **Continuam sendo 6 clientes: houve dedup pelo CNPJ.**

### 4.3 `buildWhatsappCobranca({ cliente, nota, profile, now })`
- `nota` = a nota `!pago` **mais antiga** do cliente (a UI escolhe e passa).
- `dias = max(0, diffDias(now, nota.vencimento))`
- `tom`: `dias ≤ 7` → `LEMBRETE`; `8..30` → `COBRANCA_FORMAL`; `> 30` → `NOTIFICACAO_EXTRAJUDICIAL`
- `saudacao` = PF → primeiro nome; PJ/DESCONHECIDO → nome completo.
- `waLink = "https://wa.me/?text=" + encodeURIComponent(texto)`

Templates (strings exatas; `{valor}` em BRL, datas `dd/mm/aaaa`, `{cnpjFmt}` formatado):

```
LEMBRETE:
Olá, {saudacao}! Tudo bem? Aqui é o {profile.nome}. Passando para lembrar do pagamento de {valor} referente a "{nota.descricao}", com vencimento em {venc}. Se já pagou, por favor desconsidere. Chave PIX: {profile.chavePix}. Obrigado!

COBRANCA_FORMAL:
Prezado(a) {cliente.nome}, consta em aberto o pagamento de {valor} referente a "{nota.descricao}", vencido em {venc} ({dias} dias de atraso). Solicito a regularização em até 5 dias úteis pela chave PIX {profile.chavePix}. Fico à disposição para combinarmos a melhor forma. Atenciosamente, {profile.nome} — {profile.nomeEmpresarial} (CNPJ {cnpjFmt}).

NOTIFICACAO_EXTRAJUDICIAL:
NOTIFICAÇÃO EXTRAJUDICIAL — {cliente.nome}: consta em aberto o valor de {valor} referente a "{nota.descricao}", vencido em {venc} ({dias} dias). Não havendo pagamento ou contato em até 10 dias, o débito poderá ser encaminhado a protesto e às medidas de cobrança cabíveis. PIX: {profile.chavePix}. {profile.nome} — {profile.nomeEmpresarial} (CNPJ {cnpjFmt}).
```

Seed: Academia (21 dias) → `COBRANCA_FORMAL`, com o texto contendo `R$ 4.300,00`, `07/11/2026` e `21 dias de atraso`. Mariana (2 dias) → `LEMBRETE`, com a saudação `Olá, Mariana!`.

## 5. Replay e gravação

- `src/demo/replays/<ScenarioId>.json`:
  ```json
  { "scenarioId": "CASO_1_SOMA_AUTOCORRECAO", "source": "scripted" | "recorded",
    "recordedAt": "2026-11-28T13:40:00-03:00", "model": "claude-haiku-4-5-20251001",
    "faultInjection": "MATH_DRIFT_FIRST_CALL" | null,
    "responses": [ AnthropicMessageLike, ... ] }
  ```
- **10h30–11h00:** Dev 2 escreve os 3 replays à mão (`source: "scripted"`), com os `tool_use` exatos das fixtures. Eles destravam a UI e os testes T-D.
- **Depois que o live funcionar:** `npx tsx scripts/record-replays.ts` roda os 3 cenários live com seed + `DEMO_NOW`, salva as respostas reais (`source: "recorded"`) e **só sobrescreve o arquivo se o run terminar com o status esperado** (doc 00 §7.5).
- `ReplayModelClient` ignora os params e devolve `responses[n++]`. Se acabarem as respostas, lança `REPLAY_EXHAUSTED` → status `ERROR`.
- No replay o caminho é idêntico ao live: chaos, Harness, finalize e trace. A única diferença é a origem das respostas do modelo.
- A UI mostra o selo `REPLAY · gravado` ou `REPLAY · roteiro` e, se `fallbackReason` vier preenchido, o tooltip "Live indisponível: {motivo}".

## 6. Audit Trail

### 6.1 Geração (`harness/trace.ts`, Dev 1)

| Evento | Emissor | status | title (exemplo) |
|---|---|---|---|
| `AGENT_PLAN` | loop | INFO | 1ª linha do texto do Haiku (≤ 60) |
| `TOOL_CALL` | loop | INFO | `Haiku → extrair documento` / `→ auditar enquadramento` / `→ registrar no caixa` |
| `FAULT_INJECTED` | loop | INFO | `🧪 Chaos: +R$ 50,00 no item 1` |
| `HARNESS_BLOCK` | harness | BLOCKED | `MathIntegrityGuard: soma R$ 1.200,00 ≠ R$ 1.150,00` (1 evento por guard reprovado) |
| `SELF_CORRECTION` | harness | RETRIED | `Haiku corrigiu após bloqueio (tentativa 2)` (PASS de uma ferramenta que teve BLOCKED antes no mesmo run) |
| `HARNESS_PASS` | harness | PASS | títulos curtos dos guards aprovados unidos por ` · `, ex.: `Soma ok · CNPJ válido (Módulo 11) · Sem citação` |
| `HARD_STOP` | harness | BLOCKED | `MeiLegalBoundaryGuard: atividade vedada ao MEI` |
| `LIMIT_CHECK` | harness (`finalEvents`) | PASS/INFO | `Teto: 79,01% → 80,43% (ATENÇÃO)` |
| `FINAL` | harness (`finalEvents`) | PASS (COMPLETED) / BLOCKED (HARD_STOP) / INFO (resto) | `Espelho NFS-e gerado` · `Petição gerada` · `Emissão bloqueada` · `Revisão humana necessária` |
| `ERROR` | loop | INFO | mensagem da exceção (sem stack) |

Regras:
- `seq` é estritamente crescente a partir de 0; `id = runId + "-" + seq`.
- `tsMs` = `clock() − início`, monotônico não decrescente.
- `metrics.blocks` = nº de `HARNESS_BLOCK`; `metrics.selfCorrections` = nº de `SELF_CORRECTION`; `metrics.toolCalls` = nº de `TOOL_CALL`; `metrics.modelCalls` = chamadas ao `ModelClient`.

### 6.2 UI — aba "Audit Trail" (Dev 3)
- **Placar** (somando todos os `runs` do store): `Chamadas de ferramenta` · `Bloqueios` · `Autocorreções` · `Hard stops` · `Saídas aceitas sem validação: 0` (verdadeiro por construção, já que todo PASS passa por um guard).
- **Lista de runs** (mais recente no topo): selo de status, caso, modo (live/replay), latência e nº de chamadas ao modelo. Ao expandir, aparece a timeline vertical.
- **Timeline:** ícone e cor por status: PASS `CheckCircle2` emerald, BLOCKED `ShieldAlert` red, RETRIED `RotateCcw` amber, INFO `Circle` slate. `FAULT_INJECTED` usa `FlaskConical` purple. Cada item mostra `title`, o `guard` em badge mono, `+{tsMs/1000}s` e "ver detalhes" (JSON de `details`, colapsado).
- **Animação:** quando um run novo chega, os eventos aparecem um a um a cada 350 ms (`prefers-reduced-motion` → sem animação). A **Central** mostra a mesma timeline em versão compacta, logo abaixo do card do entregável.

## 7. Store (`lib/store.ts`, Dev 3)

```ts
interface EmprioState {
  version: 1;
  profile: MeiProfile;
  ledger: LedgerSnapshot;
  runs: AgentRunResponse[];        // máx. 20, mais recente primeiro
  appliedRunIds: string[];
  settings: { pctPoupanca: number; selicAnual: number; chaosCaso1: boolean; now: ISODate };
}
// localStorage key: "emprio:v1"
loadState(): EmprioState        // ausente, JSON inválido ou version ≠ 1 → buildSeedState()
saveState(s): void
buildSeedState(): EmprioState   // doc 00 §7.2 + §7.4; settings {0.10, 0.15, true, DEMO_NOW}
applyRunToState(s, run): EmprioState   // idempotente por runId; aplica ledgerDelta se houver; corta runs em 20
markPaid(s, notaId): EmprioState
resetDemo(): EmprioState        // = buildSeedState() + saveState
```
- Leitura do `localStorage` **só** em `useEffect`, para evitar erro de hidratação. Até lá, renderiza um skeleton.
- Funções puras (`applyRunToState`, `markPaid`, `buildSeedState`) testáveis sem DOM.

## 8. Casos de teste

| ID | Cenário | Assert |
|---|---|---|
| T-C-001 | `aggregateClients(seed)` | tabela §4.2 (ordem, ltv, badge e status) |
| T-C-002 | seed + nota do Caso 1 | ainda 6 clientes; Sabor qtd 3, ltv 1125000, A_VENCER |
| T-C-003 | nota sem doc com nome com acento/caixa diferente | dedup por nome normalizado |
| T-C-004 | cobrança Academia | `COBRANCA_FORMAL`; contém "R$ 4.300,00", "07/11/2026", "21 dias de atraso" e o CNPJ formatado |
| T-C-005 | cobrança Mariana | `LEMBRETE`; começa com "Olá, Mariana!" |
| T-C-006 | atraso de 31 dias | `NOTIFICACAO_EXTRAJUDICIAL` |
| T-C-007 | waLink | começa com `https://wa.me/?text=` e `decodeURIComponent` devolve o texto |
| T-T-001 | `decisionToEvents` BLOCKED com 2 guards | 2 eventos HARNESS_BLOCK, seq consecutivos |
| T-T-002 | PASS com `previouslyBlocked` | SELF_CORRECTION (RETRIED) seguido de HARNESS_PASS |
| T-T-003 | `finalEvents` de COMPLETED com receita | LIMIT_CHECK com `crossed: true` + FINAL PASS |
| T-U-001 | `applyRunToState` duas vezes com o mesmo run | ledger com +1 nota só |
| T-U-002 | `loadState` com JSON corrompido | seed |
| T-U-003 | `buildSeedState` | Σ notas = 6400000; 12 notas; 2 não pagas |
| T-U-004 | `markPaid("s11")` | Academia vira EM_DIA |
| T-R-001 | ReplayModelClient esgotado | status ERROR, `errorMessage` contém REPLAY_EXHAUSTED |

## 9. Critérios de aceite
- [ ] O CRM nunca duplica um cliente com o mesmo CNPJ.
- [ ] O botão "Abrir WhatsApp" funciona no celular (abre o app com o texto).
- [ ] O Audit Trail mostra os 3 status (PASS, BLOCKED, RETRIED) depois dos 3 casos de demo.
- [ ] "Resetar Demo" volta o placar a zero e o CRM ao estado do seed.
