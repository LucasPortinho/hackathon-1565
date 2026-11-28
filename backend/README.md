# Emprio — backend

Fastify + TypeScript + LangGraph (agente) + Drizzle (PostgreSQL / Neon).

## Rodar

```bash
cp .env.example .env          # DATABASE_URL (Neon ou pglite:./.data) e ANTHROPIC_API_KEY
npm install
npm run db:setup              # migra o banco e faz seed idempotente
npm run dev                   # http://localhost:3333
npm run verify                # typecheck + testes (PGlite em memória)
```

## Camadas

```
routes/        mapa de URLs → controller
controllers/   valida entrada (zod) e chama um service
services/      regra de negócio (config, ledger, tesouraria, CRM, runs, demo)
repositories/  SQL via Drizzle, sem regra
db/            schema, cliente (Neon ou PGlite), migrações e seed
engines/       cálculos puros (teto, DAS, Selic, petição, CRM) — recebem params e now
harness/       guards determinísticos do agente (o modelo propõe, o Harness decide)
agent/         grafo LangGraph (model → tools → finalize) e clientes de modelo
defaults/      valores iniciais que viram linhas no banco (não são lidos em runtime)
```

## Regras editáveis (sem redeploy)

Tudo que é regra mora no banco. Cada run carrega um **snapshot** das regras e grava o `rulesHash` no run, então dá para saber com qual configuração cada decisão foi tomada.

| O que | Onde mudar |
|---|---|
| Teto, salário mínimo, DAS, prazo, tolerância, passos, modelo, timeout | `PUT /api/config/parameters/:nome` |
| Prompt do sistema e descrição de cada tool | `PUT /api/config/prompts/system`, `PUT /api/config/prompts/tools/:tool` |
| CNAEs permitidos e vedados | `PUT /api/config/cnaes/:cnae` (CNAE com `/`: use `%2F`), `DELETE` |
| Termos vedados | `PUT /api/config/restricted-terms/:term` `{active}` |
| Fundamentos legais e ordem na petição | `PUT /api/config/legal-basis/:id`, `PUT /api/config/peticao-iss-fundamentos` |
| Pct. poupança, Selic, Chaos, data de referência | `PUT /api/settings` |

Exemplo: trocar o teto e ver o efeito na hora:

```bash
curl -X PUT localhost:3333/api/config/parameters/tetoMeiAnual -H 'content-type: application/json' -d '{"value": 8100000}'
```

Parâmetros inválidos são rejeitados (400). Ver tudo: `GET /api/config`.

## Endpoints

| Método | Rota | Função |
|---|---|---|
| POST | `/api/chat` | assistente (ver abaixo) |
| POST | `/api/agent` | roda o agente (`mode` live/replay, `scenarioId`, `input`) |
| GET | `/api/scenarios` | os 3 casos da demo |
| GET | `/api/runs`, `/api/runs/:id` | histórico e Audit Trail de cada run |
| POST | `/api/runs/:id/confirm` | registra a nota ou despesa da análise (`{permitirDuplicata?}`) |
| GET | `/api/audit/summary` | placar do Audit Trail |
| GET | `/api/ledger?ano=` | notas e despesas |
| POST | `/api/ledger/notas/:id/pagar` | marca nota como paga |
| GET | `/api/treasury/limit`, `/das`, `/aporte`, `/selic` | tesouraria (aceita `?now=`) |
| GET | `/api/crm/clients`, `/api/crm/clients/:key/cobranca` | carteira e cobrança WhatsApp |
| GET/PUT | `/api/profile` | perfil do MEI |
| GET/PUT | `/api/settings` | configurações |
| POST | `/api/demo/reset` | volta notas, perfil e settings ao seed (não mexe nas regras) |
| GET | `/api/config` | todas as regras e o hash |

## Chat

`POST /api/chat` com `{mensagem, anexo?, historico?, now?}`. O contrato está em `src/chat/contract.ts`.

- **Documento ou pedido de registro** (foto, texto de documento, "emite uma nota de 450…") vai ao pipeline de documento: `status: "DOCUMENTO"`, texto montado pelo código, `documento` com cartões e conferência, e `acoesPropostas` para confirmar.
- **Pergunta** vai ao loop com Haiku e 12 ferramentas (`src/chat/tools/`). O modelo responde por `responder` com `{{f:ID}}` (fato), `{{s:ID}}` (citação) e `{{k:ID}}` (trecho conferido); o código insere o texto.
- `status`: `OK`, `RESERVA` (a resposta foi reprovada 3 vezes; mostra só o que foi consultado), `FORA_DO_ESCOPO`.
- O servidor não guarda a conversa. O `historico` dá contexto, mas número do histórico não vale como evidência.

### O que o harness do chat barra
Número digitado ou por extenso · citação digitada · referência inexistente · parágrafo sem evidência · afirmar que registrou, enviou ou pagou · responder sem consultar o que a pergunta exige · concluir sobre MEI quando a base diz "indisponível" · tratar assunto do MEI como fora do escopo. O código anexa o aviso de fonte secundária ou controversa, corrige premissa falsa sobre o teto e mascara CPF.

**O que não barra:** uma afirmação qualitativa errada, sem número, que cite uma fonte verdadeira; e um fato verdadeiro usado no lugar errado. Não diga "sem alucinação".

### Fontes
Base datada em `src/knowledge/kb.ts` (busca por termos e vigência, sem banco vetorial). Ao vivo: BCB (Selic), BrasilAPI e CNPJá (CNPJ), IBGE (CNAE). Só vão para essas APIs o CNPJ informado pela pessoa e códigos. As URLs `emprio.local` são motores internos: a interface não deve virar link.

## Eval

```bash
npm run eval -- --modo=emprio   --model=claude-haiku-5-5 --reps=3
npm run eval -- --modo=baseline --model=claude-haiku-5-5 --reps=3
npm run eval -- --modo=emprio --ids=P1,A1
```
30 casos em `eval/casos.ts`; usa banco em memória, gasta a chave. Gabarito **não validado por contador** e tirado da mesma base do produto.

## Segurança
- Escritas de config, perfil, settings e `POST /api/demo/reset` exigem `x-admin-token` igual a `ADMIN_TOKEN`. Sem a variável, ficam desligadas.
- `CORS_ORIGINS` lista as origens aceitas. `/api/chat` e `/api/agent` têm limite por IP e por dia (**por instância**: configure também o limite de gasto no console da Anthropic).
- A fila de confirmação também vale por instância.

## Deploy (Vercel, não testado)
Projeto com *Root Directory* `backend` (`api/index.ts`, `vercel.json`). Variáveis: `DATABASE_URL` (Postgres; PGlite não roda lá), `ANTHROPIC_API_KEY`, `ADMIN_TOKEN`, `CORS_ORIGINS` (URL do frontend), `TRUST_PROXY=1`. Rode `npm run db:setup` uma vez contra o banco antes. Em outro host Node: `npm ci --omit=dev && npm start`.

## Banco já existente
O seed não sobrescreve valores gravados. Banco criado antes de 28/11 à tarde continua com o modelo antigo e Selic 15%: atualize por `PUT /api/config/parameters/modelId`, `.../selicAnualPadrao` e `PUT /api/settings`.

## Confirmação

`POST /api/agent` **não registra nada**. Quando há nota ou despesa, a resposta vem com `confirmacao: "PENDENTE"` e o `ledgerDelta` é só uma prévia. O registro acontece em `POST /api/runs/:id/confirm`:

| Resposta | Quando |
|---|---|
| 200 `{runId, confirmacao, jaConfirmado, limite}` | registrado; repetir não duplica (`jaConfirmado: true`) |
| 409 `POSSIBLE_DUPLICATE` | já há registro com mesmo cliente, valor e data. Para registrar mesmo assim: `{"permitirDuplicata": true}` |
| 409 `NOTHING_TO_CONFIRM` | petição, bloqueio ou run sem sucesso |
| 404 | run inexistente |

`possivelDuplicata` na resposta de `/api/agent` permite avisar antes do clique. "Agora não" é simplesmente não confirmar.

## Replay

O replay (explícito ou como reserva do live) e o Chaos Mode do cenário só valem quando a entrada é o **texto do próprio cenário**; espaços e quebras de linha podem variar. Texto diferente ou foto: `mode: "replay"` responde 400 `REPLAY_INPUT_MISMATCH`, e uma falha no live não usa resposta gravada.

## Neon

Crie um projeto no Neon, copie a connection string para `DATABASE_URL` e rode `npm run db:setup`. O driver é o HTTP serverless do Neon. Migrações ficam em `src/db/migrations` (`npm run db:generate` após mudar o schema).

## Modo live

Sem `ANTHROPIC_API_KEY`, ou se o live falhar, o run cai para replay quando há `scenarioId` **e a entrada é o texto dele**, com `fallbackReason` preenchido.
