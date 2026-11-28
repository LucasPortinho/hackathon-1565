# ERRATA das specs (28/11/2026, após teste com o Haiku real)

Onde houver conflito, esta errata vale sobre os demais documentos.

| # | Spec dizia | Agora | Motivo |
|---|---|---|---|
| E1 | `temperature: 0` na chamada ao modelo (FLOW-01 §4, TEST-PLAN T-A-007) | Não enviar `temperature`, `top_p` nem `top_k` | Na versão `2026-10-21` da API (usada pelo SDK instalado), qualquer um deles devolve 400. Todo run live falhava e caía no replay |
| E2 | Vedação verificada só no audit (FLOW-01 §7.5) | Verificada também logo após a extração de receita (HARD_STOP). Despesa com termo vedado vira NEEDS_REVIEW. T-A-003/T-D-003: `modelCalls 1` | O modelo pode parar antes do audit ou classificar como despesa |
| E3 | `dosFatos` = `argumento_fatos` do modelo + parágrafo fixo que afirma o pagamento (FLOW-02 §5.4) | Fatos 100% montados pelo código, sem afirmar que o DAS foi pago; nova instrução para conferir os comprovantes; pedido 2 reescrito | Ao vivo, o texto do modelo enfraquecia a defesa e trazia afirmações sem base |
| E4 | `emissaoObrigatoria` verdadeira para tomador sem documento (implementação) | Só com CNPJ, como em 00 §1.1 P3 | Correção para seguir a spec |
| E5 | O client aplica o `ledgerDelta` (FLOW-04 §7) | A API só registra em `POST /api/runs/:id/confirm` (ver `backend/README.md`) | Nada é registrado sem o ok da pessoa |
| E6 | Replay para qualquer entrada com `scenarioId` (FLOW-01 §4) | Só quando a entrada é o texto do próprio cenário | Outro texto recebia a resposta gravada |
| E7 | Modelo único `claude-haiku-4-5-20251001` | `claude-haiku-5-5` (decisão do usuário), com `effort: low` | Teste ao vivo no pipeline: 12/12 contra 11/12, ~40% mais rápido |
| E8 | Selic 15% | 13,75% (BCB SGS 432, 28/11/2026) | Valor desatualizado |
| E9 | PLANO-FASE-2: tabela `chat_turns` e `GET /api/chat/:id` | Não construídos; o cliente envia o histórico | Ordem de corte (R4) |
