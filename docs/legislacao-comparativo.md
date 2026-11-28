# Legislação do MEI: regras atuais x reforma tributária (2027+)

Comparativo conferido no **texto compilado do Planalto** em 28/11/2026.
A versão estruturada, usada pelo agente, está em [`backend/src/data/legislacao.ts`](../backend/src/data/legislacao.ts) (`regrasMeiPorAno(ano)` e `COMPARATIVO_MEI`).

Diferenças entre as regras federais, as do Estado do RJ e as do município do Rio: [legislacao-esferas-rio.md](legislacao-esferas-rio.md).

> ⚠️ Material de apoio, não substitui contador ou advogado. Regulamentações do CGSN, da Receita e do Comitê Gestor do IBS ainda podem detalhar ou mudar pontos abaixo.

## 1. As leis envolvidas

| Lei | O que é | Status para o MEI |
|---|---|---|
| **LC 123/2006** | Estatuto da ME/EPP. O art. 18-A define o MEI e o SIMEI (DAS com valor fixo) | Base de tudo. Vale hoje e continua valendo, com alterações |
| **EC 132/2023** | Emenda da reforma tributária: cria IBS, CBS e Imposto Seletivo | Cronograma da transição de 2026 a 2033 |
| **LC 214/2025** | Lei geral do IBS e da CBS | Põe CBS/IBS no DAS do MEI (Anexo VII), cria o **nanoempreendedor** e define as regras de crédito |
| **LC 227/2026** (14/01/2026) | Cria o Comitê Gestor do IBS e ajusta a LC 214 | Mudou a redação do nanoempreendedor (25% do bruto para app) |
| **LC 238/2026** (21/10/2026) | **Novo teto do MEI**, 2 empregados e perdão de dívidas | **Nova e pouco conhecida.** Muda o teto já em 2027 |

## 2. Linha do tempo para o MEI

| Ano | O que muda |
|---|---|
| **2026** (hoje) | Teto de R$ 81 mil, 1 empregado. CBS/IBS em teste (0,9% e 0,1%), mas **não se aplicam ao MEI**. DAS = INSS + ICMS R$ 1 e/ou ISS R$ 5 |
| **2027** | Teto de **R$ 110 mil**, **2 empregados**, perdão das dívidas de INSS do MEI até 13/10/2026. **CBS R$ 0,994 + IBS R$ 0,006** entram no DAS. A CBS substitui PIS/Cofins para as demais empresas. Opção do Simples (ME/EPP) pelo regime regular de IBS/CBS |
| **2028** | Teto de **R$ 140 mil** (definitivo) |
| **2029 a 2032** | ICMS e ISS do DAS caem 10% ao ano. IBS sobe (R$ 0,20 → R$ 0,80) |
| **2033** | Fim de ICMS e ISS. DAS = INSS + **CBS R$ 1 + IBS R$ 2** |

## 3. Comparativo tema a tema

### 3.1 Teto de faturamento
| | Antes (até 2026) | Depois |
|---|---|---|
| Teto anual | R$ 81.000 | **R$ 110.000 (2027)** → **R$ 140.000 (2028+)** |
| Ano de abertura (por mês) | R$ 6.750 | R$ 9.166,67 (2027) → R$ 11.666,67 (2028+) |
| Base legal | LC 123, art. 18-A, §§ 1º e 2º | LC 238/2026, art. 1º, art. 2º e art. 10 |

**Impacto:** um MEI que hoje fatura R$ 75 mil está em 93% do teto (alerta crítico). Em 2027 ele estaria em 68%, faixa tranquila.

### 3.2 Empregados
| Antes | Depois (2027+) |
|---|---|
| Até 1 empregado (salário mínimo ou piso) | **Até 2 empregados** (salário mínimo ou piso). LC 238, art. 1º (art. 18-C da LC 123) |

### 3.3 Valor fixo do DAS (sem contar o INSS)
Fonte: **LC 214/2025, Anexo VII** e LC 123, art. 18-A, § 3º, V.

| Ano | ICMS | ISS | CBS | IBS | Total das parcelas | Serviços pagam | Comércio paga |
|---|---|---|---|---|---|---|---|
| 2026 | 1,00 | 5,00 | — | — | — | **5,00** | **1,00** |
| 2027–2028 | 1,00 | 5,00 | 0,994 | 0,006 | 7,00 | **6,00** | **2,00** |
| 2029 | 0,90 | 4,50 | 1,00 | 0,20 | 6,60 | 5,70 | 2,10 |
| 2030 | 0,80 | 4,00 | 1,00 | 0,40 | 6,20 | 5,40 | 2,20 |
| 2031 | 0,70 | 3,50 | 1,00 | 0,60 | 5,80 | 5,10 | 2,30 |
| 2032 | 0,60 | 3,00 | 1,00 | 0,80 | 5,40 | 4,80 | 2,40 |
| 2033+ | — | — | 1,00 | 2,00 | 3,00 | **3,00** | **3,00** |

O INSS (5% do salário mínimo, R$ 81,05 em 2026) continua igual. **O MEI segue pagando um valor fixo, nunca um percentual sobre a venda.**

### 3.4 Regime regular de IBS/CBS (o "Simples híbrido")
| | Texto da lei |
|---|---|
| Quem pode optar | "Os optantes pelo Simples Nacional poderão exercer a opção de apurar e recolher o IBS e a CBS pelo regime regular" (LC 214, art. 41, § 3º) |
| E o MEI? | O § 2º separa "Simples Nacional **ou** MEI", e cada um fica "sujeito às regras desses regimes". Já a LC 123 (art. 18-A, § 3º, IV, "b") diz que optar pelo MEI **implica recolher IBS e CBS nos valores fixos** |
| Leitura | O MEI paga CBS/IBS fixos e **não tem a opção** do § 3º. Para gerar crédito integral ao cliente, precisaria deixar o MEI e virar ME |

⚠️ **Divergência:** o artigo da [OAB/PE](https://editoraoabdigital.org.br/apuracao-pelo-regime-regular-de-ibs-e-cbs-para-os-meis/) defende que a LC 227/2026 abriu a opção ao MEI. **Corrige o que pusemos em `fontes-de-dados.md`:** o texto compilado do art. 41 não menciona o MEI no § 3º. Tratar como ponto em aberto e confirmar com contador.

### 3.5 Crédito para quem compra do MEI (B2B)
| Situação | Crédito de IBS/CBS do cliente empresa |
|---|---|
| Comprou de MEI ou do Simples, pagando pelo DAS | Só o valor **efetivamente pago no Simples** (LC 214, art. 47, § 9º, II). No MEI isso dá centavos por mês, ou seja, na prática **zero** |
| Comprou de empresa do Simples que optou pelo regime regular | Crédito integral destacado na nota |
| Contratou frete de **transportador autônomo de carga MEI** | **Crédito presumido** (LC 214, art. 169). É uma vantagem para os cerca de 56 mil MEIs de transporte de carga do RJ |

**Impacto:** um MEI que vende muito para empresas pode perder competitividade a partir de 2027. Esse é o principal caso para o simulador do agente.

### 3.6 Nanoempreendedor (novo)
| | Regra |
|---|---|
| Quem é | Pessoa física com receita bruta **abaixo de 50% do teto do MEI** que **não aderiu ao MEI** (LC 214, art. 26, IV) |
| Tributação | Não é contribuinte de IBS/CBS |
| Motorista e entregador de app | Conta só **25% do valor bruto recebido** (art. 26, § 10, com redação da LC 227/2026) |
| Limite (acompanha o teto do MEI) | R$ 40.500 (2026) → **R$ 55.000 (2027)** → **R$ 70.000 (2028+)** |
| Motorista de app pode faturar até | R$ 162 mil (2026) → **R$ 220 mil (2027)** → **R$ 280 mil (2028+)** de bruto |
| Dispensas | Sem CNPJ e sem documento fiscal de IBS/CBS ([Ato Conjunto RFB/CGIBS 6/2026](https://fenacon.org.br/reforma-tributaria/receita-federal-e-cgibs-publicam-norma-que-estabelece-dispensas-para-o-nanoempreendedor-na-reforma/)) |
| Mas perde | O INSS do MEI (aposentadoria, auxílio-doença, salário-maternidade) e o CNPJ para vender para empresas |

### 3.7 Nota fiscal
| Antes | Depois (2027+) |
|---|---|
| NFS-e nacional obrigatória para serviços desde 09/2023. No Rio, a Nota Carioca está vedada ao MEI | Campos de IBS/CBS no documento, **sem o MEI calcular ou destacar valor** (o tributo já está no DAS) |

### 3.8 Dívidas do MEI
| Antes | Depois |
|---|---|
| DAS atrasado: multa de 0,33% ao dia (até 20%) + juros Selic | **Perdão integral** das dívidas do INSS do MEI vencidas até 13/10/2026, com juros e multa (LC 238, art. 5º). Condição: pagar em dia as contribuições que vencem nos 6 meses seguintes à lei (§ 4º) |

**Impacto no backend:** o "Plano de Regularização do DAS" (FLOW-02) deve avisar sobre o perdão antes de mandar pagar competências antigas.

## 4. O que muda no backend (sugestões)

1. **Teto por ano:** `computeLimitStatus` usa o teto fixo de R$ 81 mil (`TETO_MEI_ANUAL`). Deveria usar `regrasMeiPorAno(ano).tetoAnual`. A demo de 28/11/2026 não muda.
2. **Plano de DAS:** incluir o aviso da remissão da LC 238 para competências até 10/2026.
3. **Simulador 2027:** comparar MEI, ME no Simples (dentro ou fora do DAS) e nanoempreendedor usando `regrasMeiPorAno`, `parcelaFixaDas` e `receitaConsideradaNano`.
4. **Bases legais:** `LEGAL_BASIS` (lista fechada de citações) pode ganhar a LC 238, art. 5º (remissão) e a LC 214, art. 47, § 9º.

## Fontes
- Planalto (texto compilado): [LC 123/2006](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm) · [LC 214/2025](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm) · [LC 238/2026](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp238.htm)
- [Fenacon: sancionada lei que amplia limite do MEI](https://fenacon.org.br/noticias/sancionada-lei-que-amplia-limite-de-faturamento-do-mei/)
- [PGFN: perguntas frequentes sobre o perdão do MEI](https://www.gov.br/pgfn/pt-br/servicos/perguntas-frequentes/perguntas-frequentes-perdao-do-mei)
- [Conjur: Simples Nacional e IBS/CBS, quando apurar por fora do DAS](https://conjur.com.br/2026-set-08/simples-nacional-e-ibs-cbs-quando-apurar-por-fora-do-das-cria-valor/)
- [Migalhas: comprar do Simples Nacional, preço e crédito](https://www.migalhas.com.br/depeso/467325/comprar-do-simples-nacional-como-comparar-preco-e-credito)
- [Senado: transição até 2033](https://www12.senado.leg.br/noticias/materias/2024/12/16/novos-tributos-comecam-a-ser-testados-em-2026-e-transicao-vai-ate-2033)
