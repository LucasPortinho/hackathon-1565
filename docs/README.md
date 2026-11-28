# Documentação do Emprio

Material de apoio do produto. Para rodar e entender o código, comece pelo [README principal](../README.md) e pelos READMEs de [backend](../backend/README.md) e [frontend](../frontend/README.md).

## Produto e decisões

| Documento | O que tem |
|---|---|
| [SPEC.md](SPEC.md) | Especificação do produto. A Parte II (auditoria, critérios de aceite e plano para produção) vale sobre a Parte I, que é o registro do hackathon. |
| [eval-2026-11-28.md](eval-2026-11-28.md) | Avaliação do assistente: o mesmo modelo com e sem o Emprio, em 30 casos. |

## Pesquisa (base legal e dados)

As fontes que alimentam a base de conhecimento do assistente (`backend/src/data`, `backend/src/knowledge`).

| Documento | O que tem |
|---|---|
| [legislacao-comparativo.md](legislacao-comparativo.md) | Regras do MEI hoje x reforma tributária (2027+), conferidas no texto compilado do Planalto. |
| [legislacao-esferas-rio.md](legislacao-esferas-rio.md) | O que vale para o MEI no Rio em cada esfera: federal, estadual (RJ) e municipal. |
| [fontes-de-dados.md](fontes-de-dados.md) | Catálogo das fontes de dados usadas pelos agentes (APIs públicas, tabelas, parâmetros). |
| [bases-de-dados.md](bases-de-dados.md) | Bases públicas sobre MEI, nacionais e do Rio. |

## Histórico

[historico/](historico/) guarda as specs do hackathon (arquitetura e contratos congelados, plano de testes, divisão do time, plano da fase 2 e errata). Ficam como registro: o código atual é a referência.
