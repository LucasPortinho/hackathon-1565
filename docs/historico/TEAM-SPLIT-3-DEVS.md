# TEAM-SPLIT — 3 Devs × 3 Claude Code em paralelo · Emprio

> Hackathon de 10h00 a 16h30 · entrega: repositório GitHub + URL da Vercel.
> Regra de ouro: **cada arquivo tem um único dono.** O contrato (`src/contracts/index.ts`) está congelado desde as 10h30.

---

## 1. Papéis

| Dev | Papel | Entrega central |
|---|---|---|
| **Dev 1** | Harness determinístico + motores financeiro, legal e CRM + testes + scaffold | `harness/`, `engines/`, `data/`, `config/`, `contracts/` |
| **Dev 2** | Loop agêntico Haiku + API route + cenários demo + replays + deploy | `agent/`, `demo/`, `app/api/`, `scripts/` (exceto `spec-coverage`) |
| **Dev 3** | PWA mobile-first + 4 telas + store + Audit Trail visual | `app/` (exceto `app/api/`), `components/`, `lib/`, `public/` |

## 2. Ownership exclusivo (o Git só vê conflito se esta tabela for violada)

| Caminho | Dono | Observação |
|---|---|---|
| `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.*`, `vitest.config.ts`, `.gitignore`, `CLAUDE.md` | Dev 1 | Depois das 10h30, dependência nova = pedir ao Dev 1 no chat |
| `src/contracts/**` | Dev 1 | FROZEN. Mudança = "CONTRACT CHANGE" no chat + OK dos 3 |
| `src/config/**`, `src/data/**`, `src/harness/**`, `src/engines/**` | Dev 1 | |
| `tests/harness/**`, `tests/engines/**`, `tests/fixtures.ts` | Dev 1 | Os outros só **acrescentam** exports em `fixtures.ts` |
| `scripts/spec-coverage.mjs` | Dev 1 | |
| `src/agent/**`, `src/demo/**`, `src/app/api/**` | Dev 2 | |
| `tests/agent/**`, `tests/api/**`, `tests/demo/**` | Dev 2 | |
| `scripts/record-replays.ts`, `scripts/smoke-live.ts`, `.env.example`, `vercel.json` (se houver) | Dev 2 | |
| `src/app/**` (exceto `api/`), `src/components/**`, `src/lib/**`, `src/app/globals.css`, `tailwind.config.*` | Dev 3 | |
| `public/**` (manifest, ícones, imagens de demo) | Dev 3 | Dev 2 pode pedir fotos de fixture |
| `tests/ui/**` | Dev 3 | |
| `docs/specs/**` | ninguém altera durante o build | Erros na spec → reportar no chat; Dev 1 decide e anota em `docs/specs/ERRATA.md` |
| `README.md` | Dev 1 (das 14h30 às 16h00) | |

**Git:** trunk-based no `main`. Commits pequenos, `git pull --rebase` antes de todo push, nunca `--force`. Mensagem: `feat(area): ... [T-X-001]`.

**Protocolo de chat (copiar e colar):**
- `READY: <módulo> — testes [IDs] verdes — commit <sha>`
- `BLOCKED: preciso de <x> de <dev> até <hora>`
- `CONTRACT CHANGE: <campo/tipo> — motivo — impacto em <devs>`

---

## 3. Cronograma

### Bloco 0 · 10h00–10h30 · Setup (ninguém escreve feature)

| Dev 1 | Dev 2 | Dev 3 |
|---|---|---|
| 10h00 `npx create-next-app@latest . --ts --tailwind --app --src-dir --eslint --import-alias "@/*" --use-npm` (a pasta `docs/` já existe) | Cria o repo no GitHub e convida os outros 2. Cria o projeto na Vercel ligado ao repo e configura `ANTHROPIC_API_KEY` | Esboça as 4 telas (papel/Figma rápido): bottom nav, cards, cores dos status |
| `npm i @anthropic-ai/sdk zod lucide-react qrcode.react` · `npm i -D vitest tsx` · `vitest.config.ts` (alias `@`) · scripts do TEST-PLAN §0.1 | Testa a chave: 1 chamada `claude-haiku-4-5-20251001` com 1 tool dummy (script local, não commitar a chave) | Prepara o ícone 512/192 e a paleta (emerald / amber / red / slate + 1 cor de marca) |
| Copia **literalmente** o doc 00 §5 → `src/contracts/index.ts` e o §7.1 → `src/config/fiscal.ts` | Rascunha os 3 replays roteirizados (`source:"scripted"`) a partir do doc 00 §7.5 | — |
| **10h20 push** com: stubs tipados de **todas** as funções do doc 00 §5.1 (`throw new Error("TODO")` ou um retorno placeholder tipado), `tests/fixtures.ts` e `CLAUDE.md` (§5) | 10h20 `git pull` | 10h20 `git pull` |
| 10h25 `scripts/spec-coverage.mjs` | | |

### Bloco 1 · 10h30–12h30 · Núcleo de cada camada

| Dev 1 | Dev 2 | Dev 3 |
|---|---|---|
| Validadores Módulo 11 + `toCents` → T-H-001..009 | **Até 10h50:** `src/demo/mocks/<ScenarioId>.json` = 3 `AgentRunResponse` completos (formato do doc 00 §5.2) + `route.ts` **stub** que devolve o mock pelo `scenarioId`. `READY` no chat | Shell: layout, header (logo, data de referência, QR Code no desktop, "Resetar Demo") e bottom nav de 4 abas |
| **Até 11h15:** `engines/treasury.ts` completo → T-F-* (a UI precisa dele) | `agent/tools.ts` (JSON Schema), `prompt.ts`, `fault.ts`, `anthropic.ts` (`AnthropicModelClient`) | `lib/seed.ts` + `lib/store.ts` → T-U-001..003 |
| Schemas zod + guards + `handleToolCall` + `isRunComplete` → T-H-010..044 | `agent/loop.ts` + `ReplayModelClient` → T-A-001..011 (ficam verdes quando o harness real chegar; até lá, rodar contra os stubs só para checar tipos) | Central: bandeja de 3 casos, input de texto, botão Fotografar (compressão Canvas 1000 px JPEG 0,7), loading |
| `finalizeRun` Caso 1 + Caso 3 → T-H-050, 054, 055 · `harness/trace.ts` → T-T-001..003 | `route.ts` real atrás de `if (process.env.EMPRIO_USE_MOCKS === "1")` → mock; senão → loop | Cards de entregável: `ESPELHO_NFSE`, `ALERTA_VEDACAO`, `PETICAO_ADMINISTRATIVA` (render + "Copiar"), timeline compacta animada |
| **12h15 READY harness** | | |

**12h30 · Integração 1 (15 min, os 3 juntos):** Dev 2 desliga os mocks, roda T-D-001..004 em replay e faz o **primeiro deploy de preview**. Dev 3 testa os 3 botões na URL de preview pelo celular.

### Bloco 2 · 12h30–14h30 · Fluxos completos

| Dev 1 | Dev 2 | Dev 3 |
|---|---|---|
| `engines/legal.ts` + `data/legal-basis.ts` → T-L-001..007, 010 (Caso 2 é P0) | Live dos 3 casos com o Haiku real; ajuste de prompt até o status esperado | Aba **Caixa & Selic** (termômetro, DAS, slider, gráfico SVG) usando `engines/treasury` |
| `engines/crm.ts` → T-C-001..007 | Fallback live→replay (timeout de 25 s, sem chave, erro de API) → T-R-001..004 | Aba **CRM**: lista, badges, modal de cobrança, "Abrir WhatsApp", "Marcar como pago" |
| Revisão do texto de `LEGAL_BASIS` e de `cnae-table` (FLOW-01 §7.6, FLOW-02 §5.2) | `scripts/record-replays.ts` → regrava os replays como `source:"recorded"` | Aba **Audit Trail**: placar, lista de runs e timeline com animação de 350 ms |
| `T-T-004`, T-H-051..053 | `scripts/smoke-live.ts`; input de imagem ponta a ponta | Toast de mudança de faixa do teto; selo live/replay |

**14h30 · Integração 2:** `npm run verify` + `npm run smoke:live` no `main` + deploy. Rodada completa da demo de 5 min no celular, cronometrada.

### Bloco 3 · 14h30–16h00 · Robustez e polimento (feature freeze às 15h30)

| Dev 1 | Dev 2 | Dev 3 |
|---|---|---|
| P1/P2 restantes: plano DAS (T-L-008/009), `AVISO_DESENQUADRAMENTO` se der tempo | Erros amigáveis da API; regravar replays **depois de cada mudança de harness**; logs de latência | Estados vazio/erro/loading; `prefers-reduced-motion`; layout a 360 px |
| Confere os valores do dia em `config/fiscal.ts` (salário mínimo, Selic, teto) e roda os testes | Variáveis de produção, domínio final e QR apontando para produção | `manifest.webmanifest` + ícones (instalável), meta theme-color |
| `README.md`: tese, arquitetura (diagrama do doc 00 §4), tabela de guards, como rodar e testar | Ensaia como operador da demo | Roda o checklist M-01..M-11 em Android e iOS |

### Bloco 4 · 16h00–16h30 · Deploy e pitch
- 16h00 deploy de produção (Dev 2) → M-01..M-11 na URL final (Dev 3 + Dev 1, dois celulares).
- 16h10 dois ensaios do pitch de 5 min (doc 00 §2), com cronômetro.
- 16h25 entrega: link do GitHub + URL da Vercel + QR. **Nenhum commit depois das 16h20.**

---

## 4. Pontos de dependência (e como ninguém fica bloqueado)

| Quem precisa | De quê | Até | Desbloqueio provisório |
|---|---|---|---|
| Dev 2, Dev 3 | Tipos do contrato | 10h20 | — (prioridade máxima do Dev 1) |
| Dev 2 | Assinaturas do harness | 10h20 | Stubs tipados do Dev 1 |
| Dev 3 | Respostas da API | 10h50 | Mocks JSON + route stub do Dev 2 |
| Dev 3 | `engines/treasury`, `engines/crm` | 11h15 / 13h30 | Usar os valores fixos da tabela do FLOW-03 §7 / FLOW-04 §4.2 até lá |
| Dev 2 | Harness real | 12h15 | Testes T-A escritos e compilando contra os stubs |
| Todos | Replays gravados | 14h00 | Replays roteirizados (`source:"scripted"`) |

---

## 5. `CLAUDE.md` da raiz (Dev 1 cria às 10h20; vale para as 3 instâncias)

```md
# Emprio — regras para o Claude Code
- Specs em docs/specs/. Contratos: docs/specs/00-PRODUCT-ARCHITECTURE.md §5 → src/contracts/index.ts (FROZEN).
- Antes de editar, confirme que o arquivo é do seu dev em docs/specs/TEAM-SPLIT-3-DEVS.md §2. Nunca edite fora do seu ownership.
- Dinheiro em centavos inteiros (Cents). Proibido new Date() em src/harness, src/engines, src/config. `now` sempre por parâmetro.
- harness/engines/config/contracts não importam React, Next nem APIs do browser.
- Modelo único: claude-haiku-4-5-20251001. MAX_STEPS = 5.
- Todo teste começa com o ID da spec: it("[T-H-010] ...").
- Pronto = npm run typecheck + vitest da sua área + npm run spec:coverage -- --area X, todos verdes (TEST-PLAN §0.3).
- Spec parece errada? Pare e pergunte ao humano. Não mude o teste nem o contrato.
- Sem dependências novas sem pedir ao Dev 1.
```

---

## 6. Sub-prompts prontos (cada dev cola na própria sessão do Claude Code)

### 6.1 Dev 1 — Harness + Motores + Testes

```text
Você é o Dev 1 do projeto Emprio (hackathon, prazo duro). Seu papel: Harness determinístico + motores financeiro, legal e CRM + testes + scaffold.

LEIA ANTES DE QUALQUER CÓDIGO, nesta ordem:
1. docs/specs/00-PRODUCT-ARCHITECTURE.md (tudo, principalmente §3, §4.2, §5, §5.1, §7)
2. docs/specs/flows/FLOW-01-INGESTAO-E-NOTACARIOCA.md §4.1, §4.2, §7
3. docs/specs/flows/FLOW-03-TESOURARIA-TETO-SELIC.md §5
4. docs/specs/flows/FLOW-02-DEFESA-ADMINISTRATIVA-ISS.md §5
5. docs/specs/flows/FLOW-04-CRM-COBRANCA-E-AUDIT-TRAIL.md §4, §6.1
6. docs/specs/TEST-PLAN.md §0, §1–§6
7. docs/specs/TEAM-SPLIT-3-DEVS.md §2, §3, §5

SEU OWNERSHIP (só edite isto): package.json, lockfile, tsconfig, next.config, vitest.config.ts, .gitignore, CLAUDE.md, README.md (a partir das 14h30), src/contracts/**, src/config/**, src/data/**, src/harness/**, src/engines/**, tests/harness/**, tests/engines/**, tests/fixtures.ts, scripts/spec-coverage.mjs.

TAREFAS EM ORDEM (faça push ao fim de cada uma):
A. [até 10h20] Scaffold Next.js (App Router, TS, Tailwind, src/) na raiz do repo, que já contém docs/. Instale @anthropic-ai/sdk zod lucide-react qrcode.react e, como dev, vitest e tsx. Crie os scripts do TEST-PLAN §0.1 e o vitest.config.ts com o alias @. Copie LITERALMENTE o doc 00 §5 para src/contracts/index.ts e o §7.1 para src/config/fiscal.ts. Crie stubs tipados de TODAS as funções do doc 00 §5.1 que são suas (harness/index.ts, harness/trace.ts, harness/validators, engines/treasury.ts, engines/crm.ts). Crie tests/fixtures.ts (PROFILE, SEED_NOTAS, SEED_LEDGER, NOW, CASO1_TEXT, CASO2_TEXT, CASO3_TEXT, C1_OK, C2_OK, ctx()) e o CLAUDE.md do TEAM-SPLIT §5. Rode typecheck e faça push.
B. scripts/spec-coverage.mjs conforme TEST-PLAN §0.2.
C. harness/validators → T-H-001..009.
D. [até 11h15] engines/treasury.ts → T-F-001..018. Avise no chat: "READY: treasury".
E. harness/schemas.ts (zod) + guards + handleToolCall + isRunComplete → T-H-010..044.
F. finalizeRun (espelho, alerta de vedação, NEEDS_REVIEW) + engines/espelho.ts + harness/trace.ts (decisionToEvents, finalEvents) → T-H-050, 054, 055, T-T-001..003. [até 12h15] "READY: harness".
G. engines/legal.ts + data/legal-basis.ts → T-L-001..007, 010.
H. engines/crm.ts → T-C-001..007. "READY: crm".
I. P1/P2: T-H-051..053, T-T-004, T-L-008/009, AVISO_DESENQUADRAMENTO (opcional).
J. [14h30+] Conferir os valores de config/fiscal.ts e escrever o README.

REGRAS:
- Funções puras, `now` por parâmetro, dinheiro em centavos inteiros, comparações de limite só com inteiros. Nada de React, Next ou browser no seu código.
- O Haiku nunca decide: toda regra vem das tabelas e fórmulas da spec. Copie strings de templates e mensagens EXATAMENTE como na spec.
- Sem overengineering: nada de classes desnecessárias, DI ou framework. Arquivos pequenos.
- Definition of Done de cada tarefa = TEST-PLAN §0.3. Mostre o output resumido do vitest antes de dizer "pronto".
- Se um valor esperado da spec não bater com a sua implementação, re-leia a fórmula. Se ainda assim divergir, PARE e me pergunte. Não altere o teste nem o contrato.
Comece pela tarefa A agora.
```

### 6.2 Dev 2 — Loop agêntico + API + Demo

```text
Você é o Dev 2 do projeto Emprio (hackathon, prazo duro). Seu papel: loop agêntico com claude-haiku-4-5-20251001 (Tool Use, MAX_STEPS=5), API route, cenários de demo, replays, Chaos Mode e deploy na Vercel.

LEIA ANTES DE QUALQUER CÓDIGO, nesta ordem:
1. docs/specs/00-PRODUCT-ARCHITECTURE.md (tudo, principalmente §1.2, §4, §5, §5.1, §5.2, §7.5)
2. docs/specs/flows/FLOW-01-INGESTAO-E-NOTACARIOCA.md (tudo; §4, §5, §5.1, §6 são seus)
3. docs/specs/flows/FLOW-02-DEFESA-ADMINISTRATIVA-ISS.md §4
4. docs/specs/flows/FLOW-04-CRM-COBRANCA-E-AUDIT-TRAIL.md §5, §6.1
5. docs/specs/TEST-PLAN.md §0, §7, §8, §10
6. docs/specs/TEAM-SPLIT-3-DEVS.md §2, §3, §4

SEU OWNERSHIP (só edite isto): src/agent/**, src/demo/**, src/app/api/**, tests/agent/**, tests/api/**, tests/demo/**, scripts/record-replays.ts, scripts/smoke-live.ts, .env.example. Pode ACRESCENTAR exports em tests/fixtures.ts. O harness (src/harness/**) é do Dev 1: consuma só as assinaturas do doc 00 §5.1.

TAREFAS EM ORDEM (faça push ao fim de cada uma):
A. [até 10h50] src/demo/scenarios.ts com os 3 cenários (textos EXATOS do doc 00 §7.5, scenarioId, faultInjection do Caso 1 = "MATH_DRIFT_FIRST_CALL"). src/demo/mocks/<ScenarioId>.json com 3 AgentRunResponse completos e coerentes com os valores esperados (formato do doc 00 §5.2). src/app/api/agent/route.ts STUB que devolve o mock pelo scenarioId. Avise "READY: mocks" no chat (o Dev 3 depende disto).
B. src/demo/replays/<ScenarioId>.json roteirizados (source "scripted"): respostas do modelo com os tool_use que reproduzem os casos (Caso 1: extract correto, porque o chaos corrompe; depois extract, audit e sync. Caso 2: extract, audit COM citação "LC 123/2006", audit limpo. Caso 3: extract, audit com 4321-5/00).
C. src/agent/tools.ts (JSON Schema das 3 tools, campos idênticos ao contrato), prompt.ts (FLOW-01 §5.1), fault.ts (FLOW-01 §6), anthropic.ts (AnthropicModelClient com @anthropic-ai/sdk, temperature 0, max_tokens 1500).
D. src/agent/loop.ts (runAgent + ReplayModelClient) exatamente como o FLOW-01 §4: tool_choice forçado no step 1, término por isRunComplete, HARD_STOP encerra sem nova chamada, tool_use múltiplo no mesmo turno, eventos AGENT_PLAN/TOOL_CALL/FAULT_INJECTED/ERROR emitidos por você e o restante via harness.decisionToEvents/finalEvents, metrics. Testes T-A-001..011 (ficam verdes quando o harness real do Dev 1 chegar, por volta de 12h15).
E. route.ts real: valida o body com zod (400), escolhe o ModelClient por mode, timeout de 25 s no live, fallback para replay quando houver scenarioId (fallbackReason), `export const runtime = "nodejs"` e `export const maxDuration = 60`. Mantenha os mocks atrás de EMPRIO_USE_MOCKS=1. Testes T-R-001..004, T-D-001..005.
F. [12h30] Integração: desligar mocks, verify verde, deploy de preview e mandar a URL no chat.
G. Live dos 3 casos com o Haiku real. Ajuste SÓ o prompt e as descrições das tools até bater o status esperado. scripts/record-replays.ts (só sobrescreve se o status bater) e scripts/smoke-live.ts (TEST-PLAN §10).
H. Input de imagem ponta a ponta (bloco image base64 + caption). Erros amigáveis. Deploy de produção às 16h00.

REGRAS:
- Modelo ÚNICO: claude-haiku-4-5-20251001. Nunca coloque a API key no client nem em arquivo commitado.
- O loop não valida nada por conta própria: toda decisão é do harness.handleToolCall. Você só orquestra.
- Chaos Mode só na 1ª extract do run e com o histórico do assistant reescrito (T-A-004). Precisa ficar transparente no trace.
- Injete `now` e `clock` (testabilidade). Nada de chamadas de rede nos testes do vitest.
- Definition of Done de cada tarefa = TEST-PLAN §0.3. Mostre o output resumido do vitest antes de dizer "pronto".
- Divergência entre a spec e o comportamento do harness: PARE e me pergunte. Não altere o contrato nem os arquivos do Dev 1.
Comece pela tarefa A agora.
```

### 6.3 Dev 3 — PWA Mobile-First + 4 Telas + Audit Trail

```text
Você é o Dev 3 do projeto Emprio (hackathon, prazo duro). Seu papel: PWA mobile-first em Next.js App Router + Tailwind + lucide-react, com 4 abas (Central, Caixa & Selic, CRM, Audit Trail), store em localStorage e animação do Audit Trail. Os jurados vão abrir no celular via QR Code.

LEIA ANTES DE QUALQUER CÓDIGO, nesta ordem:
1. docs/specs/00-PRODUCT-ARCHITECTURE.md §1.2, §1.3, §2 (roteiro do pitch), §5 (contratos), §5.1 (o que você consome), §5.2, §7
2. docs/specs/flows/FLOW-04-CRM-COBRANCA-E-AUDIT-TRAIL.md (tudo; §4, §6.2 e §7 são seus)
3. docs/specs/flows/FLOW-03-TESOURARIA-TETO-SELIC.md §4, §6
4. docs/specs/flows/FLOW-01-INGESTAO-E-NOTACARIOCA.md §3, §7.8, §7.9 (o que os cards exibem)
5. docs/specs/flows/FLOW-02-DEFESA-ADMINISTRATIVA-ISS.md §4 passo 5, §5.4
6. docs/specs/TEST-PLAN.md §0, §9 (T-U-* e o checklist M-*)
7. docs/specs/TEAM-SPLIT-3-DEVS.md §2, §3, §4

SEU OWNERSHIP (só edite isto): src/app/** (EXCETO src/app/api/**), src/components/**, src/lib/**, src/app/globals.css, tailwind config, public/**, tests/ui/**. Pode ACRESCENTAR exports em tests/fixtures.ts. Consuma engines/treasury e engines/crm (Dev 1) e POST /api/agent (Dev 2) só pelas assinaturas do contrato.

TAREFAS EM ORDEM (faça push ao fim de cada uma):
A. Shell: layout mobile-first (max-w-md centralizado no desktop), header com logo "Emprio", "Data de referência: 28/11/2026", QR Code (qrcode.react) da URL atual visível só em telas ≥ md, botão "Resetar Demo" com confirmação. Bottom nav fixa com 4 abas (ícones lucide). Leitura do localStorage só em useEffect, com skeleton antes.
B. src/lib/seed.ts + src/lib/store.ts (FLOW-04 §7) com funções puras + hook useEmprio. Testes T-U-001..006.
C. Aba Central: bandeja "Casos Reais do Rio — 1 clique" com os 3 botões (POST /api/agent com scenarioId, mode "live", profile e ledger do store; o Caso 1 manda faultInjection se settings.chaosCaso1). Textarea "Descreva o serviço ou cole a notificação…" e botão "Fotografar Nota / Notificação" (input file accept="image/*" capture="environment"; compressão Canvas para lado maior ≤ 1000 px, JPEG 0,7). Botões desabilitados durante o run; loading "Haiku lendo o documento…". Até 12h30 use os mocks do Dev 2 (route stub).
D. Cards de entregável por deliverable.kind: ESPELHO_NFSE (selo "Nota Carioca · Padrão Nacional", badge "Emissão obrigatória (PJ)"/"facultativa (PF)", itens, total, observações), PETICAO_ADMINISTRATIVA (badge de prazo, vermelho se ≤ 5 dias, seções colapsáveis Fatos/Direito/Pedidos/Anexos, "Como protocolar"), ALERTA_VEDACAO (card vermelho "Emissão bloqueada", termos, impacto no teto, 3 alternativas), PLANO_REGULARIZACAO_DAS e REGISTRO_DESPESA (simples). Botão "Copiar Peça Oficial" (navigator.clipboard com textoCopiavel e feedback "Copiado!"). Rodapé de responsabilidade. Timeline compacta animada abaixo do card. Selo live/replay.
E. Aba Caixa & Selic (FLOW-03 §6): termômetro com marcadores em 80/95%, cores por level, faturado/disponível/projeção, mensagem; card DAS; slider de 0–30% e input Selic; resultado e gráfico de área em SVG puro a partir de serie. Toast quando limitAfter.level ≠ limitBefore.level depois de um run.
F. Aba CRM (FLOW-04 §4): lista a partir de aggregateClients (atrasados no topo, badges Recorrente/Novo, LTV, em aberto, dias de atraso). Modal "Gerar cobrança WhatsApp" (texto editável, Copiar, Abrir WhatsApp via waLink) e "Marcar como pago".
G. Aba Audit Trail (FLOW-04 §6.2): placar agregado, lista de runs, timeline com ícones e cores por status, guard em badge mono, +Xs, "ver detalhes" com JSON colapsado, animação de 350 ms por evento (respeite prefers-reduced-motion).
H. PWA: public/manifest.webmanifest (name "Emprio — A Enter do MEI Carioca", display standalone, theme_color), ícones 192/512, metadata no layout. Estados vazio/erro ("Sem conexão" e mensagem do errorMessage). Checklist M-01..M-11 no celular.

REGRAS:
- Não faça cálculo financeiro nem regra de negócio na UI: chame engines/treasury e engines/crm. Até eles chegarem, use os valores fixos das tabelas da spec (FLOW-03 §7, FLOW-04 §4.2).
- Formate moeda com Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}) a partir de centavos (/100) e porcentagem com formatBps.
- Visual limpo, cards com bordas suaves, alvos de toque ≥ 44 px, legível a 360 px. Sem bibliotecas de UI ou de gráfico novas.
- applyRunToState deve ser idempotente (clique duplo não registra duas vezes).
- Definition of Done de cada tarefa = TEST-PLAN §0.3 (para telas, também o item M-* correspondente conferido no navegador com DevTools em 375 px). Mostre o output do vitest antes de dizer "pronto".
- Spec ambígua sobre visual: decida pelo mais simples e siga. Spec ambígua sobre dados ou contrato: PARE e me pergunte.
Comece pela tarefa A agora.
```
