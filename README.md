<p align="center">
  <img src="frontend/src/app/icon.svg" width="64" height="64" alt="Emprio" />
</p>

<h1 align="center">Emprio</h1>

<p align="center">
  <b>O assistente do MEI carioca.</b> DAS, notas fiscais, cobranças e o teto do ano em uma conversa.<br />
  O Emprio prepara; você confere e decide.
</p>

---

## Hackathon

| | |
|---|---|
| **Time** | Emprio |
| **Integrantes** | Antonio Vita, Gabriel Bravo, Lucas Portinho e Juliano Testa |
| **Trilha** | Trilha Aberta |
| **Deploy** | https://hackathon-1565.vercel.app/app |
| **Vídeo demo** | https://youtu.be/D0_T6HBcvKA |

> [!IMPORTANT]
> ## 🔑 Acesso à conta de demonstração
>
> Entre em **https://hackathon-1565.vercel.app/entrar** com:
>
> | E-mail | Senha |
> |---|---|
> | `rafael@emprio.demo` | `emprio-demo` |
>
> Conta fictícia do MEI Rafael Souza (eletricista em Botafogo), no plano **Pro**, já com notas, clientes e DAS para testar. A primeira entrada pode levar cerca de 50 segundos se a API estiver dormindo.

### Problema

**Quem tem a dor.** O microempreendedor individual (MEI) do Rio de Janeiro: eletricista, cabeleireira, confeiteira, entregador. Ele cuida sozinho da parte fiscal e não tem formação nem tempo para isso.

**Como resolve hoje.** Faz tudo por conta própria: lembra do DAS de cabeça, emite nota no portal sem saber se a atividade é permitida e controla o faturamento numa planilha ou de memória. Quando chega uma carta da Prefeitura, pergunta para um conhecido, procura no Google ou paga um contador. Um serviço de contabilidade para MEI custa a partir de cerca de R$ 50 por mês (Qipu MEI Completo: R$ 49,90).

**Quanto custa errar.**
- DAS pago com atraso: multa de 0,33% ao dia, até 20%, mais juros pela Selic. Sem o DAS em dia, o MEI perde benefícios do INSS.
- Faturar acima do teto (R$ 81 mil por ano): até 20% acima, desenquadramento no ano seguinte; acima disso, retroativo a janeiro, com imposto cobrado como empresa comum.
- Nota emitida no sistema errado ou com atividade não permitida gera cobrança de ISS e autuação da Prefeitura.
- O MEI do Rio tem inadimplência de crédito de 13,4% (Banco Central, 2º tri de 2023): o erro fiscal vira problema de caixa.

### Resumo

O Emprio é um assistente em forma de chat. O MEI pergunta em português simples ou manda a foto da nota, o PDF ou a carta. O assistente consulta as regras do MEI e do Rio e os dados da própria conta, explica com fontes e deixa pronto o próximo passo: o espelho da nota, a cobrança do cliente, a minuta de contestação, o registro no faturamento. Ao lado do chat ficam o painel do mês (DAS, teto, clientes em atraso), as finanças do ano e uma biblioteca de documentos.

### Arquitetura e abordagem

**Como os agentes atuam.**
- **Chat (loop agêntico com ferramentas).** O Claude Haiku 5.5 decide quais ferramentas chamar (calcular DAS, consultar teto, listar clientes, buscar legislação, ler documento, preparar cobrança ou registro) e entrega a resposta por uma ferramenta final. O texto cita fatos e fontes por ids que o código troca pelos valores reais. Um **harness** em código recusa a resposta sem evidência, com número digitado pelo modelo ou com citação legal inventada, e pede outra.
- **Pipeline de documentos.** A leitura de nota fiscal é extração estruturada, conferida em código (soma, CNPJ/CPF pelo dígito verificador, chave de acesso). Se alguma conferência falha, o documento é relido com o Claude Sonnet 5.5. Quem decide se a nota foi emitida, recebida ou é de terceiros é o código, não o modelo.
- **Sem IA quando dá.** Perguntas diretas ("quanto é meu DAS?") são respondidas pelos motores de cálculo, sem chamar o modelo. Cálculos (DAS, teto, alertas, projeção) são sempre código determinístico.

**Onde entra a decisão humana.** Nada é salvo, enviado ou pago sem um clique de confirmação: registrar nota ou despesa, cadastrar ou excluir cliente, marcar DAS como pago, usar a cobrança ou a minuta. Toda ação confirmada pode ser desfeita. Minutas saem marcadas como rascunho para revisão. Casos complexos (desenquadramento, venda acima do teto) são encaminhados a um contador.

**Como a IA foi usada para construir.** O produto foi feito com o Claude Code (Claude Opus 5.5), com vários agentes em paralelo: frentes separadas de backend, frontend, revisão de segurança, teste ponta a ponta e avaliação. O design passou pelo plugin Impeccable e por capturas de tela com Playwright em desktop e celular. A qualidade da IA foi medida com avaliações próprias: 30 casos do chat com e sem o harness (86/90 contra 64/90) e 18 imagens de nota fiscal com acerto por campo.

### O que veio pronto

Não foi feito no dia:

- **Bibliotecas:** Next.js, React, Fastify, Drizzle ORM, Zod, Anthropic SDK, LangGraph, Neon serverless driver, PGlite, Vercel Blob SDK, sharp, Vitest e a fonte Geist.
- **Serviços:** Claude (Anthropic), Neon (Postgres), Vercel (frontend e arquivos) e Render (API).
- **Dados públicos:** lista oficial de ocupações permitidas ao MEI (Portal do Empreendedor), textos legais compilados do Planalto (LC 123/2006 e normas do Simples), consulta de CNPJ e Selic pela BrasilAPI e pela série 432 do Banco Central, e estatísticas do Banco Central e da SEFAZ-RJ.
- **Imagens:** as fotos da landing e da tela de entrar são de banco de imagens.

Nenhum template de projeto foi usado: o código, o design system e as telas foram feitos no hackathon.

---

## Sumário

- [Hackathon](#hackathon)

- [O que é](#o-que-é)
- [Funcionalidades](#funcionalidades)
- [Como funciona](#como-funciona)
- [Stack](#stack)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Rodando localmente](#rodando-localmente)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Testes e avaliações](#testes-e-avaliações)
- [Banco de dados e migrações](#banco-de-dados-e-migrações)
- [Deploy](#deploy)
- [Segurança e LGPD](#segurança-e-lgpd)
- [Documentação](#documentação)

## O que é

O microempreendedor individual (MEI) resolve sozinho uma rotina que ninguém explica direito: guia do DAS todo mês, nota fiscal que o cliente pede, carta da Prefeitura, limite de faturamento do ano. O Emprio é um assistente que conversa em português simples, consulta as regras e os dados da própria pessoa e deixa o próximo passo pronto para ela aprovar.

Três princípios guiam o produto:

1. **Nada acontece sem confirmação.** O assistente prepara (espelho da nota, cobrança, minuta, registro); a pessoa confirma num botão.
2. **Número e lei não se inventam.** Valores vêm dos motores de cálculo e citações vêm de fontes conferidas. O código barra a resposta que não tem evidência.
3. **Feito para o Rio.** Regras de NFS-e, ISS e enquadramento consideradas para quem trabalha no município do Rio de Janeiro.

## Funcionalidades

| Área | O que faz |
|---|---|
| **Chat** | Perguntas em linguagem natural, respondidas com fontes. Lê foto, PDF, XML, Word, planilha e texto. Colar imagem com Ctrl/Cmd+V. Mencione documentos com `@`. |
| **Leitura de nota fiscal** | Lê NFS-e por foto ou PDF e identifica se a nota foi emitida pelo MEI, recebida por ele ou é de terceiros, com a ação certa para cada caso. Segunda leitura automática quando uma conferência falha. |
| **Painel** | DAS do mês, teto do MEI, faturado no mês, a receber, despesas, reserva na Selic, clientes e pendências. |
| **Finanças** | Faturamento do ano por mês, os 12 DAS (tocar marca como pago), notas, clientes, despesas e projeção do teto. |
| **Clientes e registros** | Cadastrar, editar e excluir clientes, notas e despesas pela tela ou pelo chat. |
| **Documentos** | Biblioteca com os arquivos enviados no chat e envios diretos, com categoria, busca e "salvar no Emprio". |
| **Planos** | Grátis e Pro, com cota mensal de perguntas e de arquivos lidos com IA, janela semanal e pacote avulso. Checkout simulado nesta versão. |
| **Conta** | Dados do MEI, plano e uso, privacidade, baixar todos os dados e apagar a conta. |
| **Acesso** | Criar conta, entrar, recuperar senha e boas-vindas pelo CNPJ (busca os dados da empresa). |

## Como funciona

```
Navegador ──▶ Frontend (Next.js, Vercel)
                 │  /api/* é repassado pelo próprio Next (mesma origem, cookie de sessão HttpOnly)
                 ▼
              API (Fastify, Render) ──▶ Postgres (Neon)
                 │                  ──▶ Arquivos (Vercel Blob; disco local em desenvolvimento)
                 ▼
              Claude (Anthropic) — Haiku 5.5 no chat e na leitura; Sonnet 5.5 na segunda leitura
```

**Chat com ferramentas e harness.** Cada pergunta passa por um loop agêntico: o modelo chama ferramentas (calcular DAS, consultar teto, listar clientes, buscar legislação, ler documento…) e entrega a resposta pela ferramenta `responder`. O texto cita fatos e fontes por ids (`{{f:…}}`, `{{s:…}}`, `{{k:…}}`) que o código troca pelos valores reais. Uma resposta sem evidência é recusada pelo harness e refeita.

**Respostas sem IA.** Perguntas diretas como "quanto é meu DAS?" ou "quanto falta pro teto?" são respondidas pelo código, a partir dos mesmos motores, sem chamar o modelo e sem gastar cota.

**Leitura de documentos.** Uma nota fiscal enviada passa pela extração estruturada (com conferência de soma, CNPJ/CPF e chave de acesso). Se alguma conferência falha, o documento é relido com um modelo maior. O papel da nota em relação ao MEI é decidido em código.

**Uso e planos.** Cada chamada ao modelo vira créditos pelo custo real (modelo, entrada, saída e cache). Os planos limitam perguntas e arquivos por mês, com janela semanal e teto diário de gasto por conta.

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, CSS próprio com design system em tokens, fonte Geist |
| Backend | Node 22, Fastify 5, TypeScript, Zod |
| Banco | Postgres no Neon, Drizzle ORM e migrações; PGlite para testes e desenvolvimento offline |
| IA | Anthropic SDK (`claude-haiku-5-5`, `claude-sonnet-5-5`) com tool use estrito e prompt caching |
| Arquivos | Vercel Blob (privado) em produção; disco local em desenvolvimento |
| Testes | Vitest (backend), avaliações próprias em `backend/eval` |
| Deploy | Vercel (frontend) e Render (API) |

## Estrutura do repositório

```
.
├── backend/              API (Fastify + Drizzle)
│   ├── src/
│   │   ├── chat/         loop agêntico, ferramentas, respostas diretas, prompt
│   │   ├── agent/        pipeline de documentos (extração, segunda leitura, rotação)
│   │   ├── harness/      conferências (soma, CNPJ, chave, evidências) e papel da nota
│   │   ├── engines/      cálculos puros: DAS, teto, alertas, CRM, espelho da NFS-e
│   │   ├── services/     regras de negócio (planos, uso, documentos, contas…)
│   │   ├── repositories/ acesso ao banco
│   │   ├── controllers/  rotas HTTP     ├── routes/   registro das rotas
│   │   ├── db/           schema, migrações, seed
│   │   ├── storage/      arquivos (local, Vercel Blob, memória)
│   │   ├── knowledge/    base de conhecimento legal
│   │   └── defaults/     parâmetros, CNAEs do MEI, prompts, planos
│   ├── tests/            testes (Vitest + PGlite)
│   └── eval/             avaliações do chat e da leitura de notas
├── frontend/             app web (Next.js)
│   └── src/
│       ├── app/          rotas
│       ├── landing/      página inicial
│       ├── chat/         app logado: chat, painéis, documentos, conta, login
│       └── design/       design system (tokens e componentes base)
├── docs/                 especificação, pesquisa legal e histórico
└── render.yaml           referência do serviço da API no Render
```

## Rodando localmente

**Pré-requisitos:** Node 22+ e npm. Para o chat responder, uma chave da Anthropic.

### 1. API

```bash
cd backend
npm install
cp .env.example .env        # preencha ANTHROPIC_API_KEY e ADMIN_TOKEN
npm run local               # banco local (PGlite), sem precisar de Postgres
```

A API sobe em `http://localhost:3333` (`GET /health` responde `{"ok":true}`).

Para usar um Postgres de verdade (Neon), coloque a connection string em `DATABASE_URL` no `.env` e rode:

```bash
npm run db:setup            # aplica as migrações e o seed
npm run dev                 # sobe com recarga automática
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:3000
```

O frontend repassa `/api/*` para `BACKEND_URL` (padrão `http://localhost:3333`).

### 3. Entrar

Crie uma conta em `/criar-conta` ou use a [conta de demonstração](#-acesso-à-conta-de-demonstração) criada pelo seed. Num banco novo em produção, o seed só cria essa conta se `DEMO_USER_PASSWORD` estiver definido, e usa o valor dele como senha.

## Variáveis de ambiente

### API (`backend/.env`)

| Variável | Obrigatória | Para quê |
|---|---|---|
| `DATABASE_URL` | sim | Postgres (Neon) ou `pglite:./.data-demo` local |
| `ANTHROPIC_API_KEY` | sim | Chamadas ao Claude |
| `ADMIN_TOKEN` | sim | Rotas administrativas (`x-admin-token`) |
| `NODE_ENV` | produção | `production` liga cookie `Secure` e as travas de produção |
| `CORS_ORIGINS` | produção | URL do frontend |
| `TRUST_PROXY` | produção | Número de proxies na frente da API (Vercel + Render: `2`) |
| `BILLING_MODE` | produção | `mock` libera o checkout simulado dos planos |
| `DEMO_USER_PASSWORD` | opcional | Cria a conta de demonstração em produção |
| `BLOB_READ_WRITE_TOKEN` | produção | Vercel Blob para os arquivos; sem ele, disco local |
| `DAILY_CREDIT_CAP` | opcional | Teto diário de gasto de IA por conta, em créditos (padrão 300) |
| `CNPJ_PER_MINUTE` | opcional | Limite de consultas de CNPJ por minuto (padrão 10) |
| `MIGRATE_ON_BOOT` | opcional | `1` aplica migrações ao subir; desligado por padrão |

Lista completa e comentada em [`backend/.env.example`](backend/.env.example).

### Frontend

| Variável | Para quê |
|---|---|
| `BACKEND_URL` | URL da API (lida no build pelos rewrites do Next) |
| `NEXT_PUBLIC_SITE_URL` | Opcional: base das URLs de compartilhamento (Open Graph) |

## Testes e avaliações

```bash
cd backend
npm run verify              # typecheck + todos os testes (Vitest, banco PGlite em memória)
```

Os testes não chamam a API da Anthropic: usam clientes de modelo roteirizados. As avaliações em [`backend/eval`](backend/eval) medem a qualidade com o modelo real, e cada execução tem custo:

- **Chat:** casos com gabarito, com e sem o Emprio (`npm run eval`). Resultado em [docs/eval-2026-11-28.md](docs/eval-2026-11-28.md).
- **Leitura de nota fiscal:** 18 imagens realistas (limpa, foto de celular, baixa resolução, borrada, girada, cortada) com acerto por campo.
- **Respostas sem IA:** taxa de acerto do roteador e falsos positivos.

## Banco de dados e migrações

O schema fica em `backend/src/db/schema.ts`, com as migrações SQL em `backend/src/db/migrations`.

```bash
cd backend
npm run db:generate         # gera a migração a partir do schema (uma vez; não edite depois)
npm run db:setup            # aplica migrações pendentes e o seed no DATABASE_URL
```

As migrações **não** rodam quando a API sobe, a menos que `MIGRATE_ON_BOOT=1`. Rode `db:setup` de propósito, antes do deploy que precisa delas. O seed roda em toda subida e é idempotente: atualiza catálogo de planos, CNAEs e prompts sem apagar edições.

## Deploy

| Parte | Onde | Configuração |
|---|---|---|
| Frontend | Vercel | Root Directory `frontend`; variável `BACKEND_URL` com a URL da API |
| API | Render | Root Directory `backend`; build `npm ci`; start `npm start`; health check `/health`; variáveis da tabela acima |
| Banco | Neon | `npm run db:setup` contra o banco de produção quando houver migração nova |
| Arquivos | Vercel Blob | Crie um Blob store privado e copie o `BLOB_READ_WRITE_TOKEN` para o Render |

Os dois serviços publicam a cada push na `main`. No plano gratuito do Render a API dorme sem uso; a primeira requisição depois disso leva cerca de 50 segundos.

## Segurança e LGPD

- Senhas com scrypt; sessão por cookie HttpOnly e SameSite=Lax, com o token guardado só como hash.
- Toda rota da API exige sessão, exceto saúde, login, cadastro, recuperação de senha, aviso de privacidade e planos.
- Dados isolados por conta em todas as consultas; um MEI por conta.
- Limites por IP, por e-mail no login e por conta (mensagens, arquivos e gasto diário de IA).
- Erros internos não expõem detalhes ao usuário.
- Aviso de privacidade versionado; a pessoa baixa todos os seus dados ou apaga a conta (com os arquivos) quando quiser.
- O modelo recebe só o necessário do perfil: chave Pix e nome da pessoa física não vão para a IA.

## Documentação

- [`backend/README.md`](backend/README.md): arquitetura da API, rotas, scripts e detalhes de implementação.
- [`frontend/README.md`](frontend/README.md): rotas, estrutura e como o frontend fala com a API.
- [`frontend/DESIGN.md`](frontend/DESIGN.md): design system (cores, tipografia, componentes e movimento).
- [`docs/`](docs/README.md): especificação, pesquisa legal e de dados, avaliação e histórico do hackathon.

---

<p align="center"><sub>O Emprio não é um órgão público e não substitui contador nem advogado: casos complexos são encaminhados a um profissional.</sub></p>
