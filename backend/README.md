# Emprio — backend

Fastify + TypeScript + LangGraph (agente) + Drizzle (PostgreSQL / Neon).

## Rodar

```bash
cp .env.example .env          # DATABASE_URL (Neon ou pglite:./.data-demo) e ANTHROPIC_API_KEY
npm install
npm run db:setup              # migra o banco e faz seed idempotente
npm run dev                   # http://localhost:3333
npm run verify                # typecheck + testes (PGlite em memória)
npm run local                 # sobe com banco local em .data-demo, mesmo com o Neon no .env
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
| Pct. poupança e Selic escolhida (null = taxa do dia); data de referência só com o token | `PUT /api/settings` |

Exemplo: trocar o teto e ver o efeito na hora:

```bash
curl -X PUT localhost:3333/api/config/parameters/tetoMeiAnual -H 'content-type: application/json' -d '{"value": 8100000}'
```

Parâmetros inválidos são rejeitados (400). Ver tudo: `GET /api/config`.

## Endpoints

| Método | Rota | Função |
|---|---|---|
| POST | `/api/chat` | assistente (ver abaixo) |
| POST | `/api/agent` | roda o agente de documentos (`input`); sempre ao vivo |
| GET | `/api/runs`, `/api/runs/:id` | histórico e Audit Trail de cada run |
| POST | `/api/runs/:id/confirm` | registra a nota ou despesa da análise (`{permitirDuplicata?}`) |
| POST | `/api/runs/:id/desfazer` | desfaz a confirmação em até 24 h (o registro sai do ledger) |
| GET | `/api/audit/summary` | placar do Audit Trail |
| GET | `/api/ledger?ano=` | notas e despesas |
| POST | `/api/ledger/notas/:id/pagar` | marca nota como paga (`{pago: false}` volta a em aberto) |
| PATCH/DELETE | `/api/ledger/notas/:id`, `/api/ledger/despesas/:id` | corrige (valor, data, nome, descrição, vencimento) ou exclui um registro |
| GET | `/api/das?ano=` | DAS das 12 competências: pago, vencido, a vencer, em aberto, futuro |
| POST/DELETE | `/api/das/:competencia/pago` | marca ou desmarca o DAS do mês como pago (`{pagoEm?}`) |
| GET | `/api/alertas` | pendências do dia (teto, DAS, cobranças, prazo de defesa, DASN), com ação sugerida |
| POST | `/api/alertas/:chave/dispensar` | "já sei": some com o alerta daquele período |
| GET | `/api/privacy` | aviso de privacidade (público) |
| POST | `/api/account/privacy` | aceita o aviso (`{versao}`); sem isso, chat e agente respondem 403 `PRIVACY_REQUIRED` |
| GET | `/api/account/export` | todos os dados da conta em JSON |
| DELETE | `/api/account` | apaga a conta e tudo dela (`{password, confirmacao: "APAGAR"}`) |
| POST | `/api/admin/retencao` | roda a retenção (token de administração; para agendar no deploy serverless) |
| GET | `/api/treasury/limit`, `/das`, `/aporte`, `/selic` | tesouraria (aceita `?now=`) |
| GET | `/api/crm/clients`, `/api/crm/clients/:key/cobranca` | carteira e cobrança WhatsApp |
| GET/PUT | `/api/profile` | perfil do MEI |
| GET/PUT | `/api/settings` | configurações |
| POST | `/api/demo/reset` | volta notas, perfil e settings ao seed (não mexe nas regras) |
| GET | `/api/config` | todas as regras e o hash |

## Chat

`POST /api/chat` com `{mensagem, anexo?, historico?, now?}`. O contrato está em `src/chat/contract.ts`.

- **Arquivos:** foto (JPG/PNG), PDF, XML de NFS-e nacional ou NF-e, DOCX, XLSX, CSV, TXT, MD e JSON. XML de nota é lido **sem o modelo** (`engines/nota-xml.ts`). Documento fiscal sem pergunta vai ao pipeline; pergunta sobre o arquivo ("do que se trata?") vai ao chat, com o arquivo como dado e a fonte `ARQUIVO` (números que estão no arquivo podem ser repetidos). DOCX/XLSX são lidos sem dependência (`chat/files.ts`).
- **Ações:** o chat propõe (botão), nunca executa: marcar nota ou DAS como pago e excluir registro (`preparar_acao`), além de confirmar registros. Ferramentas da conta: `ver_pendencias`, `consultar_registros`, `buscar_documentos`.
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
- Login por e-mail e senha (`POST /api/auth/login`). A senha fica só como hash scrypt; a sessão vai num cookie `httpOnly` e o banco guarda só o SHA-256 do token. Toda rota `/api` exige sessão, menos o login. Tentativas de login têm limite por IP (`LOGIN_PER_MINUTE`, padrão 10).
- Cada conta é um MEI: perfil, notas, despesas, runs e conversas são filtrados pela conta da sessão. Uma conta não vê, não paga e não confirma nada de outra.
- Com a sessão, a pessoa edita o próprio perfil e `pctPoupanca`/`selicAnual` em `PUT /api/settings`.
- Exigem `x-admin-token` igual a `ADMIN_TOKEN` (sem a variável, ficam desligadas): escritas de regras (`/api/config`), `POST /api/demo/reset` e, em `PUT /api/settings`, `demoNow` (data de referência para scripts e testes; o padrão é null, a data real de São Paulo). O parâmetro `?now=` das rotas também só vale com o token. Um pedido só com o token age como a conta da demonstração.
- Conta da demonstração: criada pelo seed com `DEMO_USER_EMAIL` e `DEMO_USER_PASSWORD` (padrão `rafael@emprio.demo` / `emprio-demo`; troque a senha fora do ambiente local). Dados de antes das contas passam a ser dela.
- `CORS_ORIGINS` lista as origens aceitas. `/api/chat` e `/api/agent` têm três limites: por IP e por minuto (`LIMIT_PER_MINUTE`, em memória), **por conta e por dia no banco** (teto anti-abuso de pedidos, `LIMIT_PER_DAY`, padrão 1000; vale entre instâncias; os limites do plano são em perguntas por mês, semana e dia, e o gasto de IA tem teto diário em créditos, `DAILY_CREDIT_CAP`, padrão 300) e uma trava global por instância (`LIMIT_GLOBAL_PER_DAY`, padrão 5000). Configure também o limite de gasto no console da Anthropic.
- Arquivos são validados antes do modelo: tipo real pelos primeiros bytes, até 3,5 MB, PDF com até 10 páginas e sem senha, XML sem DOCTYPE/ENTITY.
- A fila de confirmação também vale por instância.

## LGPD
- Aviso de privacidade versionado (`src/defaults/privacidade.ts`): mudar o texto exige mudar a versão, e todos aceitam de novo.
- O arquivo enviado no chat (foto, PDF, DOCX, XLSX, CSV, TXT, XML) **fica guardado**, ligado à conversa (ver "Arquivos do chat"), e só a dona o abre. Apagar a conversa ou a conta apaga os arquivos; a exportação lista os metadados deles. Ficam também o tipo, o hash e o que foi lido dele. Ao modelo vão a mensagem, o arquivo e um perfil resumido (sem chave Pix nem nome da pessoa).
- Retenção: análises não confirmadas saem em 90 dias; conversas sem atividade, em 1 ano; sessões vencidas e contadores de uso antigos também. Roda no boot e a cada 24 h (`server.ts`); no Vercel, agende `POST /api/admin/retencao`.
- Apagar uma conversa apaga as análises não confirmadas dela. Apagar a conta apaga tudo (perfil, notas, despesas, análises, DAS, alertas, preferências, conversas e sessões).

## Arquivos do chat
Cada anexo é guardado fora do banco (`src/storage/`), na chave `u/<conta>/c/<conversa>/<id>`, com uma linha em `anexos` (nome, tipo, tamanho, SHA-256). `GET /api/anexos/:id` entrega o arquivo só à dona (outra conta recebe 404), com `Cache-Control: private` e `inline` para foto e PDF. Limites: 3,5 MB por arquivo e 200 MB por conta (413 `STORAGE_FULL`).

| Variável | Para quê |
|---|---|
| `STORAGE_DRIVER` | `local` ou `vercel-blob`. Sem ela: `vercel-blob` se houver `BLOB_READ_WRITE_TOKEN`, senão `local`. |
| `BLOB_READ_WRITE_TOKEN` | Token da loja do Vercel Blob (produção). |
| `UPLOADS_DIR` | Pasta do driver local. Padrão `./.data-uploads` (ignorada pelo git). |

Em produção (grátis, plano Hobby da Vercel): no painel da Vercel, **Storage → Create → Blob**, escolha acesso **Private**, e conecte a loja ao projeto do backend (*Connect Project*). A Vercel cria `BLOB_READ_WRITE_TOKEN` nas variáveis do projeto; faça um novo deploy. Para testar a loja de fora da Vercel, copie o token para o `.env` (`vercel env pull`). A loja precisa ser **privada**: o servidor lê com o token e nunca expõe a URL do blob.

## Deploy (Vercel, não testado)
Projeto com *Root Directory* `backend` (`api/index.ts`, `vercel.json`). Variáveis: `DATABASE_URL` (Postgres; PGlite não roda lá), `ANTHROPIC_API_KEY`, `ADMIN_TOKEN`, `CORS_ORIGINS` (URL do frontend), `TRUST_PROXY=1` (número de proxies confiáveis na frente da API; vazio = não confia em x-forwarded-for), `BILLING_MODE=mock` (libera o checkout simulado dos planos pagos em produção; sem ele, 501 BILLING_UNAVAILABLE), `DEMO_USER_PASSWORD` (em produção, sem ela a conta de demonstração não é criada). Rode `npm run db:setup` uma vez contra o banco antes. Em outro host Node: `npm ci --omit=dev && npm start`.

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

## Sem respostas gravadas

Não há replay nem Chaos Mode em produção. Os testes injetam um roteiro do modelo no container (`createContainer(db, { agentDriver })`, em `tests/fixtures/agent.ts`) e o chaos do Caso 1 é um gancho de teste de `runAgent` (`firstExtraction`).

## Neon

Crie um projeto no Neon, copie a connection string para `DATABASE_URL` e rode `npm run db:setup`. O driver é o HTTP serverless do Neon. Migrações ficam em `src/db/migrations` (`npm run db:generate` após mudar o schema).

## Modo live

Sem `ANTHROPIC_API_KEY`: 503 `LIVE_UNAVAILABLE`. Se o modelo falhar no meio: 502 `LIVE_FAILED` (com o `runId`; a análise fica no histórico) e a interface oferece "Tentar de novo".

## Conta, senha e boas-vindas

`POST /api/auth/signup`, `POST /api/auth/forgot` (sempre 204) e `POST /api/auth/reset` são públicas e têm o limite por minuto do login. **Não há serviço de e-mail:** o link de redefinição (`APP_URL/redefinir-senha?token=…`, 30 min, uso único) vai para o log do servidor. `GET /api/onboarding/cnpj/:cnpj` consulta a BrasilAPI (reserva: CNPJá); `POST /api/onboarding` busca de novo e salva o perfil; `POST /api/onboarding/pular` deixa o perfil para depois.

## Planos

`GET /api/plans` (público), `GET/POST /api/subscription` e `POST /api/subscription/cancel`. Sem pagamento: o checkout é simulado (`provider = "mock"`) e o cancelamento volta ao Grátis na hora.
