# Emprio: backend

API do Emprio, o assistente fiscal e de gestão para MEIs do Rio de Janeiro. Servidor Node de longa duração, em produção no Render (o frontend fica na Vercel e repassa `/api/*` para cá).

## Stack

| Peça | Uso |
|---|---|
| Node 22 + TypeScript (executado com `tsx`) | Linguagem e runtime |
| Fastify 5 | Servidor HTTP, CORS, hooks de segurança |
| Drizzle ORM + PostgreSQL | Dados. Neon (driver HTTP) em produção; PGlite (Postgres em WASM) em dev offline e nos testes |
| Anthropic SDK | Modelos: Haiku (padrão) e Sonnet (releitura de nota em imagem) |
| LangGraph | Grafo do agente de documentos (`src/agent/graph.ts`) |
| Zod | Validação de entrada e dos contratos |
| Vitest | Testes |

## Estrutura

```
src/
  server.ts       boot: .env, banco, seed, retenção LGPD, SIGTERM
  app.ts          monta o Fastify (CORS, limite de corpo, erros, hook de segurança)
  container.ts    injeção de dependências: repositórios, serviços, modelo, storage
  security.ts     sessão, token de administração, limites de uso
  routes/         mapa de URLs -> controller
  controllers/    valida a entrada (zod) e chama um serviço
  services/       regra de negócio (conta, ledger, CRM, planos, uso de IA, anexos...)
  repositories/   SQL via Drizzle, sem regra
  db/             schema, cliente (Neon/PGlite), migrations, seed, setup
  engines/        cálculos puros: teto, DAS, tesouraria/Selic, alertas, CRM, datas, leitura de XML e de arquivos
  chat/           assistente: roteador, loop agentico, ferramentas (tools/), harness do chat, respostas diretas
  agent/          pipeline de documentos: grafo, extração, escalonamento Haiku -> Sonnet, rotação de imagem
  harness/        guards determinísticos do pipeline de documentos (o modelo propõe, o código decide)
  knowledge/      base de conhecimento datada e busca por termos e vigência
  data/           legislação e estatísticas embutidas
  rules/          regras editáveis (snapshot e hash por execução)
  storage/        drivers de arquivo: local, Vercel Blob, memória
  integrations/   cliente HTTP das fontes externas (BCB, BrasilAPI, CNPJá, IBGE)
  defaults/       valores iniciais gravados pelo seed (parâmetros, prompts, CNAEs, planos, preços, aviso de privacidade)
tests/            Vitest (fixtures em tests/fixtures)
eval/             avaliações de qualidade (ver eval/README.md)
examples/         corpos de requisição de exemplo
postman/          coleção e environment do Postman
```

## Rodar localmente

```bash
cp .env.example .env     # preencha DATABASE_URL e ANTHROPIC_API_KEY
npm install
npm run db:setup         # aplica as migrations e faz o seed
npm run dev              # http://localhost:3333 (recarrega ao salvar)
```

Duas opções de banco:

- **Neon:** `DATABASE_URL=postgres://...?sslmode=require`. Use um projeto/branch de desenvolvimento, nunca o de produção.
- **PGlite (offline, sem conta):** `npm run local` cria o banco em `.data-demo`, migra e sobe o servidor, mesmo que o `.env` aponte para o Neon. Também dá para usar `DATABASE_URL=pglite:./.data` no `.env`.

Sem `ANTHROPIC_API_KEY`, o chat e a leitura de documentos respondem 503; o resto da API funciona. A conta da demonstração (`DEMO_USER_EMAIL`) é criada pelo seed; em produção só existe se `DEMO_USER_PASSWORD` estiver definida.

## Variáveis de ambiente

Modelo em `.env.example`.

| Variável | Padrão | Função |
|---|---|---|
| `DATABASE_URL` | (obrigatória) | `postgres://...` (Neon) ou `pglite:./pasta` |
| `ANTHROPIC_API_KEY` | | Chave da Anthropic |
| `PORT` | `3333` | Porta (o Render define sozinho) |
| `NODE_ENV` | | `production` ativa cookie `Secure` e exige senha da conta de demonstração |
| `MIGRATE_ON_BOOT` | vazio | `1` migra ao subir. Em produção use `npm run db:setup` |
| `ADMIN_TOKEN` | vazio | Token do cabeçalho `x-admin-token`. Vazio desliga as rotas de administração |
| `CORS_ORIGINS` | `http://localhost:3000` | Origens aceitas, separadas por vírgula |
| `APP_URL` | `http://localhost:3000` | Base do link de redefinição de senha |
| `TRUST_PROXY` | vazio | Nº de proxies confiáveis na frente da API (`2` na Vercel + Render) |
| `LIMIT_PER_MINUTE` | `20` | `/api/chat` e `/api/agent` por IP e minuto (memória) |
| `LIMIT_PER_DAY` | `1000` | Pedidos por conta e dia (banco, vale entre instâncias) |
| `LIMIT_GLOBAL_PER_DAY` | `5000` | Trava por instância, somando as contas |
| `LOGIN_PER_MINUTE` | `10` | Login, cadastro e redefinição por IP e minuto |
| `CNPJ_PER_MINUTE` | `10` | Consultas de CNPJ por conta e minuto |
| `DAILY_CREDIT_CAP` | `300` | Teto de gasto de IA por conta e dia, em créditos (1 crédito = US$ 0,001) |
| `BILLING_MODE` | | `mock` libera o checkout simulado em produção (sem isso, 501 `BILLING_UNAVAILABLE`) |
| `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` | `rafael@emprio.demo` / vazio | Conta da demonstração criada pelo seed |
| `STORAGE_DRIVER` | automático | `local` ou `vercel-blob`. Vazio: `vercel-blob` se houver `BLOB_READ_WRITE_TOKEN`, senão `local` |
| `BLOB_READ_WRITE_TOKEN` | | Loja **privada** do Vercel Blob (funciona de qualquer host) |
| `UPLOADS_DIR` | `./.data-uploads` | Pasta do driver local |

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor com recarga (`tsx watch`) |
| `npm start` | Servidor (é o que o Render roda) |
| `npm run local` | Banco PGlite em `.data-demo`, migra e sobe |
| `npm run db:setup` | Aplica as migrations e faz o seed no `DATABASE_URL` |
| `npm run db:generate` | Gera uma migration após mudar `src/db/schema.ts` |
| `npm test` | Testes (PGlite em memória, sem rede) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run verify` | typecheck + testes |
| `npm run eval` | Eval do chat, **gasta a chave** (ver `eval/README.md`) |

## Banco e migrations

O schema fica em `src/db/schema.ts` e as migrations em `src/db/migrations`. **Migration nunca roda sozinha no servidor**, a não ser com `MIGRATE_ON_BOOT=1` (uma subida acidental já migrou o Neon de produção). Depois de mudar o schema: `npm run db:generate`, revise o SQL e rode `npm run db:setup` uma vez contra cada banco.

O seed (`src/db/seed.ts`) é idempotente, roda em todo `npm start` e **não sobrescreve** valores já gravados: para mudar uma regra num banco existente, use as rotas de configuração (`PUT /api/config/...`). As regras editáveis (parâmetros, prompts, CNAEs, termos vedados, base legal) moram no banco; cada execução do agente carrega um snapshot e grava o `rulesHash`.

## Testes

```bash
npm test                    # tudo
npx vitest run tests/chat.test.ts
npm run verify              # tsc + testes
```

Os testes usam PGlite em memória e um modelo roteirizado, injetado em `createContainer(db, { agentDriver })` (`tests/fixtures`). Nenhum chama a Anthropic nem o Neon.

## Arquitetura

### Chat: loop agentico com harness

`POST /api/chat` (`src/chat/`). Primeiro o `router` classifica a intenção por regras (teto, DAS, Selic, cobrança, legislação, registros...) e define quais ferramentas a resposta exige. Perguntas simples caem nas respostas diretas (abaixo). As demais vão ao loop (`loop.ts`): o Haiku chama ferramentas (`chat/tools/`: teto, DAS, Selic, legislação, clientes, pendências, registros, documentos, ações), cada resultado vira uma **evidência** com id, e o modelo responde pela ferramenta `responder`, escrevendo `{{f:ID}}` (fato), `{{s:ID}}` (citação) e `{{k:ID}}` (trecho da base). **Quem insere números e citações no texto é o código** (`render.ts`).

O harness do chat (`harness.ts`) reprova e pede nova tentativa (até 3, depois `status: "RESERVA"`, que mostra só o que foi consultado) quando há: número ou citação digitados pelo modelo, referência inexistente, parágrafo sem evidência, "registrei/enviei/paguei" sem ação, resposta sem a consulta que a pergunta exige. Ações (marcar pago, excluir, registrar) são sempre **propostas** com botão; o chat nunca executa.

O que o harness não pega: uma afirmação qualitativa errada, sem número, que cite uma fonte verdadeira. Não prometa "sem alucinação".

Documentos citados com `@` (`documentos: [ids]`, até 3) entram como dado do turno; o modelo também pode abrir um por conta própria (`ler_documento`). O histórico vem do banco e nunca vale como evidência.

### Pipeline de documentos

Foto, PDF ou texto de nota/recibo (`POST /api/agent`, ou pelo chat) passam por `agent/graph.ts` (modelo -> ferramentas -> finalização) e pelo `harness/`, que valida CPF/CNPJ, soma, datas, teto e atividade. Nada é registrado na hora: a resposta traz `confirmacao: "PENDENTE"` e o registro acontece em `POST /api/runs/:id/confirm` (desfazível por 24 h; 409 `POSSIBLE_DUPLICATE` evita duplicata).

A leitura é em duas passadas (`agent/escalation.ts`): o **Haiku** lê; o código confere (confiança, campos obrigatórios, soma, documentos válidos); se algo falha, uma 2ª leitura com o **Sonnet** (`modelIdVisao`), inclusive com a imagem girada (`agent/imagem.ts`, PNG próprio e JPEG via `sharp` opcional). XML de NFS-e/NF-e é lido **sem modelo** (`engines/nota-xml.ts`). Os arquivos são validados antes do modelo (`engines/arquivos.ts`): tipo real pelos bytes, até 3,5 MB, PDF até 10 páginas e sem senha, XML sem DOCTYPE/ENTITY.

### Respostas diretas (sem IA)

`chat/direct.ts` responde pelo código, sem chamar o modelo, perguntas simples e sem ambiguidade (valor do DAS, teto, quem deve, Selic, pendências). A resposta segue o mesmo contrato do chat e passa pelo mesmo harness; qualquer dúvida devolve `null` e a pergunta vai ao modelo. Não gasta cota. A taxa de acerto e os falsos positivos são medidos por `eval/direct-answers.ts`.

### Medição de uso e planos

Planos (`defaults/plans.ts`): Grátis, Pro e Pro anual, com limites de **perguntas ao assistente** (mês, semana, dia) e **arquivos lidos com IA** por mês. O que não usa IA (DAS, teto, alertas, notas, despesas, clientes, XML) é ilimitado e não gasta cota. Pacote avulso: 200 perguntas extras até o fim do mês. O pagamento é simulado (`provider = "mock"`).

`UsoIaService` mede cada chamada em **créditos** (1 crédito = US$ 0,001, por preço do modelo e tokens, incluindo cache; `services/creditos.ts`, `defaults/precos-ia.ts`) e aplica três travas: o plano, o teto diário `DAILY_CREDIT_CAP` por conta e os limites anti-abuso por IP/conta/instância. A cota é reservada antes da chamada e devolvida se a análise falhar. `GET /api/uso` mostra o resumo.

### Storage

Cada anexo do chat ou da aba Documentos é guardado fora do banco (`storage/`), na chave `u/<conta>/c/<conversa>/<id>`, com uma linha em `anexos` (nome, tipo, tamanho, SHA-256). Drivers: `LocalStore` (disco, dev), `VercelBlobStore` (produção, loja privada; o servidor lê com o token e a URL do blob nunca vai ao cliente) e `MemoryStore` (testes). `GET /api/anexos/:id` entrega só à dona (outra conta recebe 404). Limites: 3,5 MB por arquivo e 200 MB por conta (413 `STORAGE_FULL`).

### Fontes de dados

Base datada em `knowledge/kb.ts` (busca por termos e vigência, sem banco vetorial). Ao vivo: BCB (Selic), BrasilAPI e CNPJá (CNPJ), IBGE (CNAE). Só vão a essas APIs o CNPJ informado pela pessoa e códigos.

## Deploy no Render

Frontend na Vercel (`BACKEND_URL` aponta para o Render); backend como serviço Node de longa duração. A configuração de referência está em `render.yaml` na raiz do repositório (só documenta; o serviço já existe). Também há um `Dockerfile` para outros hosts Node.

1. **Banco:** crie o projeto no Neon e rode **uma vez** `DATABASE_URL=... npm run db:setup`.
2. **Serviço (runtime Node):** Root Directory `backend`, Build `npm ci`, Start `npm start`, Health Check `/health`. O `npm start` sobe `src/server.ts`: seed idempotente, escuta em `PORT` (`0.0.0.0`), retenção LGPD a cada 24 h e desligamento limpo no SIGTERM. O `tsx` é dependência de produção.
3. **Variáveis (painel do Render):** `DATABASE_URL`, `ANTHROPIC_API_KEY`, `ADMIN_TOKEN`, `CORS_ORIGINS` (URL do frontend), `TRUST_PROXY=2`, `BILLING_MODE=mock`, `DEMO_USER_PASSWORD`, `BLOB_READ_WRITE_TOKEN`, `NODE_ENV=production`. Deixe `MIGRATE_ON_BOOT` vazio.
4. **Frontend (Vercel):** `BACKEND_URL` com a URL pública do Render.

Atenção: o IP para os limites vem de `x-forwarded-for` (borda da Vercel e proxy do Render, por isso `TRUST_PROXY=2`); não use um número maior que o real, pois o IP pode ser forjado. Se o rewrite do Next não repassar o IP do usuário, o limite por IP vira compartilhado, mas os tetos por conta não dependem de IP. O plano free do Render dorme sem tráfego e o primeiro pedido pode levar ~50 s: use um ping externo em `/health`. Corpos acima de 4,5 MB recebem 413 `PAYLOAD_TOO_LARGE`.

## Segurança e LGPD

- **Login:** e-mail e senha; a senha fica só como hash scrypt, a sessão vai num cookie `emprio_session` (HttpOnly, SameSite=Lax, `Secure` em produção) e o banco guarda só o SHA-256 do token. Toda rota `/api` exige sessão, menos login, cadastro, redefinição, `/api/privacy` e `/api/plans`. Tentativas têm limite por IP. Sem serviço de e-mail: o link de redefinição (30 min, uso único) vai para o log do servidor.
- **Isolamento:** cada conta é um MEI; perfil, notas, despesas, análises, conversas e arquivos são filtrados pela conta da sessão (outra conta recebe 404).
- **Administração:** `x-admin-token` (igual a `ADMIN_TOKEN`) é exigido nas escritas de `/api/config`, em `POST /api/demo/reset`, em `/api/admin/*` e em `demoNow` de `PUT /api/settings`. `?now=` e `body.now` só valem com o token. Um pedido só com o token age como a conta da demonstração.
- **Limites de uso:** por IP e minuto, por conta e dia (banco), global por instância e teto diário de créditos. Configure também um limite de gasto no console da Anthropic.
- **Aviso de privacidade** versionado (`defaults/privacidade.ts`): mudar o texto exige mudar a versão, e todos aceitam de novo. Sem aceite, chat e agente respondem 403 `PRIVACY_REQUIRED`.
- **Dados enviados ao modelo:** a mensagem, o arquivo e um perfil resumido (sem chave Pix nem nome da pessoa).
- **Retenção:** análises não confirmadas saem em 90 dias; conversas inativas, em 1 ano; sessões vencidas e contadores antigos também. Roda no boot e a cada 24 h; `POST /api/admin/retencao` dispara à mão.
- **Direitos do titular:** `GET /api/account/export` exporta tudo em JSON; `DELETE /api/account` (`{password, confirmacao: "APAGAR"}`) apaga a conta e tudo dela, inclusive os arquivos. Apagar uma conversa apaga os arquivos e as análises não confirmadas dela.

## API

Rotas em `src/routes/index.ts`, entradas validadas por zod em cada controller. Para testar: coleção em `postman/` (importe com o environment, rode **Login** primeiro) e corpos prontos em `examples/`.
