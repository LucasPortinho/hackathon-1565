# SPEC.md — Emprio (Infraestrutura de Defesa Fiscal & Financeira do MEI Carioca)

> **Status em 28/11/2026.** A **Parte I** (§1 a §3) é a spec original do hackathon e fica como registro histórico. Vários pontos dela já mudaram: ver [`docs/specs/ERRATA.md`](docs/specs/ERRATA.md) (por exemplo, o modelo agora é `claude-haiku-5-5`, há banco Postgres e login, e o produto principal é o chat em `/app`). A **Parte II** (§4 a §10, no fim do arquivo) traz a auditoria do copiloto contra a implementação atual, as lacunas, os critérios de aceite e o plano para produção. **Onde as duas partes divergirem, vale a Parte II.**

# Parte I — Spec do hackathon (histórico)
**Evento:** Builders Day · Hackathon 1565 × Taicor (Rio de Janeiro)
**Posicionamento:** "A Enter para o MEI carioca" — linha de montagem agêntica que ingere documentos bagunçados (notas, recibos, notificações da Prefeitura/Receita), audita regras legais/matemáticas em um Harness determinístico e gera peças prontas (Espelho Nota Carioca, Requerimento de Defesa/Regularização e Cobrança CRM).
**Stack:** Next.js 14+ (App Router), TypeScript, Tailwind CSS, Lucide Icons, Anthropic SDK (`claude-haiku-4-5-20251001`).
**Deploy:** Vercel (PWA Mobile-First + Desktop Responsive; persistência local com seed inicial e botão de reset).

---

## 1. Os 3 Motores do Emprio (Arquitetura Estilo Enter)

1. **Motor 1 — Blindagem & Emissão na Nota Carioca (Prevenção de Multa):**
   - Ingere foto de orçamento/nota física ou descrição de serviço no Rio.
   - Cruza com a matriz municipal da Nota Carioca (LC 116 / CNAEs permitidos ao MEI) e gera o espelho exato para emissão sem risco de bitributação ou desenquadramento retroativo.
2. **Motor 2 — Defesa & Regularização de Notificações (Contencioso Simplificado):**
   - Ingere foto ou texto de notificação fiscal (ex: cobrança indevida de ISS municipal, aviso de desenquadramento do Simples/MEI ou guia DAS em atraso).
   - Diagnostica o enquadramento, verifica prazos/valores determinísticos e redige uma **Peça Administrativa de Defesa / Plano de Regularização** pronto para protocolar no Carioca Digital ou Portal do Empreendedor.
3. **Motor 3 — Recuperação de Receita, CRM & Cofre Selic (Caixa Ativo):**
   - Alimenta automaticamente o CRM a partir das notas lidas, gera notificações de cobrança anti-calote para WhatsApp, monitora o teto anual do MEI (R$ 81.000/ano, sujeito a regra vigente) e simula o rendimento líquido da reserva atrelada à Selic.

---

## 2. Loop Agêntico (Claude Haiku) + Harness Determinístico

### 2.1. O Loop Agêntico (`MAX_STEPS = 5`)
O `claude-haiku-4-5-20251001` recebe a imagem (Base64) ou texto do usuário e decide autonomamente a sequência de ferramentas:
1. `classify_and_extract_document`: Classifica o caso (`NOTA_SERVICO_RECEITA` | `NOTA_INSUMO_DESPESA` | `NOTIFICACAO_DEFESA_FISCAL`) e extrai `contraparte_nome`, `contraparte_doc`, `descricao_fatos`, `bairro_rj`, `itens[]`, `valor_total`, `numero_auto_ou_guia`, `confianca_leitura`.
2. `audit_rio_fiscal_compliance`: Consulta a matriz determinística do Rio de Janeiro:
   - Se for serviço/nota: valida CNAE permitido ao MEI e código da Nota Carioca.
   - Se for notificação fiscal: identifica o fundamento legal da defesa (ex: isenção de ISS autônomo/MEI já recolhido via DAS fixo conforme LC 123/2006) e estrutura a peça administrativa.
3. `sync_crm_and_treasury`: Atualiza o CRM do empreendedor, recalcula o acumulado anual rumo ao teto MEI (R$ 81.000) e executa a projeção financeira composta na Selic.

### 2.2. Os 4 Guardrails do Harness (Código Puro — Bloqueio e Autocorreção)
O Harness intercepta toda chamada de ferramenta antes de aceitar o resultado:
1. **`MathIntegrityGuard`:** Verifica se `Math.abs(sum(itens) - valor_total) <= 0.05`. Se houver divergência na leitura da foto, bloqueia a ferramenta (`is_error: true`) e força o Haiku a reler a imagem e corrigir na próxima iteração.
2. **`CpfCnpjModulo11Guard`:** Valida dígitos verificadores de CPF/CNPJ via algoritmo Módulo 11. Bloqueia documentos inválidos e exige nova leitura.
3. **`MeiLegalBoundaryGuard`:** Tabela determinística de atividades vedadas ao MEI (engenharia, arquitetura, advocacia, medicina, psicologia, consultoria pura). Se o Haiku sugerir emissão de Nota Carioca para atividade vedada, o Harness bloqueia a emissão e força um alerta de risco de desenquadramento.
4. **`MeiLimitSentinel`:** Monitora o teto anual (R$ 81.000) e dispara alertas graduais em **80%** (Atenção) e **95%** (Risco crítico de desenquadramento).

---

## 3. Especificação das 4 Telas (PWA Mobile-First)

1. **Aba 1: Central Emprio (Ingestão + Peças Geradas)**
   - **Captura Multimodal:** Botão principal "Fotografar Nota / Notificação" (câmera traseira mobile com compressão Canvas `1000px` JPEG) + input de texto rápido ("Descreva o serviço ou cole a notificação...").
   - **Bandeja "Casos Reais do Rio (1 Clique para Jurados)":**
     - *Caso 1 — Nota com Erro de Soma (Autocorreção):* Foto/simulação de recibo de insumos em Botafogo onde os itens somam R$ 1.150,00 mas a primeira leitura diverge em R$ 50,00; o Harness bloqueia e o Haiku corrige ao vivo.
     - *Caso 2 — Defesa de Cobrança Indevida de ISS (Estilo Enter):* Notificação da Prefeitura cobrando ISS avulso de um MEI fotógrafo/técnico no Centro; o agente + Harness fundamentam na LC 123/2006 (ISS já pago no DAS) e geram a Petição Administrativa pronta para copiar.
     - *Caso 3 — Atividade Vedada + Estouro de Teto:* Consultoria de engenharia na Barra da Tijuca (R$ 15.000); o Harness barra o CNAE proibido e alerta sobre o impacto no teto anual de R$ 81.000.
   - **Card de Entrega ("Peça Gerada"):** Exibe o documento estruturado (Espelho Nota Carioca ou Petição de Defesa Administrativa) com botão **"Copiar Peça Oficial"** + resumo financeiro.

2. **Aba 2: Caixa & Selic (Blindagem Financeira)**
   - **Termômetro do Teto MEI (R$ 81.000/ano):** Barra segmentada (Verde < 80%, Âmbar 80–94%, Vermelho >= 95%), faturado acumulado e saldo disponível.
   - **Cofre Selic + Reserva DAS:** Reserva mensal obrigatória do DAS (R$ 86,05 para serviços em 2026) + slider interativo (% poupado) e taxa Selic configurável (padrão ilustrativo 11,25% a.a.) calculando rendimento líquido em 12 meses.

3. **Aba 3: CRM & Anti-Calote**
   - Carteira de clientes alimentada pelas notas lidas (LTV, qtd. de notas, badge `Recorrente` / `Novo`).
   - Botão **"Gerar Notificação de Cobrança WhatsApp"** com texto formal amigável e dados PIX.

4. **Aba 4: Audit Trail do Harness (Para a Banca Técnica)**
   - Timeline detalhada de cada passo do loop (`AGENT_PLAN` -> `TOOL_CALL` -> `HARNESS_BLOCK` -> `SELF_CORRECTION` -> `HARNESS_PASS`), mostrando exatamente como o Harness impediu alucinações matemáticas e jurídicas do Haiku.

---

# Parte II — Copiloto do MEI: auditoria e plano para produção (28/11/2026)

**Objetivo do produto.** Um copiloto financeiro, fiscal e jurídico do MEI que responde, **executa tarefas com confirmação**, organiza documentos e dinheiro e **avisa antes** do problema, com uma experiência simples.

**Método.** A SPEC, o `00-PRODUCT-ARCHITECTURE`, os FLOWs, a ERRATA e o PLANO-FASE-2 foram cruzados com o código do branch `feat/chat-tela`, incluindo as mudanças ainda não commitadas (login, conversas, painéis). Cada fluxo foi seguido de ponta a ponta: frontend → rota → controller → service → harness/ferramentas → banco → testes. Uma função só conta como pronta se o fluxo inteiro funciona e tem teste. Ter tela não basta.

**Linha de base.** `npm run verify` no backend passou: typecheck limpo e 173 testes. O eval (`docs/eval-2026-11-28.md`) deu 86/90 contra 64/90 do mesmo modelo sem o harness, em 30 casos, com gabarito **não validado por contador**. O frontend não tem testes.

Legenda: **✅** pronto e testado · **🟡** parcial (funciona no caminho feliz, ou só para a demo) · **🔴** ausente · **P0** impede produção · **P1** necessário para o copiloto · **P2** evolução.

## 4. Veredito

O núcleo de confiabilidade está bem resolvido para o tamanho do projeto. O modelo não digita números nem citações, os guards são determinísticos, nada é gravado sem confirmação e as regras ficam datadas e com vigência. **O produto ainda não está pronto para produção com usuários reais**, por três bloqueios:

1. **Não há isolamento entre contas.** O login existe, mas perfil, notas, despesas, runs e settings são **um conjunto global**. Duas pessoas logadas veem e alteram o mesmo faturamento (§6, S1).
2. **A LGPD não está implementada.** Conversas, documentos e dados de terceiros (CPF e CNPJ de clientes) ficam gravados sem prazo de retenção, sem exclusão da conta e sem consentimento. O perfil completo, com a chave Pix, vai para o modelo (§6, L1 a L4).
3. **A cobertura de formatos e de ações é estreita.** Só entram fotos JPEG/PNG e texto. O chat não executa nenhuma ação: só o pipeline de documento propõe registros. A "emissão" de nota é um espelho para copiar (§5).

## 5. Matriz de capacidades: SPEC × implementação

### 5.1 Notas fiscais

| Etapa | Estado | Evidência | Lacuna |
|---|---|---|---|
| Recebimento | 🟡 | Foto no chat ([ChatApp.jsx:132](frontend/src/chat/ChatApp.jsx#L132), compressão de 1000 px). `anexo.kind: "text"` só pela API | Sem PDF (DANFSe), sem XML da NFS-e nacional, sem várias páginas, sem vários arquivos. A interface não tem como colar um documento como anexo |
| Leitura e extração | ✅ | `classify_and_extract_document` com `MathIntegrityGuard`, `CpfCnpjModulo11Guard` (inclui CNPJ alfanumérico), `LegalCitationGuard` e `CrossStepConsistencyGuard` ([harness/](backend/src/harness/)) | `confianca_leitura` é extraída e **nunca usada** ([harness/index.ts:52](backend/src/harness/index.ts#L52)): uma leitura ruim passa como boa |
| Interpretação | 🟡 | Três casos: receita, despesa e notificação | Nota **recebida** de fornecedor (despesa com NFS-e) não se distingue de recibo. Não há número nem chave da nota |
| Data do registro | 🔴 | `dataEmissao: now` ([harness/index.ts:299](backend/src/harness/index.ts#L299)) | O registro usa a data da análise, não a `data_documento`. Uma nota de dezembro lida em janeiro conta no **teto do ano errado** |
| Duplicidade | 🟡 | `findDuplicate` por cliente, valor e data ([duplicates.ts](backend/src/engines/duplicates.ts)) | Como a data é a da análise, **o mesmo documento enviado em outro dia não é detectado**. Não há hash do arquivo nem número da nota |
| Emissão | 🔴 | Só o espelho (rascunho) para copiar ([espelho.ts](backend/src/engines/espelho.ts)) | Não há emissão no Emissor Nacional, número da NFS-e, status "emitida" ou cancelamento. O faturamento é registrado **antes** de qualquer emissão |

### 5.2 Assistência jurídica e tributária

| Item | Estado | Evidência | Lacuna |
|---|---|---|---|
| Resposta com base na legislação | ✅ | 36 trechos datados, com vigência e confiança ([kb.ts](backend/src/knowledge/kb.ts)). Guards G1 a G14 ([chat/harness.ts](backend/src/chat/harness.ts)) | A busca é por sobreposição de termos, sem sinônimos. O próprio eval avisa que a vantagem pode estar superestimada fora dos 30 casos |
| Fontes verificáveis | 🟡 | `fontes[]` com URL, `verificadoEm` e confiança, com selo na interface ([Answer.jsx:114](frontend/src/chat/Answer.jsx#L114)) | Várias fontes têm `verificadoEm: null`. `EMPRIO_ALERTAS` aponta para `emprio.local` |
| Jurisprudência | 🔴 | Nenhuma entrada na base | Ausente. A própria SPEC já evita prometer isso (PLANO-FASE-2 §2) |
| Obrigações do MEI | 🟡 | DAS no dia 20 e DASN em 31/05 existem como trechos da base | Não há calendário da pessoa, nem estado "DAS de outubro pago?", nem lembrete |
| Defesa administrativa | 🟡 | Petição para `ISS_AVULSO_MEI` com prazo calculado ([legal.ts](backend/src/engines/legal.ts)) | `DAS_EM_ATRASO` só gera estimativa. `AVISO_DESENQUADRAMENTO` e `OUTRO` não geram peça. Ninguém revisou as minutas |
| Atualização da base | 🔴 | Feita à mão no código | Não há dono, rotina, alerta de vigência que vence nem revisão de contador. Planalto e LexML não respondem ao vivo |

### 5.3 Gestão financeira

| Item | Estado | Evidência | Lacuna |
|---|---|---|---|
| Registro com confirmação | ✅ | `POST /api/runs/:id/confirm`: idempotente, avisa duplicata e é serializado por instância ([run.service.ts](backend/src/services/run.service.ts)) | A fila só vale por instância (R5) |
| Registro a partir da conversa | 🟡 | `isDocumentRequest` por regex ([router.ts](backend/src/chat/router.ts)) manda frases como "fiz um serviço de R$ 450 pro João" ao pipeline | O loop de perguntas **nunca propõe ação** (`pendingRunIds: new Set()` em [loop.ts:250](backend/src/chat/loop.ts#L250)). Uma frase fora da regex ("o João me pagou 450 ontem") não vira registro |
| Corrigir ou excluir um registro | 🔴 | Não há rota | Um registro errado só sai com o reset da demo. Não há desfazer |
| Separação por conta | 🔴 | `profile.id = "default"` e notas, despesas e runs sem `user_id` ([data.repo.ts:13](backend/src/repositories/data.repo.ts#L13)) | Ver S1 |
| Painel | 🟡 | O Painel e Finanças leem a API ([Panels.jsx:137](frontend/src/chat/Panels.jsx#L137)) | Despesa sem categoria. Não há recebido × a receber, extrato bancário ou importação de planilha |

### 5.4 Inteligência financeira

| Item | Estado | Evidência | Lacuna |
|---|---|---|---|
| Teto e projeção | ✅ | 5 níveis, teto proporcional e projeção anual (`computeLimitStatus`). O chat explica que 80%/95% são alertas do app | — |
| Simulações | ✅ | `simular_faturamento`, `simular_reserva`, `plano_das`, Selic do BCB com reserva | — |
| CRM e cobrança | ✅ | Carteira, atraso e mensagem com link `wa.me` (nada é enviado) | — |
| Alertas preventivos | 🔴 | Só aparecem quando a pessoa abre o painel ou pergunta | Não há job agendado nem notificação (push, e-mail ou WhatsApp), e nada chega a quem não abre o app |
| Insights personalizados | 🔴 | — | Não há análise de sazonalidade, concentração de clientes, margem, despesas recorrentes ou "você deve passar do teto em março" com ação sugerida |
| Controle do DAS | 🔴 | O cartão mostra o valor e o vencimento ([Panels.jsx:97](frontend/src/chat/Panels.jsx#L97)) | Não registra que o DAS foi pago por competência, então não há alerta de atraso |

### 5.5 Processamento de arquivos

| Formato | Estado | Observação |
|---|---|---|
| JPEG/PNG | ✅ | Comprimido no navegador. O limite do corpo é 5 MB |
| Texto colado | 🟡 | Só pela API, não pela interface |
| PDF | 🔴 | O schema recusa ([contract.ts:9](backend/src/chat/contract.ts#L9)). A API da Anthropic aceita PDF como bloco `document` |
| XML da NFS-e/NF-e | 🔴 | É o formato mais confiável (dados estruturados, sem leitura por IA) e não é aceito |
| Planilha/CSV/OFX | 🔴 | Sem importação de extrato ou faturamento |
| HEIC (iPhone) | 🟡 | Depende de o navegador decodificar a imagem antes do canvas. Não foi testado |
| Validação de arquivo | 🔴 | Não confere tipo real (magic bytes), tamanho por arquivo nem hash para deduplicar |

### 5.6 Capacidade agêntica

| Item | Estado | Lacuna |
|---|---|---|
| Ferramentas de leitura | ✅ | 12 ferramentas, com schema estrito, zod, limite de chamadas e cache por turno |
| Ações com confirmação | 🟡 | Só "registrar nota/despesa", e só pelo pipeline de documento |
| Ações faltando | 🔴 | Marcar nota como paga, corrigir ou excluir registro, marcar DAS pago, agendar lembrete, preparar cobrança **e** registrar o envio, editar o perfil. Nenhuma pelo chat |
| Modelo de ação | 🔴 | Não há um tipo genérico de "ação proposta" (tipo, prévia, quem confirma, expiração, desfazer). `acoesPropostas` só conhece `CONFIRMAR_REGISTRO` |

### 5.7 Integração entre funcionalidades

| Item | Estado | Lacuna |
|---|---|---|
| Chat ↔ painel | 🟡 | O registro confirmado aparece no painel. O painel tem "Perguntar no chat" |
| Chat ↔ documentos anteriores | 🔴 | Não há repositório de documentos. O modelo não consegue consultar "a notificação que mandei semana passada". Runs não se ligam à conversa nem à pessoa |
| Contexto da conversa | 🟡 | 8 mensagens do banco, como contexto e não como evidência (correto). O turno de documento não usa histórico |
| Perfil no contexto | 🟡 | O chat recebe o resumo. O pipeline recebe o **perfil inteiro**, incluindo a chave Pix ([graph.ts:44](backend/src/agent/graph.ts#L44)) |

## 6. Achados transversais

### Segurança

| # | Gravidade | Achado | Evidência | Consequência |
|---|---|---|---|---|
| S1 | **P0** | Dados de negócio sem dono: perfil, notas, despesas, runs e settings são globais | [data.repo.ts](backend/src/repositories/data.repo.ts), [schema.ts](backend/src/db/schema.ts) | Qualquer conta lê o faturamento e os clientes das outras, confirma runs alheios (`/api/runs/:id/confirm`), marca notas como pagas e troca o perfil |
| S2 | **P0** | `PUT /api/profile` e `PUT /api/settings` saíram das rotas de administração e passaram a exigir só sessão | [security.ts:30](backend/src/security.ts#L30) (diff não commitado) e [seguranca.test.ts:51](backend/tests/seguranca.test.ts#L51) | Junto com S1, qualquer usuário muda a **data de referência** (`demoNow`), a Selic e o Chaos **de todos**. O README ainda diz que essas rotas exigem token |
| S3 | **P0** | `GET /api/runs` lista os runs de todos, com entregáveis (nome e documento de clientes) | [run.service.ts:163](backend/src/services/run.service.ts#L163) | Vazamento de dados de terceiros entre contas |
| S4 | P1 | O teto diário é **um contador só** para todos e fica em memória | [security.ts:65](backend/src/security.ts#L65) | Uma pessoa esgota a cota de todas. Num deploy com várias instâncias o limite se multiplica. Não há cota por usuário |
| S5 | P1 | Não há cadastro, recuperação de senha nem verificação de e-mail. O único usuário vem do seed | [auth.service.ts](backend/src/services/auth.service.ts) | Não dá para ter usuários reais |
| S6 | P1 | O anexo não é validado além do schema (tipo real, tamanho, número de pixels) | [contract.ts:9](backend/src/chat/contract.ts#L9) | Um arquivo maior ou malformado vira erro 502 genérico e gasta tokens |
| S7 | P2 | A sessão de 30 dias não é renovada nem revogada ao trocar a senha, e não há lista de sessões | [auth.service.ts](backend/src/services/auth.service.ts) | Um token roubado vale por 30 dias |

### LGPD

| # | Gravidade | Achado |
|---|---|---|
| L1 | **P0** | `messages.data` grava a `ChatResponse` inteira, incluindo `documento` com nome e CPF/CNPJ do cliente ([conversation.service.ts:52](backend/src/services/conversation.service.ts#L52)). Isso contraria o P12 do `00-PRODUCT-ARCHITECTURE` ("nada é persistido"), que precisa ser reescrito |
| L2 | **P0** | Não há exclusão da conta nem exportação dos dados. Apagar uma conversa **não apaga** os runs nem os registros ligados a ela (não há vínculo) |
| L3 | **P0** | Não há aviso de privacidade, base legal nem registro do envio de imagens e textos ao provedor do modelo. Isso inclui dados de **terceiros** (clientes do MEI) |
| L4 | P1 | O pipeline manda ao modelo o perfil inteiro com a chave Pix e o CNPJ ([graph.ts:44](backend/src/agent/graph.ts#L44)). A regra do PLANO-FASE-2 §3 ("perfil resumido, sem CPF nem Pix") só é seguida no chat |
| L5 | P1 | Não há política de retenção (conversas, runs e sessões vencidas só são limpas no login). Os logs podem receber mensagens de erro com conteúdo |

### Confiabilidade e casos de borda

| # | Gravidade | Achado |
|---|---|---|
| C1 | **P0** | Data do registro = data da análise (ver 5.1). Afeta o teto, o CRM, a deduplicação e o vencimento |
| C2 | P1 | A confiança de leitura não é usada. Foto borrada ou documento cortado deveria virar `NEEDS_REVIEW` com o campo ilegível apontado |
| C3 | P1 | A decisão "documento × pergunta" é por regex ([router.ts](backend/src/chat/router.ts)). Há falsos negativos: "o João me pagou 450 ontem" vira pergunta e não gera registro. Há falsos positivos: qualquer mensagem com mais de 200 caracteres que cite "R$" ou "CNPJ" vai ao pipeline, mesmo sendo pergunta. Não há teste com frases reais |
| C4 | P1 | Turno de 30 s, sem streaming e com timeout de 60 s no proxy do Next. Num documento ao vivo com autocorreção, o p95 não foi medido |
| C5 | P1 | A fila de confirmação e o cache HTTP valem por instância. Duas confirmações simultâneas em instâncias diferentes podem duplicar (R5) |
| C6 | P1 | O frontend não tem testes, e os fluxos de confirmação, duplicata e "agora não" não têm teste E2E |
| C7 | P2 | Virada de ano: notas de dezembro confirmadas em janeiro, DAS de dezembro que vence em janeiro e teto proporcional no ano de abertura não têm teste com `now` em 01/01 |
| C8 | P2 | O protótipo (`/prototipo`, `Assistant.jsx`) usa valores fixos e textos roteirizados. Não pode ser mostrado como o produto sem o selo "simulado" (ele já tem o selo; manter) |

## 7. Critérios de aceite

Cada critério vira pelo menos um teste automatizado. Os ids seguem o padrão do `TEST-PLAN.md`.

### 7.1 Contas e isolamento (P0)
- **CA-ISO-1** Duas contas A e B. Uma nota confirmada por A não aparece em `GET /api/ledger`, `/api/crm/clients`, `/api/treasury/limit` nem `/api/runs` de B.
- **CA-ISO-2** B chamando `POST /api/runs/{run de A}/confirm`, `POST /api/ledger/notas/{nota de A}/pagar` ou `GET /api/runs/{run de A}` → 404 (não 403, para não revelar que o recurso existe).
- **CA-ISO-3** `PUT /api/settings` de A não muda o `now` nem a Selic de B. `demoNow` e `chaosCaso1` só com `x-admin-token`.
- **CA-ISO-4** Cadastro com e-mail verificado, recuperação de senha com token de uso único que expira em 1 h, e todas as sessões revogadas ao trocar a senha.
- **CA-ISO-5** Limite de uso por usuário (por minuto e por dia), guardado no banco: a 2ª instância vê o mesmo contador.

### 7.2 LGPD (P0)
- **CA-LGPD-1** `DELETE /api/account` apaga usuário, sessões, conversas, mensagens, runs, documentos, notas e despesas. Um teste confere 0 linhas com o `user_id` em cada tabela.
- **CA-LGPD-2** `GET /api/account/export` devolve JSON com todos os dados da pessoa.
- **CA-LGPD-3** Nenhum payload enviado ao modelo contém `chavePix`. CPF de terceiro só vai quando faz parte do documento enviado. Teste por *snapshot* do `createMessage`.
- **CA-LGPD-4** Retenção configurável: runs e documentos sem confirmação são apagados em N dias (padrão 90). Um job testado com relógio injetado.
- **CA-LGPD-5** O primeiro uso mostra um aviso de tratamento de dados (o que vai ao provedor do modelo e por quê) e grava o aceite com data e versão.

### 7.3 Documentos e notas (P0/P1)
- **CA-DOC-1 (P0)** O registro usa `data_documento` quando ela é válida e está no passado. Sem data, pergunta à pessoa. Teste: documento de 2026-12-20 analisado em 2027-01-05 entra no teto de 2026.
- **CA-DOC-2 (P0)** A deduplicação usa o hash SHA-256 do arquivo e, quando existir, o número ou chave da nota. Teste: a mesma foto em dias diferentes → `possivelDuplicata`.
- **CA-DOC-3 (P1)** `confianca_leitura < 0,6` ou campo obrigatório nulo → `NEEDS_REVIEW` com a lista de campos a conferir. Nada é proposto para registro. Texto digitado ou colado não tem leitura incerta: ali, confiança baixa só passa se o código achar o valor extraído escrito no próprio texto. Teste: "Emite uma nota de 620 pro Condomínio Mar Azul" com confiança 0,5 → espelho; o mesmo valor numa foto com confiança 0,5 → `NEEDS_REVIEW`.
- **CA-DOC-4 (P1)** O chat aceita PDF de até 10 páginas e 10 MB. Arquivo com tipo real diferente do declarado → 400 `UNSUPPORTED_FILE`.
- **CA-DOC-5 (P1)** XML da NFS-e nacional é lido **sem o modelo** (parser determinístico): número, data, prestador, tomador, valor e código de serviço. Teste com XMLs de exemplo do padrão nacional.
- **CA-DOC-6 (P1)** Todo arquivo aceito vira um registro em `documentos` (dono, tipo, hash, data, run, status) e pode ser consultado pela ferramenta `buscar_documentos`.
- **CA-DOC-7 (P2)** Importação de CSV/OFX de extrato com prévia linha a linha. Nada é gravado sem confirmação.

### 7.4 Ações (P1)
- **CA-ACT-1** Tipo único `AcaoProposta { id, tipo, previa, expiraEm, reversivel }` para: registrar receita ou despesa, marcar nota paga, marcar DAS pago, corrigir ou excluir registro e criar lembrete.
- **CA-ACT-2** O loop de perguntas pode **propor** ações por ferramentas `propor_*`. O código cria a ação pendente e o guard G5 continua bloqueando o verbo no passado. Teste: "o João me pagou a nota de outubro" → ação "marcar como paga" com a nota certa e nada gravado.
- **CA-ACT-3** Toda ação confirmada pode ser desfeita em até 24 h, e o desfazer fica na trilha.
- **CA-ACT-4** Uma ação expirada ou de outra conta → 409/404. Confirmar duas vezes não duplica (já vale para registros).

### 7.5 Inteligência e alertas (P1/P2)
- **CA-INT-1 (P1)** Job diário por conta gera alertas idempotentes por chave (ex.: `TETO_80_2026`): teto em 80%, 95% e 100%, projeção acima do teto, DAS a vencer em 3 dias ou vencido, cliente com mais de 15 dias de atraso e prazo de defesa com menos de 5 dias.
- **CA-INT-2 (P1)** O alerta aparece no painel e no início do chat ("3 coisas para hoje"), cada um com uma ação sugerida.
- **CA-INT-3 (P1)** Registro de DAS pago por competência (manual ou a partir do comprovante). O alerta de atraso some quando o DAS é pago.
- **CA-INT-4 (P2)** Insights com número e fonte (fato do ledger): os 3 maiores clientes e a fatia de cada um, a variação do mês contra a média e o mês previsto para chegar a 80%. Os números passam pelo mesmo render de fatos do chat.
- **CA-INT-5 (P2)** Notificação fora do app (e-mail ou push), com opt-in e limite de 1 por dia.

### 7.6 Jurídico e tributário (P1)
- **CA-LEG-1** Toda fonte da base tem `verificadoEm`, ou aparece como "não conferida" na interface. Um teste falha se uma fonte `CONFERIDO` tiver `verificadoEm: null`.
- **CA-LEG-2** Um teste falha quando um trecho tem `vigenciaFim` a menos de 30 dias da data atual sem um sucessor cadastrado.
- **CA-LEG-3** Eval ampliado para pelo menos 100 casos, com **pelo menos 30 escritos por quem não viu a base** e gabarito revisado por contador. É uma regressão obrigatória no CI e não cai mais de 2 pontos.
- **CA-LEG-4** Jurisprudência só entra com fonte primária (número do processo, tribunal, data e URL oficial), confiança própria e o aviso "decisão de caso concreto". Até isso existir, o assistente diz que não consulta jurisprudência.
- **CA-LEG-5** Minutas de `DAS_EM_ATRASO` e `AVISO_DESENQUADRAMENTO` revisadas por contador ou advogado antes de ligadas. Até lá, a resposta orienta e não gera peça.

### 7.7 Confiabilidade (P1)
- **CA-REL-1** Roteamento documento × pergunta com pelo menos 60 frases reais rotuladas, acerto ≥ 95% e nenhum registro proposto para pergunta.
- **CA-REL-2** p95 de pergunta < 10 s e de documento < 25 s, medidos em 50 execuções ao vivo. Acima disso, streaming de estado ("lendo…", "conferindo…").
- **CA-REL-3** Testes E2E do frontend (Playwright): login, pergunta, foto → confirmar, duplicata, "agora não", painel atualizado e excluir conversa.
- **CA-REL-4** Testes com `now` em 01/01, 31/12 e 20 de cada mês, e no ano de abertura.

## 8. Plano de implementação priorizado

A ordem respeita as dependências: sem isolamento (fase 0) nada do resto pode ir a produção.

### Fase 0 — Base para produção (P0)
| # | Entrega | Aceite | Arquivos principais |
|---|---|---|---|
| 0.1 | `user_id` em `profile`, `notas`, `despesas`, `runs` e `config` com escopo `setting.*` por conta. Migração `0003` que leva os dados atuais ao usuário da demo. Repositórios sempre filtram por `userId` | CA-ISO-1, 2, 3 | `db/schema.ts`, `repositories/*`, `services/*`, controllers |
| 0.2 | `demoNow` e `chaosCaso1` voltam a exigir o token. O README é corrigido | CA-ISO-3 | `security.ts`, `README.md` |
| 0.3 | Data do registro = data do documento, com pergunta quando ela falta. Hash do arquivo para deduplicar | CA-DOC-1, 2 | `harness/index.ts`, `engines/duplicates.ts` |
| 0.4 | Perfil resumido também no pipeline (sem Pix) | CA-LGPD-3 | `agent/graph.ts` |
| 0.5 | Excluir e exportar a conta. `runs.conversation_id` e `user_id` com `on delete cascade` | CA-LGPD-1, 2 | `account.controller.ts`, schema |
| 0.6 | Aviso de privacidade e aceite gravado. Retenção com job | CA-LGPD-4, 5 | frontend `/app`, `services/` |
| 0.7 | Cadastro, verificação de e-mail e recuperação de senha. Limite de uso por usuário no banco | CA-ISO-4, 5 | `auth.service.ts`, `security.ts` |

### Fase 1 — Copiloto que age (P1)
| # | Entrega | Aceite |
|---|---|---|
| 1.1 | Tabela `acoes` e tipo `AcaoProposta`. Ferramentas `propor_registro`, `propor_pagamento_nota`, `propor_das_pago` e `propor_correcao`. Desfazer em 24 h | CA-ACT-1 a 4 |
| 1.2 | Tabela `documentos` com upload de PDF (bloco `document` da API) e validação de tipo e tamanho. Ferramenta `buscar_documentos` | CA-DOC-4, 6 |
| 1.3 | Parser determinístico de XML da NFS-e nacional, sem o modelo, com os mesmos guards | CA-DOC-5 |
| 1.4 | Usar `confianca_leitura` e listar os campos a conferir | CA-DOC-3 |
| 1.5 | DAS por competência (pago / a pagar) | CA-INT-3 |
| 1.6 | Job de alertas e o "3 coisas para hoje" no chat e no painel | CA-INT-1, 2 |
| 1.7 | Conjunto de frases rotuladas e roteador calibrado (regex + desempate pelo modelo só para classificar, com schema fechado) | CA-REL-1 |
| 1.8 | Fontes com `verificadoEm` completo, testes de vigência e eval com 100 casos e revisão de contador | CA-LEG-1 a 3 |
| 1.9 | Playwright E2E e testes de virada de ano | CA-REL-3, 4 |

### Fase 2 — Inteligência e alcance (P2)
| # | Entrega | Aceite |
|---|---|---|
| 2.1 | Insights com fatos do ledger | CA-INT-4 |
| 2.2 | Notificações fora do app com opt-in | CA-INT-5 |
| 2.3 | Importação de CSV/OFX | CA-DOC-7 |
| 2.4 | Streaming de estado | CA-REL-2 |
| 2.5 | Minutas de DAS em atraso e desenquadramento, depois da revisão profissional | CA-LEG-5 |
| 2.6 | Jurisprudência com fonte primária, só se a fase 1.8 mostrar demanda | CA-LEG-4 |

## 9. Decisões (tomadas em 28/11/2026, a pedido do time)

| # | Decisão | O que foi decidido | Consequência |
|---|---|---|---|
| D-1 | Emitir a NFS-e de verdade? | **Não por agora.** O Emprio prepara o espelho, e a nota já emitida entra pelo **XML** (lido sem o modelo, com número e chave). A API nacional exige o certificado digital da pessoa: avaliar depois da fase 1 | Não dizer "emite sua nota". O XML substitui o "status emitida?" |
| D-2 | O registro conta no teto quando? | **Na data do documento** (competência da NFS-e, data de emissão da NF-e, data do recibo). Sem data válida, a data da análise | Decisão conservadora (alerta mais cedo). **Validar com contador**: se a regra for por recebimento, troca-se `dataRegistro` em `harness/index.ts` |
| D-3 | LGPD e o provedor do modelo | Aviso versionado e aceite gravado. **O arquivo não é guardado** (só tipo, hash e dados lidos). Retenção de 90 dias para análises não confirmadas e 1 ano para conversas paradas. Sem chave Pix nem nome no que vai ao modelo | Falta o contrato de tratamento de dados com o provedor (jurídico) e revisar o texto do aviso com advogado |
| D-4 | Revisão profissional | Continua pendente: sem contador e advogado, o gabarito, as minutas e a base seguem marcados como "não validados" | As fases 1.8 (parte do eval) e 2.5 não fecham |
| D-5 | Jurisprudência | **Não prometer.** O assistente não consulta jurisprudência | Reavaliar na fase 2.6 |
| D-6 | Dependências para ler arquivos | **Nenhuma nova.** DOCX/XLSX lidos com um leitor de ZIP próprio (`zlib`); PDF e imagem vão ao modelo como bloco `document`/`image` | Evita o pacote `xlsx` do npm (vulnerabilidades conhecidas) |
| D-7 | Ações pelo chat | O chat **propõe**, o código valida o alvo e a pessoa confirma num botão. Desfazer em 24 h para registros; excluir pede confirmação | Sem tabela de ações pendentes: as rotas são idempotentes e por conta |
| D-8 | Cota de uso | Por conta e por dia, **no banco** (200 por padrão), mais IP/minuto e uma trava global por instância | Uma pessoa não esgota a cota das outras |

## 10. Status de implementação (28/11/2026, fim da tarde)

`npm run verify` no backend: typecheck limpo e **234 testes** (eram 173). Migrações novas: `0003` (dados por conta, outra sessão), `0004` (hash, tipo e conversa no run; aceite de privacidade), `0005` (DAS pago, alertas dispensados) e `0006` (cota diária). **0003–0005 já aplicadas no Neon; 0006 ainda não** (sem ela, `/api/chat` dá 500 no Neon).

| Item | Estado | Onde | Testes |
|---|---|---|---|
| 0.1 Dados por conta | ✅ | migração 0003, repositórios e serviços com `userId` | `seguranca.test.ts`, `pendencias-api.test.ts` |
| 0.2 `demoNow`/`chaosCaso1` só com token; README | ✅ | `profile.controller.ts` | `seguranca.test.ts`, `cota.test.ts` |
| 0.2b Preferências de reserva por conta | ✅ | `settings.service.ts` (chaves `user.<id>.setting.*`) | `cota.test.ts` |
| 0.3 Data do documento e hash do arquivo | ✅ | `harness/index.ts` (`dataRegistro`), `engines/arquivos.ts`, `run.service.ts` | `documento-data.test.ts`, `lgpd-documentos.test.ts` |
| 0.4 Perfil resumido no pipeline | ✅ | `agent/graph.ts` (`profileForModel`) | `documento-data.test.ts` |
| 0.5 Exportar e apagar conta; conversa leva as análises não confirmadas | ✅ | `account.service.ts`, `conversation.service.ts` | `lgpd-documentos.test.ts`, `cota.test.ts` |
| 0.6 Aviso de privacidade e retenção | ✅ | `defaults/privacidade.ts`, `Privacy.jsx`, `server.ts`, `POST /api/admin/retencao` | `lgpd-documentos.test.ts` |
| 0.7 Cota por conta no banco | ✅ | `security.ts`, `UsageRepo` | `cota.test.ts` |
| 0.7 Cadastro, verificação de e-mail, recuperação de senha | 🔴 | — | Depende de um provedor de e-mail e do fluxo de cadastro do MEI (perfil inicial). Próximo item |
| 1.1 Ações propostas, desfazer, corrigir e excluir | ✅ | `chat/tools/conta.ts` (`preparar_acao`), `ledger.controller.ts`, `RunService.undo` | `chat-acoes.test.ts`, `pendencias-api.test.ts` |
| 1.2 PDF; documentos anteriores no chat | ✅ | `contract.ts`, `buscar_documentos` (resumo dos runs) | `lgpd-documentos.test.ts`, `chat-acoes.test.ts` |
| 1.3 XML de NFS-e nacional e NF-e sem modelo | ✅ | `engines/nota-xml.ts`, `harness/importacao.ts` | `nota-xml.test.ts`, `lgpd-documentos.test.ts` |
| 1.3b DOCX, XLSX, CSV, TXT, MD, JSON e pergunta sobre o arquivo | ✅ | `chat/files.ts`, `routeAttachment` | `arquivos-chat.test.ts` |
| 1.4 Confiança de leitura e valor ausente | ✅ | `harness/index.ts` (`MIN_CONFIANCA_LEITURA = 0,6`) | `documento-data.test.ts` |
| 1.5 DAS por competência | ✅ | `engines/das.ts`, `/api/das`, Finanças | `alertas.test.ts`, `pendencias-api.test.ts` |
| 1.6 Alertas e "para resolver" | ✅ (no app) | `engines/alertas.ts`, `/api/alertas`, Painel, `ver_pendencias` | idem |
| 1.7 Roteador calibrado | ✅ | `router.ts` (pergunta nunca vira registro) | `router-frases.test.ts` (60 frases, 100%) |
| 1.8 Base datada e vigência | 🟡 | testes de manutenção da base | `kb-vigencia.test.ts`. Falta o eval com 100 casos e a revisão de contador |
| 1.9 E2E do frontend (Playwright) | 🔴 | — | O frontend continua sem testes automatizados |
| 2.x Insights, notificações fora do app, CSV/OFX de extrato, streaming | 🔴 | — | Fase 2 |

**Testado ao vivo** (Haiku 5.5, backend local com banco em memória): pergunta sobre TXT e sobre PDF (7 s), "o que preciso fazer?" (lista DAS de outubro e Academia), "já paguei o DAS de outubro" e "a Academia me pagou" (botão certo, e o texto diz que nada foi alterado; o guard barrou a primeira redação em um dos casos).

**Limites conhecidos que continuam:** a deduplicação por hash não pega a mesma nota fotografada duas vezes (fotos diferentes); a cota por minuto e a fila de confirmação ainda são por instância; os alertas só aparecem no app (não há push nem e-mail); o XML foi testado com amostras sintéticas no formato dos leiautes públicos, e precisa de XMLs reais do Emissor Nacional antes de ampliar.

**Não dizer** ao público: "sem alucinação", "emite sua nota", "consulta a lei ao vivo", "parecer jurídico". **Pode dizer:** "o modelo não digita valores nem citações: o código os insere a partir de fontes datadas", e "nada é registrado sem a sua confirmação".