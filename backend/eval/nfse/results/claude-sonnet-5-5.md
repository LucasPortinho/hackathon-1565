# Eval NFS-e (imagens) - claude-sonnet-5-5

Data: 2026-11-28T19:07:29.585Z. Casos: 18 (erros de API: 0).

- Acurácia por campo (só campos que o schema extrai): **90.6%**
- Exact match (campos extraídos): **38.9%** | Exact match (todos os 20 campos): **38.9%**
- Latência: média 7676 ms, p50 7723 ms, máx 13187 ms
- Tokens: 124484 in / 24550 out; custo estimado US$ 0.7417 (preço assumido US$ 3/15 por 1M tokens)
- Campos NÃO extraídos pelo schema atual: nenhum

## Por campo

| Campo | Extraído? | Acerto | OK/N | Faltou (null) | Errado |
|---|---|---|---|---|---|
| emitente.nome | sim | 94.4% | 17/18 | 1 | 0 |
| emitente.doc | sim | 94.4% | 17/18 | 1 | 0 |
| emitente.municipio | sim | 94.4% | 17/18 | 1 | 0 |
| emitente.uf | sim | 94.4% | 17/18 | 1 | 0 |
| tomador.nome | sim | 94.4% | 17/18 | 1 | 0 |
| tomador.doc | sim | 94.4% | 17/18 | 1 | 0 |
| tomador.municipio | sim | 94.4% | 17/18 | 1 | 0 |
| tomador.uf | sim | 94.4% | 17/18 | 1 | 0 |
| numero | sim | 94.4% | 17/18 | 1 | 0 |
| chave_acesso | sim | 66.7% | 12/18 | 1 | 5 |
| competencia | sim | 94.4% | 17/18 | 1 | 0 |
| data_emissao | sim | 94.4% | 17/18 | 1 | 0 |
| codigo_servico | sim | 94.4% | 17/18 | 1 | 0 |
| descricao | sim | 94.4% | 17/18 | 1 | 0 |
| municipio_incidencia | sim | 94.4% | 17/18 | 1 | 0 |
| iss_retido | sim | 66.7% | 12/18 | 6 | 0 |
| aliquota | sim | 94.4% | 17/18 | 1 | 0 |
| valor_servico | sim | 88.9% | 16/18 | 2 | 0 |
| descontos | sim | 100% | 18/18 | 0 | 0 |
| valor_liquido | sim | 72.2% | 13/18 | 5 | 0 |

## Por degradação

| Grupo | Casos | Acerto por campo | Exact match |
|---|---|---|---|
| clean | 6 | 96.7% | 33.3% |
| phone | 3 | 95% | 33.3% |
| lowres | 2 | 100% | 100% |
| crop | 2 | 95% | 50% |
| blur | 3 | 90% | 0% |
| rot90 | 2 | 52.5% | 50% |

## Por layout

| Grupo | Casos | Acerto por campo | Exact match |
|---|---|---|---|
| danfse | 8 | 85% | 25% |
| carioca | 5 | 100% | 100% |
| avulsa | 5 | 90% | 0% |

## Por papel do Rafael

| Grupo | Casos | Acerto por campo | Exact match |
|---|---|---|---|
| rafael_emitente | 5 | 96% | 40% |
| rafael_tomador | 3 | 93.3% | 33.3% |
| terceiros | 10 | 87% | 40% |

## Falhas (esperado x obtido)

| Imagem | Campo | Tipo | Esperado | Obtido |
|---|---|---|---|---|
| 01-danfse-clean.png | chave_acesso | wrong | "33045571248173629000160000000000015826102894580820" | "33045571248173629000160000000000001582610289458082​0" |
| 02-danfse-phone.jpg | chave_acesso | wrong | "33045571248173629000160000000000017126110000594009" | "33045571248173629000160000000000000171261110000594009" |
| 05-avulsa-crop.png | iss_retido | missing | false | null |
| 05-avulsa-crop.png | valor_liquido | missing | 435 | null |
| 06-danfse-clean.png | chave_acesso | wrong | "33045571266559968000160000000000220326100373959013" | "33045571266559968000160000000000002203261003739590 13" |
| 08-avulsa-blur.png | iss_retido | missing | false | null |
| 08-avulsa-blur.png | valor_servico | missing | 2890.75 | null |
| 08-avulsa-blur.png | valor_liquido | missing | 2890.75 | null |
| 09-danfse-clean.png | chave_acesso | wrong | "33045571253327187000107000000000908726102648747937" | "33045571253327187000107000000000090872610264874793​7" |
| 10-danfse-rot90.png | emitente.nome | missing | "SALAO ESPACO CARLA FERREIRA ME" | undefined |
| 10-danfse-rot90.png | emitente.doc | missing | "66559968000160" | undefined |
| 10-danfse-rot90.png | emitente.municipio | missing | "Rio de Janeiro" | undefined |
| 10-danfse-rot90.png | emitente.uf | missing | "RJ" | undefined |
| 10-danfse-rot90.png | tomador.nome | missing | "PRODUTORA CINE RIO EVENTOS LTDA" | undefined |
| 10-danfse-rot90.png | tomador.doc | missing | "10936979000168" | undefined |
| 10-danfse-rot90.png | tomador.municipio | missing | "Rio de Janeiro" | undefined |
| 10-danfse-rot90.png | tomador.uf | missing | "RJ" | undefined |
| 10-danfse-rot90.png | numero | missing | "2241" | null |
| 10-danfse-rot90.png | chave_acesso | missing | "33045571266559968000160000000000224126103513920218" | null |
| 10-danfse-rot90.png | competencia | missing | "2026-10" | null |
| 10-danfse-rot90.png | data_emissao | missing | "2026-11-03" | null |
| 10-danfse-rot90.png | codigo_servico | missing | "06.01.01" | null |
| 10-danfse-rot90.png | descricao | missing | "Cabelo e maquiagem de 4 pessoas para gravação publicitária, diária de 8 horas." | "" |
| 10-danfse-rot90.png | municipio_incidencia | missing | "Rio de Janeiro" | null |
| 10-danfse-rot90.png | iss_retido | missing | true | null |
| 10-danfse-rot90.png | aliquota | missing | 0.03 | null |
| 10-danfse-rot90.png | valor_servico | missing | 2400 | null |
| 10-danfse-rot90.png | valor_liquido | missing | 2328 | null |
| 11-danfse-blur.png | chave_acesso | wrong | "33045571239131900000103000000000041226092074826448" | "330455712391319000001030000000000041226092074826448" |
| 14-avulsa-phone.jpg | iss_retido | missing | false | null |
| 14-avulsa-phone.jpg | valor_liquido | missing | 920 | null |
| 15-avulsa-clean.png | iss_retido | missing | false | null |
| 18-avulsa-blur.png | iss_retido | missing | false | null |
| 18-avulsa-blur.png | valor_liquido | missing | 650 | null |
