# Eval NFS-e (imagens) - claude-haiku-5-5

Data: 2026-11-28T19:07:58.363Z. Casos: 18 (erros de API: 0).

- Acurácia por campo (só campos que o schema extrai): **68.9%**
- Exact match (campos extraídos): **11.1%** | Exact match (todos os 20 campos): **11.1%**
- Latência: média 3904 ms, p50 4396 ms, máx 5473 ms
- Tokens: 126554 in / 20145 out; custo estimado US$ 0.2273 (preço assumido US$ 1/5 por 1M tokens)
- Campos NÃO extraídos pelo schema atual: nenhum

## Por campo

| Campo | Extraído? | Acerto | OK/N | Faltou (null) | Errado |
|---|---|---|---|---|---|
| emitente.nome | sim | 61.1% | 11/18 | 7 | 0 |
| emitente.doc | sim | 61.1% | 11/18 | 7 | 0 |
| emitente.municipio | sim | 61.1% | 11/18 | 7 | 0 |
| emitente.uf | sim | 61.1% | 11/18 | 7 | 0 |
| tomador.nome | sim | 61.1% | 11/18 | 7 | 0 |
| tomador.doc | sim | 61.1% | 11/18 | 7 | 0 |
| tomador.municipio | sim | 61.1% | 11/18 | 7 | 0 |
| tomador.uf | sim | 61.1% | 11/18 | 7 | 0 |
| numero | sim | 94.4% | 17/18 | 1 | 0 |
| chave_acesso | sim | 55.6% | 10/18 | 3 | 5 |
| competencia | sim | 88.9% | 16/18 | 0 | 2 |
| data_emissao | sim | 88.9% | 16/18 | 1 | 1 |
| codigo_servico | sim | 72.2% | 13/18 | 5 | 0 |
| descricao | sim | 83.3% | 15/18 | 1 | 2 |
| municipio_incidencia | sim | 72.2% | 13/18 | 5 | 0 |
| iss_retido | sim | 44.4% | 8/18 | 10 | 0 |
| aliquota | sim | 100% | 18/18 | 0 | 0 |
| valor_servico | sim | 50% | 9/18 | 8 | 1 |
| descontos | sim | 88.9% | 16/18 | 0 | 2 |
| valor_liquido | sim | 50% | 9/18 | 9 | 0 |

## Por degradação

| Grupo | Casos | Acerto por campo | Exact match |
|---|---|---|---|
| clean | 6 | 95.8% | 33.3% |
| phone | 3 | 50% | 0% |
| lowres | 2 | 60% | 0% |
| crop | 2 | 37.5% | 0% |
| blur | 3 | 75% | 0% |
| rot90 | 2 | 47.5% | 0% |

## Por layout

| Grupo | Casos | Acerto por campo | Exact match |
|---|---|---|---|
| danfse | 8 | 67.5% | 0% |
| carioca | 5 | 68% | 40% |
| avulsa | 5 | 72% | 0% |

## Por papel do Rafael

| Grupo | Casos | Acerto por campo | Exact match |
|---|---|---|---|
| rafael_emitente | 5 | 71% | 20% |
| rafael_tomador | 3 | 70% | 0% |
| terceiros | 10 | 67.5% | 10% |

## Falhas (esperado x obtido)

| Imagem | Campo | Tipo | Esperado | Obtido |
|---|---|---|---|---|
| 01-danfse-clean.png | chave_acesso | wrong | "33045571248173629000160000000000015826102894580820" | "33045571248173629000160000000000158261028945808 20" |
| 02-danfse-phone.jpg | emitente.nome | missing | "RAFAEL SOUZA INSTALACOES ELETRICAS" | undefined |
| 02-danfse-phone.jpg | emitente.doc | missing | "48173629000160" | undefined |
| 02-danfse-phone.jpg | emitente.municipio | missing | "Rio de Janeiro" | undefined |
| 02-danfse-phone.jpg | emitente.uf | missing | "RJ" | undefined |
| 02-danfse-phone.jpg | tomador.nome | missing | "Mariana Costa Albuquerque" | undefined |
| 02-danfse-phone.jpg | tomador.doc | missing | "94075600157" | undefined |
| 02-danfse-phone.jpg | tomador.municipio | missing | "Rio de Janeiro" | undefined |
| 02-danfse-phone.jpg | tomador.uf | missing | "RJ" | undefined |
| 02-danfse-phone.jpg | chave_acesso | missing | "33045571248173629000160000000000017126110000594009" | null |
| 02-danfse-phone.jpg | codigo_servico | missing | "07.02.01" | null |
| 02-danfse-phone.jpg | descricao | wrong | "Instalação de 6 pontos de tomada e 3 luminárias de embutir na sala e cozinha, com material fornecido pelo prestador." | " Valor do serviço Desconto incondicionado" |
| 02-danfse-phone.jpg | municipio_incidencia | missing | "Rio de Janeiro" | null |
| 02-danfse-phone.jpg | iss_retido | missing | false | null |
| 02-danfse-phone.jpg | valor_servico | missing | 3280.5 | null |
| 02-danfse-phone.jpg | valor_liquido | missing | 3100 | null |
| 03-danfse-lowres.jpg | chave_acesso | wrong | "33045571248173629000160000000000013326087570129800" | "33045571248173629000160000000001332608757012980​0" |
| 03-danfse-lowres.jpg | descontos | wrong | 200 | 0 |
| 05-avulsa-crop.png | emitente.nome | missing | "RAFAEL SOUZA INSTALACOES ELETRICAS" | undefined |
| 05-avulsa-crop.png | emitente.doc | missing | "48173629000160" | undefined |
| 05-avulsa-crop.png | emitente.municipio | missing | "Rio de Janeiro" | undefined |
| 05-avulsa-crop.png | emitente.uf | missing | "RJ" | undefined |
| 05-avulsa-crop.png | tomador.nome | missing | "Carlos Eduardo Pereira" | undefined |
| 05-avulsa-crop.png | tomador.doc | missing | "70520056205" | undefined |
| 05-avulsa-crop.png | tomador.municipio | missing | "Rio de Janeiro" | undefined |
| 05-avulsa-crop.png | tomador.uf | missing | "RJ" | undefined |
| 05-avulsa-crop.png | iss_retido | missing | false | null |
| 05-avulsa-crop.png | valor_servico | missing | 435 | null |
| 05-avulsa-crop.png | valor_liquido | missing | 435 | null |
| 06-danfse-clean.png | chave_acesso | wrong | "33045571266559968000160000000000220326100373959013" | "33045571266559968000160000000002203261003739590​13" |
| 07-carioca-phone.jpg | emitente.nome | missing | "LUCAS MENDONCA FOTOGRAFIA" | undefined |
| 07-carioca-phone.jpg | emitente.doc | missing | "39131900000103" | undefined |
| 07-carioca-phone.jpg | emitente.municipio | missing | "Rio de Janeiro" | undefined |
| 07-carioca-phone.jpg | emitente.uf | missing | "RJ" | undefined |
| 07-carioca-phone.jpg | tomador.nome | missing | "RAFAEL SOUZA INSTALACOES ELETRICAS" | undefined |
| 07-carioca-phone.jpg | tomador.doc | missing | "48173629000160" | undefined |
| 07-carioca-phone.jpg | tomador.municipio | missing | "Rio de Janeiro" | undefined |
| 07-carioca-phone.jpg | tomador.uf | missing | "RJ" | undefined |
| 07-carioca-phone.jpg | codigo_servico | missing | "13.05" | null |
| 07-carioca-phone.jpg | descricao | missing | "Ensaio fotográfico institucional da empresa e tratamento de 30 imagens para o site." | "" |
| 07-carioca-phone.jpg | municipio_incidencia | missing | "Rio de Janeiro" | null |
| 07-carioca-phone.jpg | iss_retido | missing | true | null |
| 07-carioca-phone.jpg | valor_servico | missing | 1450 | null |
| 07-carioca-phone.jpg | valor_liquido | missing | 1377.5 | null |
| 08-avulsa-blur.png | iss_retido | missing | false | null |
| 08-avulsa-blur.png | valor_servico | missing | 2890.75 | null |
| 08-avulsa-blur.png | valor_liquido | missing | 2890.75 | null |
| 09-danfse-clean.png | chave_acesso | wrong | "33045571253327187000107000000000908726102648747937" | "33045571253327187000107000000009087261026487479 37" |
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
| 10-danfse-rot90.png | competencia | wrong | "2026-10" | "2026-02" |
| 10-danfse-rot90.png | data_emissao | wrong | "2026-11-03" | "2026-02-03" |
| 10-danfse-rot90.png | codigo_servico | missing | "06.01.01" | null |
| 10-danfse-rot90.png | municipio_incidencia | missing | "Rio de Janeiro" | null |
| 10-danfse-rot90.png | iss_retido | missing | true | null |
| 10-danfse-rot90.png | valor_servico | missing | 2400 | null |
| 10-danfse-rot90.png | valor_liquido | missing | 2328 | null |
| 11-danfse-blur.png | chave_acesso | wrong | "33045571239131900000103000000000041226092074826448" | "33045571239131900000103000000000412260920748264​48" |
| 13-carioca-lowres.jpg | emitente.nome | missing | "ANDRE LUIZ TEIXEIRA INSTALACOES ELETRICAS" | undefined |
| 13-carioca-lowres.jpg | emitente.doc | missing | "96558772000112" | undefined |
| 13-carioca-lowres.jpg | emitente.municipio | missing | "Rio de Janeiro" | undefined |
| 13-carioca-lowres.jpg | emitente.uf | missing | "RJ" | undefined |
| 13-carioca-lowres.jpg | tomador.nome | missing | "MERCADINHO SANTA CLARA LTDA" | undefined |
| 13-carioca-lowres.jpg | tomador.doc | missing | "78471410000108" | undefined |
| 13-carioca-lowres.jpg | tomador.municipio | missing | "Rio de Janeiro" | undefined |
| 13-carioca-lowres.jpg | tomador.uf | missing | "RJ" | undefined |
| 13-carioca-lowres.jpg | codigo_servico | missing | "07.02" | null |
| 13-carioca-lowres.jpg | descricao | wrong | "Troca de iluminação da loja por luminárias LED e instalação de 2 circuitos para balcões refrigerados." | " Serviços técnicos e especializados (07.02) Desconto incondicionado" |
| 13-carioca-lowres.jpg | municipio_incidencia | missing | "Rio de Janeiro" | null |
| 13-carioca-lowres.jpg | iss_retido | missing | false | null |
| 13-carioca-lowres.jpg | valor_servico | missing | 4985.4 | null |
| 13-carioca-lowres.jpg | valor_liquido | missing | 4900 | null |
| 14-avulsa-phone.jpg | iss_retido | missing | false | null |
| 15-avulsa-clean.png | iss_retido | missing | false | null |
| 15-avulsa-clean.png | valor_liquido | missing | 1135.3 | null |
| 16-carioca-rot90.png | competencia | wrong | "2026-08" | "2026-02" |
| 16-carioca-rot90.png | data_emissao | missing | "2026-08-14" | null |
| 16-carioca-rot90.png | valor_servico | wrong | 1960 | 1900 |
| 16-carioca-rot90.png | descontos | wrong | 160 | 0 |
| 17-danfse-crop.png | emitente.nome | missing | "JOSE ROBERTO PINTURAS E REFORMAS" | undefined |
| 17-danfse-crop.png | emitente.doc | missing | "48001482000120" | undefined |
| 17-danfse-crop.png | emitente.municipio | missing | "Rio de Janeiro" | undefined |
| 17-danfse-crop.png | emitente.uf | missing | "RJ" | undefined |
| 17-danfse-crop.png | tomador.nome | missing | "CONDOMINIO DO EDIFICIO MAR AZUL" | undefined |
| 17-danfse-crop.png | tomador.doc | missing | "63890551000198" | undefined |
| 17-danfse-crop.png | tomador.municipio | missing | "Rio de Janeiro" | undefined |
| 17-danfse-crop.png | tomador.uf | missing | "RJ" | undefined |
| 17-danfse-crop.png | chave_acesso | missing | "33045571248001482000120000000000023326050149846310" | null |
| 17-danfse-crop.png | codigo_servico | missing | "07.02.01" | null |
| 17-danfse-crop.png | municipio_incidencia | missing | "Rio de Janeiro" | null |
| 17-danfse-crop.png | iss_retido | missing | true | null |
| 17-danfse-crop.png | valor_servico | missing | 9460.2 | null |
| 17-danfse-crop.png | valor_liquido | missing | 8987.19 | null |
| 18-avulsa-blur.png | emitente.nome | missing | "Paulo Cesar Nunes (MEI)" | undefined |
| 18-avulsa-blur.png | emitente.doc | missing | "93317414000120" | undefined |
| 18-avulsa-blur.png | emitente.municipio | missing | "Rio de Janeiro" | undefined |
| 18-avulsa-blur.png | emitente.uf | missing | "RJ" | undefined |
| 18-avulsa-blur.png | tomador.nome | missing | "Mariana Costa Albuquerque" | undefined |
| 18-avulsa-blur.png | tomador.doc | missing | "94075600157" | undefined |
| 18-avulsa-blur.png | tomador.municipio | missing | "Rio de Janeiro" | undefined |
| 18-avulsa-blur.png | tomador.uf | missing | "RJ" | undefined |
| 18-avulsa-blur.png | iss_retido | missing | false | null |
| 18-avulsa-blur.png | valor_servico | missing | 650 | null |
| 18-avulsa-blur.png | valor_liquido | missing | 650 | null |
