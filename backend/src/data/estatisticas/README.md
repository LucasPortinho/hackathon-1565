# Estatísticas de MEI (SIMEI)

**Fonte:** Receita Federal, [Estatísticas do Simples Nacional, Optantes do SIMEI](https://www8.receita.fazenda.gov.br/simplesnacional/aplicacoes/atbhe/estatisticassinac.app/default.aspx)
**Posição:** consolidada até **21/11/2026** (coletado em 28/11/2026)
**O que é contado:** MEIs (optantes pelo SIMEI) ativos na data

| Arquivo | Conteúdo | Linhas | Total (conferido) |
|---|---|---|---|
| `simei_por_uf.csv` | MEIs por estado | 27 UFs | 17.881.969 (Brasil) |
| `simei_rj_por_municipio.csv` | MEIs por município do RJ, com código IBGE e região intermediária | 92 municípios | 1.882.893 (RJ) |
| `simei_rj_por_cnae.csv` | MEIs do RJ por CNAE principal, com a descrição do IBGE | 416 CNAEs | 1.882.893 (RJ) |

Em cada arquivo, a soma das linhas bate com o total exibido pela Receita.

## Destaques (para o pitch)

- **RJ é o 3º estado em número de MEIs:** 1,88 milhão, 10,5% do Brasil. Fica atrás de SP (5,0 mi) e MG (1,93 mi).
- **A capital concentra 41,7%** dos MEIs do estado (784.520). Depois vêm Duque de Caxias (99 mil), Nova Iguaçu (97 mil), São Gonçalo (95 mil) e Niterói (58 mil).
- **Top 5 atividades no RJ:**
  1. Cabeleireiros, manicure e pedicure: 132.721 (7,0%)
  2. Comércio varejista de vestuário: 80.183 (4,3%)
  3. Alimentos preparados para consumo domiciliar (marmita, quentinha): 75.445 (4,0%)
  4. Promoção de vendas: 74.254 (3,9%)
  5. Obras de alvenaria: 72.364 (3,8%)
- **Transporte e entregas:** só quatro atividades somam cerca de 189 mil MEIs (carga municipal 55.726, carro com motorista 50.698, entrega rápida 44.060 e malote 38.753). Esse é o público que vai ter dúvida entre **MEI e nanoempreendedor** na reforma.

## Observações

- O CNAE é o **principal** de cada MEI. As atividades secundárias não aparecem.
- O CNAE `5812300` é um código antigo (edição de jornais, depois dividido em 5812301 e 5812302). A Receita ainda conta 8 MEIs nele.
- Os nomes de município da Receita vêm sem acento e às vezes com grafia antiga (ex.: PARATI). Use a coluna `codigo_ibge` para cruzar com outras bases.
- **Como atualizar:** a página da Receita é um formulário ASP.NET sem API. Selecione "Por Município" (ou "Agrupamento: UF" na página de CNAE), escolha a UF RJ, marque "Selecionar todos Municípios" e clique em "Exibir Dados". A página de CNAE tem um botão "Exportar para CSV".
