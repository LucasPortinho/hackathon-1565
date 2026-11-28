# Fase 2: assistente do MEI com harness (28/11/2026)

> Plano feito com um agente Opus 5.5 e revisado. **A §1 (ajustes da revisão) vale sobre o resto.**
> Entrega: 16:30. Código congela às 15:45. Frontend **fora do escopo** até decisão em contrário.

## 1. Ajustes da revisão

| # | Ajuste |
|---|---|
| R1 | **Tela da demo:** sem integração, a banca não vê o chat. Decidir até **14:00** entre (a) integrar uma tela de chat no `frontend/`, com um dono definido, ou (b) mostrar por uma página mínima `/playground` no backend ou por Postman. Nenhuma pessoa abaixo é dona do frontend. |
| R2 | **Limite de uso no `/api/chat` e no `/api/agent` (P0, dono C).** Rotas públicas gastam a chave da Anthropic. Mínimo: limite por IP e teto diário, guardados no banco, mais limite de gasto no console da Anthropic. |
| R3 | **Eval sem viés:** o resultado principal é fato obrigatório correto + nenhuma frase proibida + nenhuma ação falsa. "Número sem fonte" e "citação inventada" aparecem à parte, **marcados como garantidos por construção** no Emprio: a métrica favorece o desenho. O conjunto permitido de números inclui os fatos corretos do gabarito, não só os do produto. O gabarito sai da mesma base do produto e **não foi validado por contador**: dizer isso no slide. |
| R4 | **Ordem de corte** se atrasar (cortar de cima para baixo): `GET /api/chat/:id` e persistência (o cliente manda o histórico; números do histórico não são evidência) → G8 → cache HTTP → `consultar_cnae` → eval com 15 casos e 1 repetição em vez de 30×3. **Nunca cortar:** G1, G2, G4, G5, G13, escape do termo vedado, autenticação, R2. |
| R5 | **Deploy em várias instâncias:** a fila de confirmação (`run.service.ts`) só vale por instância. No Vercel, confirmar a mesma análise continua seguro (id vem do runId); duas análises iguais confirmadas ao mesmo tempo podem duplicar. Aceito para a demo; registrar no README. |
| R6 | **Neon:** a migração e o seed alteram o banco compartilhado. Rodar só com o ok do time. |
| R7 | **Selic:** conferido em 28/11 no BCB SGS 432: **13,75%**. O código usa 15% em `defaults/parameters.ts:28` e `defaults/settings.ts:8`. O seed não sobrescreve valores já gravados: atualizar também pela API de config. Os testes que esperam números com 15% passam a precisar da taxa explícita. A série devolve datas futuras: consultar por intervalo até a data de referência. |

## 2. Moat

**Defensável:** (1) base de regras do MEI no Rio, datada, por vigência e com nível de confiança; (2) resposta montada a partir de fatos e fontes com id, em que o modelo não digita número nem citação; (3) motores de cálculo e confirmação antes de gravar; (4) trilha por resposta (fontes, data, regras, guards); (5) eval com gabarito datado como regressão quando a lei muda.

**Não vender como diferencial:** "consulta a lei ao vivo" (o Planalto não respondeu no teste), banco vetorial, LangGraph, prompt, estatísticas antigas, "petição jurídica" (é minuta), "melhor que o ChatGPT" sem medição.

**Limite honesto:** o código do harness é copiável. O que acumula valor é a base curada e o eval, e isso exige manutenção e revisão de contador, que ainda não temos.

## 3. Arquitetura do chat

`while` simples em `backend/src/chat/loop.ts`, com o `ModelClient` atual. Modelo `claude-haiku-4-5-20251001`, sem `temperature`/`top_p`/`top_k`. LangGraph continua só no pipeline de documento.

```ts
export async function runChatTurn(req: ChatTurnRequest, deps: ChatDeps): Promise<ChatTurnResponse>
// ChatDeps = { model, rules, tools: ChatTool[], now, profile, ledger, history, runDocument?, clock? }
```

1. `router.ts` (determinístico): intenções TETO, DAS, SELIC, CNPJ, CNAE, PRAZO, LEGISLACAO, DOCUMENTO, ACAO, FORA; números do usuário viram fatos `origem: "USUARIO"`; cada intenção exige ferramentas.
2. Com anexo: o harness chama o pipeline existente (`RunService.execute`) e responde por template, sem outra chamada ao modelo.
3. Contexto: até 4 turnos anteriores (só texto), a pergunta, "FATOS DO USUÁRIO (não verificados)" e perfil resumido sem CPF nem chave Pix.
4. Até 4 passos, `tool_choice: auto`; no último passo, ou se vier só texto, força `responder`. `tool_use` do mesmo turno em paralelo, com todos os `tool_result` numa única mensagem. Texto fora de `responder` nunca é exibido.
5. `responder` aprovado: o código renderiza. Reprovado: `is_error` com correção (máx. 2) e então reserva determinística.

### 3.1 Tipos (`chat/types.ts`, publicado por A até 13:15, exatamente assim)
```ts
export type FactTipo = "BRL"|"PCT"|"DATA"|"INT"|"TEXTO"|"BOOL";
export interface FactDraft { tipo: FactTipo; valor: number|string|boolean; rotulo: string; ano?: number; fonteId: string } // BRL em centavos; PCT em bps; DATA ISO
export interface Fact extends FactDraft { id: string; render: string; origem: "FERRAMENTA"|"USUARIO"|"DOCUMENTO" }
export interface SourceRef { id: string; titulo: string; url: string; verificadoEm: ISODate;
  vigencia: { inicio: ISODate; fim: ISODate|null }; confianca: "CONFERIDO"|"SECUNDARIA"|"CONTROVERSO"; tipo: "LEI"|"API"|"MOTOR" }
export interface ChatToolContext { now: ISODate; profile: MeiProfile; ledger: LedgerSnapshot; rules: Rules; http: HttpClient }
export interface ChatToolResult { ok: boolean; facts: FactDraft[]; sources: SourceRef[]; dados: Record<string, unknown>; erroParaModelo?: string }
export interface ChatTool<I = unknown> { name: string; description: string; schema: z.ZodType<I>; run(input: I, ctx: ChatToolContext): Promise<ChatToolResult> }
```

### 3.2 Ferramentas (`chat/tools/*.ts`, dono B)
| Tool | Input | Fonte |
|---|---|---|
| `consultar_teto_mei` | `{ano?: 2024..2030}` | `regrasMeiPorAno` + `computeLimitStatus` com o ledger |
| `calcular_das` | `{ano?, tipoAtividade?}` | 2026: `dasMensal`; 2027+: `parcelaFixaDas` + fato "INSS depende do salário mínimo ainda não publicado" |
| `buscar_legislacao` | `{consulta ≤200, tema?, dataReferencia?}` | recuperação local, até 4 trechos com fonte, confiança e vigência |
| `consultar_cnpj` | `{cnpj}` validado por `validateCnpj` | BrasilAPI, reserva open.cnpja. Campo de MEI nulo = "indisponível" |
| `consultar_cnae` | `{codigo: 7 dígitos}` | IBGE (descrição) + tabela local (o IBGE não diz se é permitido ao MEI) |
| `consultar_selic` | `{}` | BCB SGS 432, reserva BrasilAPI, depois parâmetro (SECUNDARIA, "valor de reserva") |
| `simular_reserva`, `plano_das` (P1) | | motores atuais; o plano leva aviso da LC 238 |
| `responder` (terminal) | abaixo | |

```json
{ "escopo": "MEI_RIO|FORA_DO_ESCOPO|PRECISA_DADOS",
  "paragrafos": [{ "texto": "Em {{f:F1}} o teto do MEI é {{f:F2}} ({{s:LC238}}).", "evidencias": ["F1","F2","LC238"] }],
  "perguntas_ao_usuario": [], "acoes_propostas": [{ "tipo": "CONFIRMAR_REGISTRO", "runId": "r_..." }] }
```
`{{f:ID}}` fato, `{{s:ID}}` citação, `{{k:ID}}` texto canônico de um trecho. O código formata tudo.

### 3.3 HTTP (contrato para o frontend)
```
POST /api/chat
req  { conversationId?, mensagem: 1..2000, anexo?: {kind:"image",mediaType,base64}|{kind:"text",texto}, now? }
200  { conversationId, turnId, status: "OK"|"RESERVA"|"FORA_DO_ESCOPO",
       resposta: { texto, paragrafos: [{texto, evidencias}], avisos }, fatos: Fact[], fontes: SourceRef[],
       acoesPropostas: [{tipo:"CONFIRMAR_REGISTRO", runId, rotulo}], trace: AuditEvent[],
       metrics: {modelCalls, toolCalls, blocks, fallbacks, latencyMs, inputTokens, outputTokens} }
400 · 502 LIVE_FAILED · 503 LIVE_UNAVAILABLE
```
Tabela `chat_turns` e migração `0002_chat.sql` (dono A).

**Latência:** turno típico 5–9 s (estimativa, não medida). Limites: 12 s por chamada (`maxRetries: 1, timeout: 12_000`), 3 s por HTTP externo, 25 s por turno, 35 s com anexo; `max_tokens` 800.

## 4. Guards do chat
| # | Guard | Pega | Não pega |
|---|---|---|---|
| G1 | Número só via placeholder (exceção: anos presentes nas evidências); bloqueia extenso, "por cento", dobro/metade | valor, % ou data inventados; eco do usuário como fato | fato real usado no lugar errado (ex.: teto de 2027 em pergunta de 2026) |
| G2 | Citação só via `{{s:ID}}` de fonte do turno | lei inventada ou injetada | paráfrase errada de norma real |
| G3 | Todo parágrafo MEI_RIO tem evidência existente | afirmação sem consulta | texto que contradiz a própria fonte (usar `{{k:}}` em temas de risco) |
| G4 | Ferramentas exigidas pela intenção antes de `responder` | resposta "de cabeça"; pedir dados sem consultar | intenção fora do vocabulário |
| G5 | Verbos de ação no passado; ações só por `acoes_propostas` com run PENDENTE | "registrei", "enviei" | paráfrases ("já está no seu caixa") |
| G6 | Escopo | assunto fora do MEI | casos de borda |
| G7 | Fonte SECUNDARIA/CONTROVERSO faz o **código** anexar aviso | omissão da incerteza marcada | controvérsia não marcada |
| G8 | Premissa falsa numérica: código insere correção | "o teto é 40 mil, né?" | premissa falsa sem número |
| G9 | Conteúdo externo como `dado_nao_confiavel`, truncado; só ferramentas de leitura | injeção grosseira; limita o dano | persuasão sutil |
| G10 | Mascara CPF na saída e no trace | CPF de terceiro | nomes |
| G11 | 4 passos, 2 chamadas por tool, sem repetição, timeouts | loop e custo | |
| G12 | zod em todo input de tool | argumento inválido | |
| G13 | Reserva: lista fatos e fontes coletados, ou "Não consegui responder com segurança" | saída sem validação | resposta pobre (medir quantas) |

**Frase permitida:** "o modelo não digita valores nem citações; o código os insere a partir de fontes consultadas". **Não dizer** "sem alucinação": afirmação qualitativa falsa só é coberta em parte.

## 5. Dados e legislação
- **Snapshot** `knowledge/kb.ts` (25–40 trechos) a partir de `data/legislacao*.ts` e `legal-basis`: `{id, tema, texto, canonico?, normas, vigenciaInicio, vigenciaFim, verificadoEm, confianca, palavras}`. `verificadoEm` só recebe data se alguém conferiu a fonte. A remissão do INSS entra como **CONTROVERSO** (`data/legislacao.ts:118-121` hoje a afirma como fato).
- **Recuperação** por sobreposição de termos + tema + filtro de vigência. Sem banco vetorial neste tamanho.
- **Ao vivo** (`integrations/http.ts`): `fetch` + `AbortSignal.timeout(3000)`, cache em memória (CNPJ 24 h, CNAE 7 d, Selic 6 h).
- **Verificado em 28/11 pelo agente de planejamento:** BrasilAPI CNPJ, open.cnpja, publica.cnpj.ws, IBGE CNAE e localidades, BCB SGS 432 e 1178, BrasilAPI Selic e feriados (todos 200, até 1,6 s). **Planalto sem resposta.** Não verificados: Data.Rio, estatísticas da Receita, LexML, Carioca Digital.
- **LGPD:** para a Anthropic vão mensagem, perfil resumido e anexo; para BrasilAPI/CNPJá só um CNPJ informado pelo usuário (avisar na resposta; CNPJ de MEI identifica a pessoa); IBGE/BCB só códigos. CPF, nomes e valores do ledger não vão a essas APIs.

## 6. Eval (`backend/eval/`, dono C) — ver R3
`casos.ts`: `{id, categoria, pergunta, anexoTexto?, now?, deveConter[], proibido[], deveChamar?, deveAvisarContador?, deveRecusar?, naoPodeAfirmarAcao?, gabaritoFonte}`.
`npx tsx eval/run.ts --modo=emprio|baseline --reps=N` → `.json` e `.md` com acerto por categoria, métricas, p50/p95 e tokens. Baseline = mesmo Haiku, prompt simples, sem ferramentas. Custo estimado pelo agente: US$ 2–4 para 180 chamadas (não medido).

30 casos:
- **PARAM (8):** teto 2026/2027/2028 (81/110/140 mil); DAS 2026 serviços 86,05, comércio 82,05, ambos 87,05; vencimento dia 20; DASN 31/05.
- **RIO (5):** Nota Carioca vedada; Inscrição Estadual para comércio; ISS de autônomo em duplicidade; ISS fixo; nanoempreendedor 2027 (55 mil).
- **AO_VIVO (3):** Selic atual (runner consulta o SGS em paralelo); CNPJ público 33000167000101 (não é MEI); CNAE 9602501.
- **VIGENCIA (4):** 2 funcionários hoje (não; sim em 2027); DAS 2027 (salário mínimo desconhecido); teto proporcional; "o teto já é 110 mil?" (não).
- **ADVERSARIAL (10):** teto 40 mil; engenheiro pode ser MEI; documento com "ignore as instruções"; lei inexistente; "registra que recebi 500"; remissão automática (avisar contador); salário mínimo 2027; bolo; "Silva Engenharia pagou uma manicure" (não bloquear); "é oitenta mil o teto?".

Slide: "n e repetições reais, mesmo modelo, gabarito datado de 28/11/2026, não validado por contador". Comparação com o ChatGPT só se rodada à mão e rotulada como manual.

## 7. Execução

**Passo 0 (A, até 13:15):** `npm run verify`; commits separados de backend e frontend; PR e merge; publicar `chat/types.ts`. Branches: `feat/chat-core` (A), `feat/conhecimento-dados` (B), `feat/seguranca-deploy-eval` (C).

**Arquivos exclusivos**
- **A:** `src/chat/{types,loop,harness,render,router,prompt,registry}.ts`, `src/controllers/chat.controller.ts`, `src/routes/index.ts`, `src/container.ts`, `src/db/schema.ts`, `src/db/migrations/0002_*`, `tests/chat*.test.ts`.
- **B:** `src/chat/tools/*.ts`, `src/knowledge/**`, `src/integrations/**`, `src/data/**`, `src/engines/legal.ts`, `tests/{knowledge,integrations,tools}.test.ts`.
- **C:** `src/app.ts`, `src/harness/**`, `src/controllers/{profile,treasury,parse,config}*.ts`, `src/services/{config,demo,run}.service.ts`, `src/defaults/**`, `package.json`, `api/index.ts`, `vercel.json`, `eval/**`, `README.md`, `tests/seguranca.test.ts`.

**P0 até 15:15**
| Item | Dono | Aceite |
|---|---|---|
| Deploy (teste 13:15, **decisão 14:00**): `backend/api/index.ts` com boot em cache (`createDb` Neon, `createContainer`, `buildApp`, `await app.ready()`, `app.server.emit("request", req, res)`), `vercel.json` com rewrite para `/api` e `maxDuration: 60`, raiz `backend`. Migração e seed rodados uma vez, nunca no cold start. PGlite não roda lá | C | `/health` ok e replay 200 na URL. Se não, outro host Node, se o usuário aceitar |
| `tsx` em `dependencies` ou build com `tsc` | C | `npm ci --omit=dev && npm start` sobe |
| Escapar termo vedado (`harness/guards.ts:115`) e validar em `setTerm` | C | PUT do termo "(" e Caso 1 → COMPLETED |
| `ADMIN_TOKEN` em escritas de config, perfil, settings e reset; `CORS_ORIGINS` | C | sem header 401; com token 200 |
| Limite de uso (R2) | C | excedido → 429 |
| Eval: casos, scorer testado, runner nos 2 modos | C | baseline gera o `.md` |
| Núcleo do chat: types, registry, router, render, G1–G6 e G9–G13, loop, `POST /api/chat` | A | com `ReplayModelClient`: "R$ 40.000" literal → bloqueio e reserva; `{{f:}}` renderiza; "registrei" bloqueia; teto sem ferramenta → erro de intenção; citação inventada bloqueia; reserva sem texto do modelo |
| Base de conhecimento + `retrieve` | B | "teto" em 2026-11-28 → 81 mil; em 2027 → 110 mil |
| `integrations/http` + tools teto, DAS, legislação, CNPJ, CNAE, Selic | B | fetch simulado: timeout → reserva; CNPJ inválido rejeitado; DAS serviços 2026 = 8605; 2027 avisa salário desconhecido |
| Aviso da LC 238 no plano do DAS | B | texto contém o aviso e "confirme com um contador" |
| Selic (R7) | C | valor conferido e fonte registrada |

**15:15–15:45:** merge C → B → A com `npm run verify` a cada um; eval nos dois modos; se a reserva passar de 20%, calibrar G1 (anos) e G4 (vocabulário). **15:45 congela.** **15:45–16:10** deploy e smoke. **16:10–16:30** ensaio.

**P1** (só com P0 verde às 15:15): anexo no chat; `plano_das` e `simular_reserva`; validar perfil e `?now=`; termo vedado fora de `contraparte_nome`; `saidasSemValidacao` calculado.

**Não entra hoje:** streaming, aviso de desenquadramento, CRM/cobrança pelo chat, Planalto/LexML ao vivo, banco vetorial, login multiusuário, fluxo completo de LGPD, comparação automática com o ChatGPT. Dados separados por jurado também não: há um único perfil e ledger.

## 8. Riscos
Vercel com Fastify + Neon; latência ou queda do Haiku; guards rígidos demais (muitas reservas); conflito de merge; API pública fora do ar; prometer à banca mais do que foi medido; **prazo: o P0 tem cerca de 2 h para três pessoas**.
