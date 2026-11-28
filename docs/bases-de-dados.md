# Bases de dados sobre MEI: nacional e Rio de Janeiro

Levantamento feito em 28/11/2026. Complementa [fontes-de-dados.md](fontes-de-dados.md), que cobre legislação, parâmetros e APIs do agente.
Aqui o foco são **bases com dados sobre MEIs e empresas**: servem para o agente contextualizar respostas ("no seu bairro há X MEIs do seu ramo") e para o **pitch** (tamanho do mercado).

Legenda: ✅ testado por nós (resposta real) · 🔎 só pesquisado · ⚠️ limitação importante

---

## Resumo rápido: o que usar no hackathon

| Prioridade | Base | Por quê |
|---|---|---|
| 1 | **BrasilAPI CNPJ** ✅ | Já diz se a empresa é MEI (`opcao_pelo_mei`) e traz CNAE, município e código IBGE. Faz o onboarding automático |
| 2 | **Estatísticas do Simples/SIMEI (Receita)** ✅ | Número oficial de MEIs por UF, município e CNAE: números para o pitch e contexto no agente |
| 3 | **IBGE CNAE** ✅ | Descrição oficial da atividade |
| 4 | **Banco Central: crédito e inadimplência de MEI por UF** ✅ ⚠️ | Bom argumento de pitch ("o MEI do RJ tem inadimplência de 13%"), mas as séries estão **paradas em 2023** |
| 5 | **Data.Rio** ✅ | Estabelecimentos por bairro/atividade na cidade do Rio (até 2021) |

---

## 1. Bases nacionais

### 1.1 BrasilAPI: consulta de CNPJ ✅
- **Endpoint:** `GET https://brasilapi.com.br/api/cnpj/v1/{cnpj}`
- **Campos úteis (testados):** `opcao_pelo_mei`, `data_opcao_pelo_mei`, `data_exclusao_do_mei`, `opcao_pelo_simples`, `regime_tributario`, `cnae_fiscal`, `cnae_fiscal_descricao`, `cnaes_secundarios`, `municipio`, `codigo_municipio_ibge`, `uf`, `situacao_cadastral`, `data_inicio_atividade`, `porte`, `qsa` (sócios)
- **Uso no agente:** o usuário informa o CNPJ e o agente confirma que é MEI, desde quando, a atividade e a cidade. Com isso escolhe a regra certa (ISS ou ICMS, prefeitura, etc.).
- ⚠️ Grátis e sem chave, mas sem garantia de disponibilidade (SLA). Ter um plano B: [CNPJá aberta](https://cnpja.com/api/open), com 5 consultas/min.
- ⚠️ **LGPD:** a resposta pode trazer e-mail, telefone e sócios. Guardar só o necessário.

### 1.2 Receita Federal: Estatísticas do Simples Nacional / SIMEI ✅
- **Optantes do SIMEI por UF e município:** [link](https://www8.receita.fazenda.gov.br/simplesnacional/aplicacoes/atbhe/estatisticassinac.app/EstatisticasOptantesPorDataMunicipio.aspx?tipoConsulta=2)
- **Optantes do SIMEI por CNAE, UF e município:** [link](https://www8.receita.fazenda.gov.br/simplesnacional/aplicacoes/atbhe/estatisticassinac.app/EstatisticasOptantesPorCNAE.aspx?tipoConsulta=2)
- **Também tem:** pedidos de opção, inclusões e exclusões por mês, com histórico desde 2007. A posição mais recente vista é de 07/11/2026.
- ⚠️ São páginas de consulta (formulário ASP.NET), **não** uma API. A página de CNAE tem um botão "Exportar para CSV".
- ✅ **Já coletado** (posição de 21/11/2026) em [`backend/src/data/estatisticas/`](../backend/src/data/estatisticas/README.md): MEIs por UF, por município do RJ e por CNAE no RJ.
- **Exemplos de uso:** "Quantos MEIs de cabeleireiro existem em Niterói?" e números do pitch.

### 1.3 Receita Federal: Dados abertos do CNPJ (base completa) 🔎
- Arquivos mensais com Empresas, Estabelecimentos, Sócios, **Simples (com a flag de MEI)** e tabelas de CNAE, municípios e naturezas jurídicas. Junto vem o `LAYOUT_DADOS_ABERTOS_CNPJ.pdf` com o dicionário de dados.
- Página oficial: gov.br/receitafederal → "Dados Públicos CNPJ".
- ⚠️ Cada arquivo tem vários GB, e o layout e o endereço de download mudaram recentemente (os links antigos `dadosabertos.rfb.gov.br` e `arquivos.receitafederal.gov.br/...` não responderam no nosso teste). Há relato de arquivos de Simples/MEI incompletos ([issue no GitHub](https://github.com/georgevbsantiago/qsacnpj/issues/26)).
- **Recomendação:** não usar no hackathon. Se precisar de dados no nível de empresa, filtrar só RJ, só MEI e só os CNAEs da demo, uma vez, offline.

### 1.4 Mapa de Empresas (MEMP/DREI) 🔎
- [Painel](https://www.gov.br/empresas-e-negocios/pt-br/mapa-de-empresas) com empresas abertas, fechadas e ativas por UF e município, natureza jurídica (inclui MEI) e porte. Atualização mensal.
- O botão **"Exportar Dados"** nos painéis "Empresas Abertas" e "Empresas Fechadas" ([manual](https://www.gov.br/empresas-e-negocios/pt-br/mapa-de-empresas/arquivos/MANUALMAPADEEMPRESASv2.pdf)) permite exportar.
- [Repositório de dados abertos do MEMP](https://www.gov.br/memp/pt-br/acesso-a-informacao/dados-abertos/repositorio-de-dados-abertos): base estruturada por município e UF, atualizada a cada quatro meses.
- Também publica o [ranking de atividades dispensadas de alvará](https://www.gov.br/empresas-e-negocios/pt-br/drei/tabelas-de-dispensa-de-alvara/RANKING1TRIMESTRE2026.pdf) (1º trimestre de 2026), útil para responder "preciso de alvará?".

### 1.5 IBGE: API de CNAE ✅
- `GET https://servicodados.ibge.gov.br/api/v2/cnae/subclasses/{codigo}` devolve a descrição, a hierarquia (classe, grupo, divisão, seção) e as observações sobre o que a atividade inclui ou não ([docs](https://servicodados.ibge.gov.br/api/docs/CNAE?versao=2)).
- Testado com `7319002`, que retornou "PROMOÇÃO DE VENDAS" com a hierarquia completa.
- ⚠️ Não diz se a atividade é permitida ao MEI. Para isso, cruzar com o Anexo XI da Resolução CGSN 140.

### 1.6 Banco Central: crédito e inadimplência do MEI ✅ ⚠️
API SGS: `GET https://api.bcb.gov.br/dados/serie/bcdata.sgs.{codigo}/dados?formato=json`

| Série | Código RJ | Último dado (teste) |
|---|---|---|
| Taxa de inadimplência por estado: MEI | **26763** | 13,4% (2º trimestre de 2023) |
| Saldo de crédito por estado: MEI | **26611** | R$ 938,6 milhões (2º trimestre de 2023) |
| Taxa de inadimplência do MEI pessoa física por estado | **27099** ([página](https://dadosabertos.bcb.gov.br/dataset/27099-taxa-de-inadimplencia-do-mei-pessoa-fisica-por-estado---rio-de-janeiro)) | 9,3% (2º trimestre de 2023) |

- Há séries para todas as UFs, com códigos em sequência por sigla. Exemplos: [SP 26770](https://dadosabertos.bcb.gov.br/dataset/26770-taxa-de-inadimplencia-por-estado---mei---sao-paulo) e [SE 26617](https://dadosabertos.bcb.gov.br/dataset/26617-saldo-de-credito-por-estado---mei---sergipe). Também há séries nacionais por modalidade, como [microcrédito](https://dadosabertos.bcb.gov.br/dataset/27392-taxa-de-inadimplencia-por-origem-dos-recursos-e-modalidade-de-credito---mei---recursos-livres).
- ⚠️ **As séries por estado pararam no 2º trimestre de 2023.** Servem para o pitch como dado histórico, com a data citada. Não servem como dado atual.

### 1.7 DataSebrae 🔎
- [Monitoramento de abertura de empresas por UF](https://datasebrae.com.br/wp-content/uploads/2026/05/Abril26Infografico-AberturadeEmpresas.v2.1.pdf) (janeiro a abril de 2026) e notas técnicas: [MEI por sexo](https://datasebrae.com.br/wp-content/uploads/2023/11/Nota-tecnica-Analise-do-MEI-por-sexo.pdf) (o RJ tem 49,18% de mulheres MEI, o estado mais equilibrado), [MEI estrangeiro](https://datasebrae.com.br/wp-content/uploads/2025/08/Nota-Tecnica-MEI-Estrangeiro-v4.pdf), [empreendedorismo em famílias de baixa renda](https://datasebrae.com.br/wp-content/uploads/2026/02/Relatorio-Tecnico-Empreendedorismo-nas-Familias-de-Baixa-Renda_v4-pos-MDS.pdf).
- São relatórios em PDF. Servem para o pitch, não como base consultável pelo agente.

---

## 2. Rio de Janeiro

### 2.1 Estado: SEFAZ-RJ (ICMS) 🔎
- **Regra importante para o agente:** o MEI do RJ com atividade sujeita a ICMS (comércio e indústria) **precisa ter Inscrição Estadual**. A regra veio da Resolução SEFAZ 533/2023, com prazo final em 30/01/2024 (Res. 589/2023), e a inscrição se pede pelo REGIN. [Página da SEFAZ-RJ sobre MEI](https://portal.fazenda.rj.gov.br/cadastro/microempreendedor-individual-mei/) · [REGIN](https://portal.fazenda.rj.gov.br/cadastro/inicio/regin-pedido-de-inscricao-e-alteracao/microempreendedor-individual-mei/) · [Manual de Cadastro](https://portal.fazenda.rj.gov.br/cadastro/wp-content/uploads/sites/43/2023/10/Manual_de_Cadastro_de_Contribuintes.pdf)
- Dado para o pitch: segundo a SEFAZ, [mais de 100 mil MEIs de vendas já adquiriram a Inscrição Estadual](https://portal.fazenda.rj.gov.br/noticias/mais-de-100-mil-meis-de-vendas-ja-adquiriram-a-inscricao-estadual/).
- ⚠️ Não encontramos dados abertos da SEFAZ-RJ sobre MEI. O que existe são páginas de orientação, que servem para alimentar o RAG.
- [Página de Simples Nacional da SEFAZ-RJ](https://portal.fazenda.rj.gov.br/icms/simples-nacional/): também entra no RAG.

### 2.2 Estado: JUCERJA 🔎
- Divulga números de abertura de empresas em notícias (recorde de [76.036 empresas abertas em 2024](https://monitormercantil.com.br/rio-bate-recorde-de-abertura-de-empresas-em-2024/)).
- ⚠️ Não encontramos painel nem dados abertos próprios. Para séries, usar o **Mapa de Empresas** (item 1.4) filtrado por RJ.

### 2.3 Município do Rio: Prefeitura (ISS e nota fiscal) 🔎
- **Regra para o agente:** o MEI **não pode emitir Nota Carioca** desde 01/09/2023. Ele usa a NFS-e nacional ([carioca.rio, ISS e MEI](https://carioca.rio/?p=86146)).
- **Desde 01/01/2026**, todo contribuinte de ISS do Rio emite NFS-e só no padrão nacional. A Nota Carioca ficou apenas para consultar notas antigas ([Convergência Digital](https://convergenciadigital.com.br/mercado/rio-de-janeiro-adota-nota-fiscal-nacional-para-iss-a-partir-de-2026/)). Os créditos da Nota Carioca valem até 30/09/2027.
- Licenciamento: [Carta de Serviços da Coordenadoria de Licenciamento e Fiscalização](https://www.rio.rj.gov.br/dlstatic/10112/13263059/4334016/CLFCartadeServicos.pdf), que serve para o RAG.
- ⚠️ Não confirmamos em fonte oficial como funciona hoje o alvará do MEI no Rio (se é automático ou dispensado). Ponto em aberto.

### 2.4 Município do Rio: Data.Rio (dados abertos) ✅
- Portal do IPP/Prefeitura, com API de busca: `GET https://www.data.rio/api/search/v1/collections/all/items?q={termo}`.
- **Bases úteis encontradas** (planilhas Excel, dados da RAIS até 2021):
  - Número de estabelecimentos por atividade econômica, por Área de Planejamento, Região Administrativa e **bairro** (2005–2021)
  - Número de estabelecimentos por setor e tamanho (2001–2021)
  - Estoque de empregos e massa salarial por atividade e bairro
  - Índice de Qualidade do Emprego Municipal (março de 2026, PDF)
  - Mapeamentos setoriais: Economia do Samba, Economia do Audiovisual Carioca
- ⚠️ A busca por "MEI" e "microempreendedor" **não retornou nada**. Os dados são de estabelecimentos com vínculo formal (RAIS), que em geral não incluem o MEI sem funcionário.
- **Uso:** contexto local ("seu bairro tem X estabelecimentos de beleza") e mapas no pitch.

### 2.5 Outros municípios do RJ 🔎
- Cada prefeitura cuida do ISS e do alvará. Desde 2023 o MEI usa a NFS-e nacional em qualquer cidade, o que simplifica muito: **uma regra só para o estado inteiro**.
- Para o MVP: tratar só a capital com detalhe, e nas outras cidades responder com a regra nacional mais "confirme na prefeitura de {cidade}".

---

## 3. O que NÃO está disponível (e como contornar)

| Dado | Situação | Alternativa |
|---|---|---|
| Faturamento ou DASN de um MEI específico | Sigiloso (só no e-CAC ou PGMEI com login) | O usuário informa, ou o app registra as movimentações |
| DAS pagos ou em atraso de um CNPJ | Só no PGMEI, com login gov.br | O usuário informa. Uma integração oficial exigiria procuração ou Serpro (pago) |
| Contagem de MEIs atualizada via API | Não há API, só a página de estatísticas | Coleta manual e CSV versionado |
| Crédito e inadimplência atuais do MEI por UF | As séries do BCB pararam em 2023 | Citar com a data. Procurar no Relatório de Economia Bancária do BCB |
| Dados abertos de MEI da SEFAZ-RJ ou da JUCERJA | Não encontrados | Mapa de Empresas filtrado por RJ |

---

## 4. Próximos passos sugeridos (parte de dados)

1. ~~Coletar MEIs do RJ por município e CNAE~~ ✅ feito em `backend/src/data/estatisticas/`.
2. Escrever `consultar_cnpj()` sobre a BrasilAPI, com o plano B na CNPJá, devolvendo só os campos do perfil.
3. Montar `backend/src/data/rag/rj/` com as páginas da SEFAZ-RJ e da Prefeitura do Rio sobre MEI.
4. Baixar do Data.Rio a planilha de estabelecimentos por bairro e atividade (opcional, para a demo local).
