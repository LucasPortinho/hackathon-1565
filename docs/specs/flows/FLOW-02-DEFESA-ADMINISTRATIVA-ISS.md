# FLOW-02 — Defesa Administrativa (Contencioso Simplificado estilo Enter)

> Contratos: doc 00 §5 (`PeticaoAdministrativa`, `PlanoRegularizacaoDas`). Fixture: doc 00 §7.5 `CASO_2_DEFESA_ISS`. Testes: T-L-*, T-A-005, T-D-002.

## 1. Contexto

O MEI recebe uma cobrança ou notificação (foto ou texto colado). Na tese da Enter, uma linha de montagem auditada transforma um documento bagunçado numa peça pronta. A divisão de trabalho é rígida:

| Camada | Faz | Não faz |
|---|---|---|
| Haiku | Extrai os dados da notificação e **narra os fatos** | Citar normas, decidir tese, calcular prazo ou valor |
| Harness | Classifica de forma determinística, escolhe os fundamentos da tabela `LEGAL_BASIS`, calcula prazo e valores e monta a peça | Escrever texto livre de fatos |

**Prioridades de implementação:** `ISS_AVULSO_MEI` (P0, demo) → `DAS_EM_ATRASO` (P1) → `AVISO_DESENQUADRAMENTO` (P2, só se sobrar tempo; até lá, gera `NEEDS_REVIEW`).

## 2. Atores
MEI, jurado (botão Caso 2), Haiku, Harness (`engines/legal.ts` + `data/legal-basis.ts`) e UI (card da petição, botão "Copiar Peça Oficial" e contador de prazo).

## 3. Pré-condições
- `profile.optanteSimeiDesde` preenchido (seed: `2022-03-01`).
- Input classificado pelo extract como `NOTIFICACAO_DEFESA_FISCAL`.

## 4. Passo a passo

1. **Extract** (step 1, tool forçada). Para notificação, o Haiku preenche:
   - `contraparte_nome` = órgão emissor ("Prefeitura da Cidade do Rio de Janeiro - SMF"); `contraparte_doc` = null, salvo se o documento do órgão aparecer.
   - `itens` = componentes da cobrança: `[{descricao:"Imposto (ISS)", quantidade:1, valor_unitario:920, valor_total_item:920}, {descricao:"Multa", ...184}]`.
   - `valor_total` 1104 · `tributo_cobrado` "ISS" · `competencias` ["2026-03",…,"2026-08"] · `base_calculo` 18400 · `aliquota` 0.05 · `data_ciencia` "2026-11-10" · `numero_auto_ou_guia` "2026/004417".
   - Guards: Schema → Math (`MATH_SUM` + `MATH_TAX`) → Módulo 11 (se houver doc) → LegalCitation (`descricao_fatos`).
2. **Audit** (step 2). O Haiku envia `notificacao_tipo` e `argumento_fatos` (narrativa, sem citar normas).
   - `LegalCitationGuard` aplicado a `argumento_fatos`. Na prática o Haiku tende a escrever "conforme a LC 123", e isso vira BLOCKED → RETRIED, uma autocorreção natural no trail.
   - O Harness roda `classificarNotificacao` (§5.1). Se o tipo do Haiku divergir, **vale o do Harness**: PASS com `note: "Classificação ajustada pelo Harness: {haiku} → {harness}"` e evento `HARNESS_PASS` com `details.override = true`.
3. `isRunComplete` = extraction + audit → `finalizeRun` → `engines/legal.ts`:
   - `ISS_AVULSO_MEI` / `AVISO_DESENQUADRAMENTO` (dentro do limite) → `PETICAO_ADMINISTRATIVA`
   - `DAS_EM_ATRASO` → `PLANO_REGULARIZACAO_DAS`
   - `OUTRO` → `NEEDS_REVIEW` (deliverable null, `errorMessage: "Tipo de notificação fora do escopo automatizado. Procure um contador."`)
4. `ledgerDelta = null`: uma notificação não altera receita.
5. UI: card com o título da peça, um badge de prazo ("12 dias para protocolar", vermelho se ≤ 5), seções colapsáveis (Fatos / Direito / Pedidos / Anexos), "Copiar Peça Oficial" (`textoCopiavel`) e "Como protocolar".

## 5. Regras do Harness

### 5.1 `classificarNotificacao(extraction, profile, ledger, now)` — pura, em `engines/legal.ts`

| Ordem | Condição | Tipo |
|---|---|---|
| 1 | `tributo_cobrado === "ISS"` **e** existe ≥ 1 competência `>= mes(profile.optanteSimeiDesde)` | `ISS_AVULSO_MEI` |
| 2 | `tributo_cobrado === "DAS"` | `DAS_EM_ATRASO` |
| 3 | `tributo_cobrado === "SIMEI_DESENQUADRAMENTO"` | `AVISO_DESENQUADRAMENTO` |
| 4 | qualquer outro caso | `OUTRO` |

Para ISS, as competências **anteriores** ao SIMEI ficam fora da tese. Elas são listadas em `dosFatos` como "não abrangidas por esta impugnação" e reduzem `valorContestado` proporcionalmente: `valorContestado = round(valor_total × competenciasSimei / competenciasTotais)`. No Caso 2 todas as competências estão no SIMEI, então `valorContestado = 110400`.

### 5.2 Tabela `LEGAL_BASIS` (`src/data/legal-basis.ts`). É a **única** fonte de citações; Dev 1 revisa a redação até 14h30.

| id | citacao | texto |
|---|---|---|
| `LB_SIMEI_ISS_FIXO` | LC 123/2006, art. 18-A, §3º, V, "c" | O MEI optante pelo SIMEI recolhe o ISS em valor fixo mensal, incluído no DAS, independentemente da receita bruta auferida no mês. |
| `LB_SIMPLES_ISS_UNIFICADO` | LC 123/2006, art. 13, VIII | O ISS integra o recolhimento mensal unificado do Simples Nacional, de modo que a exigência apartada sobre as mesmas receitas configura cobrança em duplicidade. |
| `LB_TRATAMENTO_DIFERENCIADO` | CF/88, art. 146, III, "d" | A Constituição assegura tratamento diferenciado e favorecido às microempresas e empresas de pequeno porte, inclusive com regime único de arrecadação. |
| `LB_SUSPENSAO` | CTN, art. 151, III | As reclamações e os recursos administrativos suspendem a exigibilidade do crédito tributário. |
| `LB_RESTITUICAO` | CTN, art. 165, I | O sujeito passivo tem direito à restituição do tributo pago indevidamente. |
| `LB_AMPLA_DEFESA` | CF/88, art. 5º, LV | São assegurados aos litigantes, em processo administrativo, o contraditório e a ampla defesa. |
| `LB_DESENQ_EFEITOS` | LC 123/2006, art. 18-A, §7º, III | O excesso de receita de até 20% do limite produz efeitos de desenquadramento apenas a partir de 1º de janeiro do ano-calendário subsequente. |
| `LB_MORA_FEDERAL` | Lei 9.430/1996, art. 61 | Débitos em atraso sofrem multa de mora de 0,33% ao dia, limitada a 20%, e juros equivalentes à taxa Selic. |

`CITATION_ALLOWLIST = LEGAL_BASIS.map(l => l.citacao)`. Teste T-L-010: toda citação presente em `textoCopiavel` pertence à allowlist ou está dentro de `OBS_SIMEI`.

### 5.3 Fundamentos por tipo

| Tipo | `doDireito` (ordem) |
|---|---|
| `ISS_AVULSO_MEI` | LB_SIMEI_ISS_FIXO, LB_SIMPLES_ISS_UNIFICADO, LB_TRATAMENTO_DIFERENCIADO, LB_SUSPENSAO, LB_RESTITUICAO, LB_AMPLA_DEFESA |
| `AVISO_DESENQUADRAMENTO` (acumulado ≤ teto) | LB_AMPLA_DEFESA, LB_SUSPENSAO + fato determinístico "receita bruta apurada de R$ X, abaixo do limite de R$ 81.000,00" |
| `AVISO_DESENQUADRAMENTO` (≤ 120% do teto) | LB_DESENQ_EFEITOS, LB_AMPLA_DEFESA (pedido: efeitos só a partir de 1º/jan do ano seguinte) |
| `AVISO_DESENQUADRAMENTO` (> 120%) | sem peça → `NEEDS_REVIEW` |
| `DAS_EM_ATRASO` | (plano) LB_MORA_FEDERAL |

### 5.4 Template da petição `ISS_AVULSO_MEI` (strings fixas; `{}` = interpolação)

```
titulo:        "IMPUGNAÇÃO ADMINISTRATIVA DE LANÇAMENTO DE ISS"
enderecamento: "À Secretaria Municipal de Fazenda do Município do Rio de Janeiro — Instância competente para julgamento de impugnações de lançamento"
qualificacao:  "{nomeEmpresarial}, inscrita no CNPJ sob nº {cnpjFmt}, Microempreendedor Individual optante pelo SIMEI desde {optanteSimeiDesde dd/mm/aaaa}, estabelecida em {bairro}, Rio de Janeiro/RJ, vem, respeitosamente, apresentar IMPUGNAÇÃO à Notificação de Lançamento nº {numeroAuto}, pelos fatos e fundamentos a seguir."
dosFatos:      "{argumentoFatos}\n\nA notificação exige o total de {valorTotalFmt} a título de ISS das competências {competenciasFmt}, apurado sobre base de cálculo de {baseFmt}. Nessas competências a contribuinte já se encontrava enquadrada no SIMEI, recolhendo o ISS em valor fixo por meio do DAS."
dosPedidos:
  1. "O recebimento desta impugnação, com a suspensão da exigibilidade do crédito durante sua apreciação."
  2. "O cancelamento integral do lançamento nº {numeroAuto}, no valor de {valorContestadoFmt}, por exigir ISS já recolhido em regime de valor fixo."
  3. "Subsidiariamente, havendo pagamento, a restituição do valor pago indevidamente, devidamente atualizado."
  4. "A intimação da contribuinte de todos os atos do processo."
anexos:        ["Cópia da notificação de lançamento", "Certificado da Condição de Microempreendedor Individual (CCMEI)", "Extratos/comprovantes de pagamento do DAS das competências {competenciasFmt}", "Documento de identificação do titular"]
instrucoesProtocolo:
  1. "Protocole pelo canal indicado na própria notificação (em regra, Carioca Digital ou atendimento da SMF)."
  2. "Anexe os documentos listados, em PDF."
  3. "Guarde o número de protocolo e acompanhe o prazo de resposta."
rodape:        "Minuta gerada automaticamente pelo Emprio. Revise antes de protocolar. Não substitui contador ou advogado."
```

`textoCopiavel` segue a ordem título → endereçamento → qualificação → `I – DOS FATOS` → `II – DO DIREITO` (cada fundamento como `• {texto} ({citacao})`) → `III – DOS PEDIDOS` (numerados) → `ANEXOS` → `Rio de Janeiro, {now dd de mês de aaaa}.` → `_____________________\n{nome}` → rodapé.

Formatos: `cnpjFmt` = `48.173.629/0001-60`; `competenciasFmt` = `03/2026 a 08/2026` quando forem contíguas, senão lista separada por vírgulas; data por extenso em pt-BR (`28 de novembro de 2026`).

### 5.5 Prazo
- `dataLimite = dataCiencia + PRAZO_IMPUGNACAO_DIAS` (dias corridos); `diasRestantes = diffDias(dataLimite, now)`.
- `dataCiencia` null → todos os campos do prazo null, e a UI mostra "Informe a data de ciência para calcular o prazo".
- `diasRestantes < 0` → a peça é gerada assim mesmo e a UI mostra o badge "Prazo vencido — procure um contador".
- Caso 2: `2026-11-10 + 30 = 2026-12-10`; com `now = 2026-11-28`, `diasRestantes = 12`.

### 5.6 Plano DAS em atraso (`DAS_EM_ATRASO`)
Para cada competência `AAAA-MM`:
- `valorDas = dasMensal(profile.tipoAtividade)` (SERVICOS = 8605 em 2026)
- `vencimento = dia 20 do mês seguinte`
- `diasAtraso = max(0, diffDias(now, vencimento))`
- `multaBps = min(33 × diasAtraso, 2000)` → `multa = round(valorDas × multaBps / 10000)`
- `mesesSelic = max(0, (anoNow×12+mesNow) − (anoVenc×12+mesVenc) − 1)`; `selicMensal = (1+SELIC_ANUAL_PADRAO)^(1/12) − 1`
- `juros = diasAtraso > 0 ? round(valorDas × (mesesSelic × selicMensal + 0.01)) : 0`
- `passos` (fixos): "Acesse o PGMEI no gov.br e escolha 'Emitir Guia de Pagamento (DAS)'." · "Selecione as competências {lista}; o sistema recalcula multa e juros na data de pagamento." · "Sem caixa para pagar à vista? Solicite o parcelamento do MEI no Portal do Simples Nacional." · "Valores estimados. O valor oficial é o calculado pelo PGMEI."

Valores de referência (now 2026-11-28, Selic 15%): competência `2026-08` → 8605 + multa 1721 + juros 187 = **10513**; `2026-09` → 8605 + 1107 + 86 = **9798**.

## 6. Casos de teste (payloads no TEST-PLAN)

| ID | Cenário | Assert |
|---|---|---|
| T-L-001 | Classificar ISS do SIMEI | `ISS_AVULSO_MEI` |
| T-L-002 | ISS com competências anteriores ao SIMEI | `OUTRO` |
| T-L-003 | Haiku diz `DAS_EM_ATRASO` para ISS | override para `ISS_AVULSO_MEI`, `details.override` |
| T-L-004 | Prazo do Caso 2 | 2026-12-10 / 12 |
| T-L-005 | Prazo vencido | `diasRestantes` negativo e peça gerada |
| T-L-006 | Petição completa do Caso 2 | 6 fundamentos na ordem, valorContestado 110400, 4 pedidos |
| T-L-007 | `argumento_fatos` com "LC 123" | BLOCKED `CITATION_IN_FACTS` |
| T-L-008 | Plano DAS de 1 competência | 10513 |
| T-L-009 | Plano DAS de 2 competências | total 20311 |
| T-L-010 | Allowlist de citações | todas as citações do texto ⊂ allowlist |
| T-A-005 | Loop mock do Caso 2 com citação no 1º audit | COMPLETED, `modelCalls 3`, 1 RETRIED |
| T-D-002 | Botão Caso 2 em replay | PETICAO, diasRestantes 12, ledgerDelta null |

## 7. Critérios de aceite
- [ ] Nenhum texto do modelo dentro da peça contém citação de norma.
- [ ] A seção "Do Direito" vem 100% de `LEGAL_BASIS`.
- [ ] Prazo e valores reproduzíveis com `now` fixo.
- [ ] O rodapé de responsabilidade está presente.
