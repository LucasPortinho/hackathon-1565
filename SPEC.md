# SPEC.md — Emprio (Infraestrutura de Defesa Fiscal & Financeira do MEI Carioca)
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