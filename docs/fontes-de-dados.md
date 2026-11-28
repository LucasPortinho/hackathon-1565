# Fontes de dados: Assistente MEI

Catálogo das fontes que alimentam o fluxo de agentes. Pesquisa feita em 28/11/2026.
Itens marcados com ⚠️ precisam ser confirmados no texto oficial antes da demo.

## Visão geral: 3 tipos de dado

| Tipo | Para quê | Como entra no agente |
|---|---|---|
| **1. Base de conhecimento (RAG)** | Responder dúvidas legais/tributárias citando a fonte | Documentos divididos em trechos e indexados num banco vetorial → ferramenta `buscar_legislacao` |
| **2. Parâmetros (tabelas fixas)** | Cálculos: DAS, limite, prazos, alíquotas | Arquivo `parametros.json` versionado por ano → ferramentas `calcular_das`, `consultar_faturamento`, `simular_regime_2027` |
| **3. APIs externas (tempo real)** | Dados da empresa do usuário, CNAE, feriados | Chamadas HTTP → ferramentas `consultar_cnpj`, `verificar_cnae` |

---

## 1. Base de conhecimento (RAG)

### Legislação (texto oficial)

| Documento | Por que importa | Onde |
|---|---|---|
| **LC 123/2006** (Estatuto da ME/EPP, regras do MEI/SIMEI) | Base de tudo do MEI | planalto.gov.br (texto compilado) |
| **LC 214/2025** (IBS, CBS e Imposto Seletivo) | Reforma tributária, transição 2026–2033, nanoempreendedor (art. 26) | [Câmara (texto original)](https://www2.camara.leg.br/legin/fed/leicom/2025/leicomplementar-214-16-janeiro-2025-796905-publicacaooriginal-174141-pl.html), [SEF-MG (PDF)](https://www.fazenda.mg.gov.br/empresas/legislacao_tributaria/leis/2025/lc214_2025.pdf) |
| **LC 227/2026** (publicada em 14/01/2026) | Cria o Comitê Gestor do IBS (CGIBS) e **altera a LC 214 e a LC 123**, inclusive nas regras de Simples e MEI | planalto.gov.br; resumos: [PwC](https://www.pwc.com.br/pt/thinking-about-taxes/tax-intelligence/2026/tax-intelligence-express-ed43-Aprovacao-do-PLP-108-24-no-Congresso-Nacional.pdf), [Demarest](https://www.demarest.com.br/publicada-lei-complementar-no-227-2026-sobre-a-reforma-tributaria/) |
| **LC 238/2026** (21/10/2026) | **Novo teto do MEI:** R$ 110 mil em 2027 e R$ 140 mil a partir de 2028, 2 empregados e perdão das dívidas de INSS do MEI | [Planalto](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp238.htm). Comparativo em [legislacao-comparativo.md](legislacao-comparativo.md) |
| **Resolução CGSN 140/2018** e o **Anexo XI** (ocupações permitidas ao MEI) | Lista de atividades permitidas, com CNAE e se recolhe ICMS/ISS | Portal do Empreendedor / Receita (Simples Nacional) |
| **Regulamento do IBS** (Resolução CGIBS nº 6/2026, alterada pela nº 13/2026) | Regras operacionais do IBS | Site do Comitê Gestor do IBS |
| **Ato Conjunto RFB/CGIBS nº 6/2026** | Dispensa o nanoempreendedor de CNPJ e de documento fiscal de IBS/CBS | [Fenacon](https://fenacon.org.br/reforma-tributaria/receita-federal-e-cgibs-publicam-norma-que-estabelece-dispensas-para-o-nanoempreendedor-na-reforma/), [APET](https://apet.org.br/noticia/receita-e-comite-gestor-dispensam-nanoempreendedor-de-cnpj-e-documento-fiscal-de-ibs-e-cbs/) |
| **Lei 15.270/2025** (reforma do IR) | Isenção até R$ 5 mil, tributação de dividendos: conta "MEI x ME/PJ" | planalto.gov.br |
| **NT 2023-001** (NFS-e nacional obrigatória para o MEI) | Obrigatoriedade da nota de serviço | [gov.br/nfse (PDF)](https://www.gov.br/nfse/pt-br/nt-2023-001-obrigatoriedade-da-nfs-e-nacional-para-o-mei.pdf) |

> **Dica técnica:** o Planalto pode bloquear robôs (há relato de bot-challenge). Para o hackathon, **baixem os textos uma vez à mão** (HTML/PDF) e versionem em `backend/src/data/legislacao/`. Não façam scraping em tempo real.
> Para buscar metadados de normas há a API SRU do [LexML (Senado)](https://www12.senado.leg.br/dados-abertos/legislativo/legislacao/acervo-do-portal-lexml), mas ela devolve URNs e metadados, não o texto completo.

### Conteúdo orientativo (linguagem simples)

| Fonte | Uso |
|---|---|
| Portal do Empreendedor (gov.br/empresas-e-negocios) | Perguntas frequentes oficiais do MEI |
| [Sebrae: e-book "Reforma Tributária para Pequenos Negócios"](https://sebrae.com.br/Sebrae/Portal%20Sebrae/Reforma%20tributaria/CTDs/Reforma_Tributária_Pequenos_Negócios_-_ebook.pdf) | Explicação acessível da reforma para pequenos negócios |
| [Sebrae: cartilha de emissão de nota](https://sebrae.com.br/Sebrae/Portal%20Sebrae/Arquivos/2.%20Cartilha%20Emissao%20NFe%2009.09.24%20Versão%20Final.pdf) | Passo a passo de nota fiscal |
| [gov.br/nfse: perguntas frequentes](https://www.gov.br/nfse/pt-br/biblioteca/copy_of_perguntas-frequentes/copy_of_faq-nfs-e) | Dúvidas de NFS-e |

**Metadados obrigatórios em cada trecho indexado:** `fonte`, `url`, `artigo` (quando houver), `data_publicacao`, `vigencia_inicio`. Com isso o agente cita a fonte e evita responder com regra revogada.

---

## 2. Parâmetros (tabela `parametros.json`)

Valores que mudam todo ano. Ficam num arquivo, não "na cabeça" do modelo.

| Parâmetro | Valor 2026 | Fonte | Status |
|---|---|---|---|
| Salário mínimo | R$ 1.621 | [Agência Brasil](https://agenciabrasil.ebc.com.br/economia/noticia/2026-01/recolhimento-do-mei-sobe-para-r-8105-em-2026) | ok |
| INSS do MEI (5% do mínimo) | R$ 81,05 | idem | ok |
| ICMS no DAS | + R$ 1,00 | [Contábeis](https://www.contabeis.com.br/noticias/74842/mei-em-2026-veja-o-que-muda-no-das-nota-fiscal-e-regras/) | ok |
| ISS no DAS | + R$ 5,00 | idem | ok |
| DAS total (geral) | R$ 82,05 a R$ 87,05 | idem | ok |
| INSS do MEI caminhoneiro (12%) | R$ 194,52 + ICMS/ISS | — | ⚠️ as fontes divergem |
| Limite anual MEI | R$ 81.000 | idem | ok. **Sobe para R$ 110 mil em 2027 e R$ 140 mil em 2028 (LC 238/2026)** |
| Limite MEI caminhoneiro | R$ 251.600 | idem | ok |
| Limite nanoempreendedor | 50% do limite MEI = R$ 40.500 (R$ 55 mil em 2027, R$ 70 mil em 2028) | [Migalhas](https://www.migalhas.com.br/depeso/424342/reforma-tributaria-8-o-que-e-o-nanoempreendedor) | ok |
| Nano: motorista/entregador | conta 25% do valor bruto (art. 26, §10, redação da LC 227) | Planalto, LC 214 | ✅ conferido |
| Vencimento DAS | dia 20 de cada mês | Portal do Empreendedor | ok |
| Prazo DASN-SIMEI | 31 de maio | Portal do Empreendedor | ok |
| CBS de referência 2027 | 11,3% (calculada pelo TCU), sujeita a resolução do Senado até 15/12/2026 | [Meu Contador Online](https://www.meucontadoronline.com.br/blog/mei-sera-obrigado-a-preencher-ibs-cbs/) | ⚠️ ainda não definida |
| IBS/CBS fixo do MEI em 2027–2028 | CBS R$ 0,994 + IBS R$ 0,006 (total das parcelas fixas: R$ 7,00) | LC 214, Anexo VII (Planalto) | ✅ conferido. Tabela até 2033 em `backend/src/data/legislacao.ts` |

Sugestão de formato:

```json
{
  "2026": {
    "salario_minimo": 1621.00,
    "das_mei": { "inss": 81.05, "icms": 1.00, "iss": 5.00 },
    "limite_mei_anual": 81000.00,
    "limite_nano_anual": 40500.00,
    "fontes": { "das_mei": "https://agenciabrasil.ebc.com.br/..." }
  },
  "2027": { "...": "preencher quando o Senado fixar a CBS" }
}
```

---

## 3. APIs externas

| API | O que dá | Custo / limite | Observação |
|---|---|---|---|
| **BrasilAPI**: `brasilapi.com.br/api/cnpj/v1/{cnpj}` | Dados cadastrais do CNPJ (razão social, CNAE principal e secundários, situação) | Grátis | Ótima para o onboarding: o usuário digita o CNPJ e o perfil é preenchido. ⚠️ conferir se retorna a flag de opção pelo MEI/Simples |
| **BrasilAPI**: `/api/feriados/v1/{ano}` | Feriados nacionais | Grátis | Ajustar vencimento do DAS que cai em feriado ou fim de semana |
| **IBGE CNAE**: `servicodados.ibge.gov.br/api/v2/cnae/subclasses/{codigo}` ([docs](https://servicodados.ibge.gov.br/api/docs/CNAE?versao=2)) | Descrição oficial de cada CNAE | Grátis | Cruzar com o Anexo XI para dizer se a atividade é permitida ao MEI |
| **CNPJá aberta** ([docs](https://cnpja.com/api/open)) | CNPJ | Grátis, 5 consultas/min por IP | Plano B da BrasilAPI. Não traz regime tributário |
| **Serpro: Consulta CNPJ** ([catálogo gov.br](https://www.gov.br/conecta/catalogo/apis/consulta-cnpj)) | CNPJ oficial em tempo real | Pago | Só para produção, não para o hackathon |
| **NFS-e Nacional** ([documentação técnica](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica)) | Emitir nota via API (envio de DPS) | Grátis, mas **exige certificado digital e-CNPJ** | Na demo, **simular** a emissão (mock) e citar que a integração real existe. Há ambiente de produção restrita para testes |
| **Dados abertos do CNPJ** (Receita, arquivos mensais) | Base completa de empresas | Grátis, ~GBs por arquivo | Não usar no hackathon. Pode servir para estatísticas no pitch (ex.: quantos MEIs existem) |

---

## 4. Dados do próprio usuário (gerados no app)

Não vêm de fonte externa, mas são o coração da personalização:
- **Perfil:** CNPJ, CNAE(s), município, vende para PF ou PJ (% B2B), tem funcionário?
- **Movimentações:** receitas e despesas (texto, áudio ou foto de comprovante).
- **Histórico de DAS** pagos (informado pelo usuário; não há API pública gratuita para consultar).

⚠️ **LGPD:** são dados financeiros. Definir consentimento, onde ficam armazenados e se dá para excluir.

---

## 5. Pontos em aberto (checar antes da demo)

1. **MEI pode optar pelo regime regular de IBS/CBS?** ~~A LC 227 estendeu a opção ao MEI~~ **Correção:** no texto compilado, o art. 41, § 3º, da LC 214 dá a opção só aos "optantes pelo Simples Nacional", e o art. 18-A, § 3º, IV, "b", da LC 123 manda o MEI recolher IBS/CBS em valor fixo. A [OAB/PE](https://editoraoabdigital.org.br/apuracao-pelo-regime-regular-de-ibs-e-cbs-para-os-meis/) lê de outro jeito, então continua como ponto para o contador. Detalhes em [legislacao-comparativo.md](legislacao-comparativo.md) §3.4.
2. ~~Valores fixos de IBS/CBS do MEI em 2027~~ ✅ Conferido no Anexo VII da LC 214.
3. **Alíquota da CBS 2027:** depende de resolução do Senado (prazo: 15/12/2026).
4. **Obrigatoriedade de nota fiscal para venda de mercadoria pelo MEI a partir de 2027:** uma fonte afirma que passa a ser obrigatória ([Meu Contador Online](https://www.meucontadoronline.com.br/blog/mei-sera-obrigado-a-preencher-ibs-cbs/)).
5. **Versão vigente do Anexo XI** (ocupações MEI): houve inclusões e exclusões por resoluções posteriores.

## Divisão sugerida com o fluxo de agentes

O contrato entre dados e agentes é a **assinatura das ferramentas**. Combinem cedo:

```
buscar_legislacao(pergunta: str, top_k: int = 5) -> [{trecho, fonte, url, artigo, vigencia}]
consultar_cnpj(cnpj: str) -> {razao_social, cnae_principal, cnaes_secundarios, municipio, uf, situacao}
verificar_cnae(cnae: str) -> {descricao, permitido_mei: bool, ocupacao, recolhe: "ICMS"|"ISS"|"ambos"}
obter_parametros(ano: int) -> {salario_minimo, das_mei, limite_mei_anual, ...}
```

Assim o colega do agente usa dados falsos (mocks) desde o primeiro dia, enquanto você troca os mocks pelas fontes reais.
