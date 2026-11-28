# FLOW-03 — Tesouraria: Teto MEI, Reserva DAS e Cofre Selic

> Contratos: doc 00 §5 (`LimitStatus`, `SelicSimulation`) e §5.1 (assinaturas de `engines/treasury.ts`). Parâmetros: doc 00 §7.1. Testes: T-F-*, T-U-003.

## 1. Contexto

Este é um motor **100% determinístico**: o Haiku não participa. Ele responde três perguntas do MEI:
1. **Quanto ainda posso faturar?** Teto anual, ou proporcional no ano de abertura, com 5 níveis de risco e projeção de fechamento do ano.
2. **Quanto separo por mês?** O DAS obrigatório.
3. **Quanto rende a reserva?** Aportes mensais compostos na Selic, já com IR regressivo.

O motor roda em dois lugares: no servidor (`finalizeRun` → `limitBefore` / `limitAfter` / `impactoTeto`) e no client (aba Caixa, recalculada a cada mudança do ledger ou de um slider).

## 2. Atores
MEI (vê o termômetro e mexe nos sliders), `engines/treasury.ts` (Dev 1), aba Caixa & Selic (Dev 3) e `MeiLimitSentinel` (trace).

## 3. Pré-condições
- `EmprioState.ledger` carregado; `profile.dataAbertura` válido.
- `now` vem de `DEMO_NOW` (padrão da demo) ou da data local. A UI passa `now` explicitamente.

## 4. Passo a passo

1. A UI chama `computeAnnualRevenue(ledger, ano)` → `acumulado`.
2. `computeLimitStatus({acumulado, ano, dataAbertura, now})` → termômetro.
3. `aporteSugerido({acumulado, now, pctPoupanca, tipo})` → aporte mensal.
4. `simulateSelic({aporteMensal, meses: 12, selicAnual})` → card do Cofre + gráfico.
5. Depois de cada `applyRunToState`, a aba recalcula. Se `limitAfter.level !== limitBefore.level`, a UI dispara um toast "Você entrou na faixa ATENÇÃO (80,43%)" e uma animação de pulso no termômetro.

## 5. Regras determinísticas

### 5.1 `computeAnnualRevenue(ledger, ano)`
`Σ nota.valor` para `ano(nota.dataEmissao) === ano`, pagas ou não (receita bruta por emissão). Despesas **não** entram.

### 5.2 `computeLimitStatus({ acumulado, ano, dataAbertura, now })`

```
anoAb, mesAb = ano e mês de dataAbertura
mesesAtivos  = (anoAb === ano) ? 12 − mesAb + 1 : 12
teto         = (anoAb === ano) ? TETO_MEI_MENSAL_PROPORCIONAL × mesesAtivos : TETO_MEI_ANUAL
mesesDecorridos =
   ano <  ano(now) → mesesAtivos
   ano == ano(now) → max(1, mes(now) − (anoAb === ano ? mesAb − 1 : 0))
saldo        = teto − acumulado
pctBps       = Math.floor(acumulado × 10000 / teto)
projecaoAnual= Math.round(acumulado / mesesDecorridos × mesesAtivos)
level(x)     =  x×100 <  teto×80        → "OK"
                x×100 <  teto×95        → "ATENCAO"
                x     <= teto           → "CRITICO"
                x×100 <= teto×120       → "EXCEDIDO_ATE_20"
                senão                   → "EXCEDIDO_ACIMA_20"
level = level(acumulado); projecaoLevel = level(projecaoAnual)
```

> Comparações **somente com inteiros** (centavos × 100 contra teto × pct). Nunca compare floats.

### 5.3 `mensagem` (por nível; `{pct}` = `formatBps(pctBps)` → `"80,43%"`; valores em BRL)

| level | mensagem |
|---|---|
| OK | `Você usou {pct} do teto MEI. Saldo de {saldo} até 31/12.` |
| ATENCAO | `Atenção: {pct} do teto MEI. Restam {saldo}. Planeje as próximas notas.` |
| CRITICO | `Risco crítico: {pct} do teto MEI. Restam {saldo}. Passar de {teto} leva ao desenquadramento.` |
| EXCEDIDO_ATE_20 | `Teto excedido em {−saldo}. Desenquadramento a partir de 1º/01/{ano+1}, com DAS complementar sobre o excesso.` |
| EXCEDIDO_ACIMA_20 | `Teto excedido em mais de 20% ({−saldo}). Desenquadramento retroativo a 1º/01/{ano}. Procure um contador imediatamente.` |

Se `projecaoLevel` for pior que `level`, acrescente: ` No ritmo atual você fecha o ano em {projecaoAnual} ({nível em pt-BR}).`

### 5.4 `dasMensal(tipo, salarioMinimo = SALARIO_MINIMO)`
`inss = Math.round(salarioMinimo × 0.05)`; SERVICOS = inss + 500; COMERCIO_INDUSTRIA = inss + 100; AMBOS = inss + 600.
Com SM = 162100 (2026) → **8605 / 8205 / 8705**.

### 5.5 `aporteSugerido({ acumulado, now, pctPoupanca, tipo })`
`fatMedio = Math.round(acumulado / mes(now))` (simplificação: o ano é considerado completo, porque a assinatura não recebe `dataAbertura`)
`aporte = dasMensal(tipo) + Math.round(fatMedio × pctPoupanca)`
Seed: `fatMedio = round(6400000 / 11) = 581818`, `pct = 0.10` → `aporte = 8605 + 58182 = 66787`.

### 5.6 `simulateSelic({ aporteMensal, meses, selicAnual })`

```
i = (1 + selicAnual)^(1/12) − 1
para k = 0..meses−1 (aporte no início do mês k):
   n      = meses − k                       // meses aplicados
   bruto_k = aporteMensal × (1+i)^n
   dias   = n × 30
   ir     = dias ≤ 180 ? 0.225 : dias ≤ 360 ? 0.20 : dias ≤ 720 ? 0.175 : 0.15
   liq_k  = aporteMensal + (bruto_k − aporteMensal) × (1 − ir)
totalInvestido    = aporteMensal × meses
saldoBruto        = Math.round(Σ bruto_k)
saldoLiquido      = Math.round(Σ liq_k)
rendimentoLiquido = saldoLiquido − totalInvestido
serie[m] (m = 1..meses) = Math.round(Σ_{k<m} aporteMensal × (1+i)^(m−k))   // serie[meses].saldoBruto === saldoBruto
```
Simplificações declaradas na UI: sem taxa de custódia, sem IOF (todo aporte fica mais de 30 dias) e Selic constante.

**Valores de referência (selic 0.15):**

| aporte | meses | investido | bruto | líquido | rendimento |
|---|---|---|---|---|---|
| 10000 | 12 | 120000 | 129542 | 127571 | 7571 |
| 10000 | 6 | 60000 | 62509 | 61944 | 1944 |
| 66272 | 12 | 795264 | 858500 | 845437 | 50173 |

### 5.7 `MeiLimitSentinel` no trace
Em todo `finalizeRun` com receita (ou com HARD_STOP de vedação), emite `LIMIT_CHECK`:
- `title`: `Teto: {pctBefore} → {pctAfter} ({LEVEL_PT})`, onde LEVEL_PT ∈ {OK, ATENÇÃO, CRÍTICO, EXCEDIDO, EXCEDIDO +20%}
- `status`: `PASS` se `levelAfter ∈ {OK, ATENCAO}`; `INFO` nos outros casos (o Sentinel nunca bloqueia)
- `details`: `{ before, after, crossed: levelBefore !== levelAfter, simulated: boolean }`

## 6. UI — aba "Caixa & Selic" (Dev 3)

| Bloco | Conteúdo |
|---|---|
| Termômetro | Barra horizontal 0–100% com marcadores fixos em 80% e 95%. Cor por level: OK `emerald-500`, ATENCAO `amber-500`, CRITICO `red-500`, EXCEDIDO* `red-700` com ícone `AlertOctagon`. Texto grande com `{pct}` e linhas "Faturado {acumulado}", "Disponível {saldo}" e "Projeção 31/12 {projecaoAnual}". `mensagem` abaixo. |
| Reserva DAS | "Separe {dasMensal} até o dia 20 de cada mês." |
| Cofre Selic | Slider `% do faturamento poupado` (0–30%, passo 1, padrão 10) e input `Selic a.a.` (padrão 15,00). Mostra aporte mensal, saldo líquido em 12 meses e rendimento líquido. Gráfico de área em **SVG puro** (sem lib) a partir de `serie`. Rodapé "Parâmetros de referência; confirme a Selic vigente." |

As configurações (`pctPoupanca`, `selicAnual`) persistem em `EmprioState.settings`.

## 7. Casos de teste (payloads no TEST-PLAN)

| ID | Entrada | Esperado |
|---|---|---|
| T-F-001 | acumulado 6400000 (seed), 2026, abertura 2022-03-01, now 2026-11-28 | pctBps 7901, OK, saldo 1700000, projecao 6981818, projecaoLevel OK |
| T-F-002 | 6480000 | pctBps 8000, **ATENCAO** (limite exato) |
| T-F-003 | 6479999 | OK |
| T-F-004 | 7695000 | pctBps 9500, **CRITICO** |
| T-F-005 | 8100000 | CRITICO (no teto ainda não excede) |
| T-F-006 | 8100001 | EXCEDIDO_ATE_20 |
| T-F-007 | 9720000 / 9720001 | EXCEDIDO_ATE_20 / EXCEDIDO_ACIMA_20 |
| T-F-008 | abertura 2026-07-15, acumulado 3240000, now 2026-11-28 | teto 4050000, pctBps 8000, ATENCAO, mesesDecorridos 5, projecao 3888000 |
| T-F-009 | seed + Caso 1 (6515000) | pctBps 8043, ATENCAO |
| T-F-010 | seed + Caso 3 simulado (7900000) / seed + C1 + C3 (8015000) | 9753 CRITICO / 9895 CRITICO |
| T-F-011 | dasMensal ×3 | 8605 / 8205 / 8705 |
| T-F-012 | aporteSugerido seed | 66787 |
| T-F-013..015 | simulateSelic (tabela §5.6) | valores exatos |
| T-F-016 | serie | length 12, serie[11].saldoBruto === saldoBruto, estritamente crescente |
| T-F-017 | formatBps(8043) | "80,43%" |

## 8. Critérios de aceite
- [ ] Zero `new Date()` em `engines/treasury.ts`.
- [ ] Todos os valores da tabela §7 batem ao centavo.
- [ ] O termômetro muda de cor ao vivo depois do Caso 1 sem recarregar a página.
