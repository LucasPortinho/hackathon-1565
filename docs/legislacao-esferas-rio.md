# MEI no Rio de Janeiro: leis federais x estaduais (RJ) x municipais (Rio)

Pesquisa feita em 28/11/2026. Complementa [legislacao-comparativo.md](legislacao-comparativo.md) (atual x reforma).
A versão estruturada, usada pelo agente, está em [`backend/src/data/legislacao-rio.ts`](../backend/src/data/legislacao-rio.ts).

**Confiança da informação:**
- ✅ conferido em fonte oficial (Planalto, Prefeitura, SEFAZ-RJ, CBMERJ)
- 🔎 fonte secundária (imprensa, escritório, fórum)
- ⚠️ ponto controverso ou desatualizado, confirmar com contador

> ⚠️ Material de apoio, não substitui contador ou advogado.

---

## 1. Quem manda em quê

| Esfera | Competência sobre o MEI | Principais normas |
|---|---|---|
| **Federal** | Define o que é o MEI, o teto, o DAS e o INSS, e as regras gerais de abertura, alvará e nota. Cria CBS e IBS | LC 123/2006 ✅, LC 214/2025 ✅, LC 238/2026 ✅, Lei 13.874/2019 (Liberdade Econômica), resoluções do CGSN e do CGSIM |
| **Estadual (RJ)** | ICMS (comércio e indústria), Inscrição Estadual, nota de mercadoria (NF-e), Corpo de Bombeiros, Junta Comercial | Res. SEFAZ 533/2023 ✅, Lei 8.339/2019, Lei 8.953/2020 (baixo risco), NT CBMERJ 1-07 ✅ |
| **Municipal (Rio)** | ISS (serviços), alvará e uso do solo, vigilância sanitária, ambulantes e posturas | LC municipal 238/**2021** (Liberdade Econômica carioca), Decretos 50.205/2022, 40.710/2015 e 57.501/2026 |

⚠️ **Não confundir as duas "LC 238":** a **LC federal 238/2026** muda o teto do MEI. A **LC municipal 238/2021**, do Rio, é a lei carioca de Liberdade Econômica.

---

## 2. Comparativo tema a tema

### 2.1 Tributos dentro do DAS
| Federal | Estadual (RJ) | Municipal (Rio) |
|---|---|---|
| INSS: 5% do salário mínimo (R$ 81,05 em 2026) ✅ | ICMS: **R$ 1,00** fixo, só para comércio e indústria ✅ | ISS: **R$ 5,00** fixo, só para serviços ✅ |
| Reforma: CBS R$ 0,994 a partir de 2027 | Reforma: ICMS cai 10% ao ano de 2029 a 2032 e acaba em 2033 | Reforma: ISS cai 10% ao ano de 2029 a 2032 e acaba em 2033 |

**Especificidade:** o MEI paga ICMS e ISS em valor fixo, **sem a alíquota do Estado nem a do Município**. O Rio não pode cobrar ISS de 2% a 5% sobre a nota do MEI, nem o Estado a alíquota de ICMS (mais o adicional do FECP) sobre a venda. A exceção são as compras sujeitas a substituição tributária (item 2.8).

### 2.2 Cobrança de ISS por fora (caso clássico do Rio)
| Federal | Municipal (Rio) |
|---|---|
| O MEI recolhe o ISS em valor fixo mensal no DAS, "independentemente da receita bruta" (LC 123, art. 18-A, §3º, V) ✅ | O Rio cobra ISS **trimestral** do **autônomo estabelecido** (pessoa física com inscrição municipal). Calendário de 2026: 08/04, 07/07, 07/10 e 08/01/2027 ✅ |

**Conflito comum:** quem era autônomo e virou MEI sem dar **baixa na inscrição de autônomo** continua recebendo cobrança trimestral. Cobrar ISS de autônomo de um MEI ativo é **duplicidade** (este é o **Caso 2 da demo**). Para dar baixa, o ISS de autônomo e a TIS precisam estar em dia ✅.

### 2.3 Cadastro e inscrições
| Federal | Estadual (RJ) | Municipal (Rio) |
|---|---|---|
| CNPJ gratuito pelo Portal do Empreendedor | **Inscrição Estadual obrigatória** para MEI com ICMS (comércio e indústria). Res. SEFAZ 533/2023, prazo final 30/01/2024, pedido pelo REGIN/JUCERJA, sem custo ✅. Antes era facultativa (Lei 8.339/2019) | Inscrição municipal / **Alvará a Jato** (autodeclaração no Carioca Digital) para atividades de baixo risco 🔎 |

**Especificidade do RJ:** muitos estados ainda dispensam a Inscrição Estadual do MEI. No RJ ela é obrigatória para quem vende produtos. Segundo a SEFAZ, mais de 100 mil MEIs já fizeram, mas muitos ainda não. Sem ela, o MEI não consegue emitir NF-e e pode ser autuado.

### 2.4 Alvará e licença de funcionamento
| Federal | Estadual (RJ) | Municipal (Rio) |
|---|---|---|
| Atividade de baixo risco não precisa de alvará (Lei 13.874/2019). O MEI fica dispensado de alvará pela Res. CGSIM 59/2020, que **depende de adesão do ente** 🔎 | Lei 8.953/2020 classifica as atividades de baixo risco no Estado 🔎. **Bombeiros (NT CBMERJ 1-07):** baixo risco dispensa regularização e taxa de licenciamento ✅ | LC 238/2021: baixo risco "não depende de licenciamento". Dec. 50.205/2022 classifica o risco 🔎. **Alvará a Jato:** cerca de 300 atividades (80% das atividades da cidade) com licença na hora por autodeclaração 🔎 |

**Especificidades do Rio:**
- Começar a atividade de baixo risco **antes** de a Prefeitura confirmar a inscrição é infração, com multa de 3 vezes a taxa devida (Dec. 50.205/2022) 🔎.
- Dispensa de alvará **não dispensa** as regras de zoneamento, sanitárias, ambientais e de segurança. A fiscalização pode vir depois.

### 2.5 Trabalhar em casa
| Federal | Municipal (Rio) |
|---|---|
| O MEI pode usar a residência como sede. A prefeitura pode questionar o endereço a qualquer tempo (Res. CGSIM) 🔎 | **Dec. 40.710/2015:** a dispensa de alvará do MEI **não vale em imóvel residencial onde ele não mora**. Desrespeitar a regra equivale a funcionar sem alvará. Atividade proibida no município continua proibida 🔎 |

Também vale a **convenção do condomínio**: atendimento ao público, estoque ou barulho podem ser vetados mesmo com alvará.

### 2.6 Nota fiscal
| Federal | Estadual (RJ) | Municipal (Rio) |
|---|---|---|
| **Serviço:** NFS-e padrão nacional obrigatória desde 01/09/2023 (Res. CGSN 169/2022). Para pessoa física é facultativa, para empresa é obrigatória ✅ | **Mercadoria:** NF-e estadual. Exige Inscrição Estadual. Obrigatória na venda para empresa | **Nota Carioca vedada ao MEI** desde 01/09/2023 ✅. Desde 01/01/2026 todo contribuinte de ISS do Rio usa só o padrão nacional ✅ |

⚠️ **Impacto no produto:** a SPEC e o FLOW-01 ainda falam em "emissão na Nota Carioca". Para o MEI o correto é **NFS-e Nacional**.

### 2.7 Taxas
| Federal | Estadual (RJ) | Municipal (Rio) |
|---|---|---|
| **Isenção** de taxas e emolumentos de abertura, registro, alvará, licença, alteração e baixa (LC 123, art. 4º, §§3º e 3º-A) 🔎 | Bombeiros: baixo risco não paga taxa de licenciamento, mas a **Taxa de Incêndio anual continua** ✅ | A taxa de licença não é devida pelo MEI (prática relatada por contadores) 🔎 ⚠️ |

⚠️ **Controvérsia:** há quem defenda que a isenção da LC 123 só alcança taxas federais (posição minoritária). Algumas prefeituras cobram taxa de fiscalização (TFLF) do MEI, o que já gerou desenquadramento por falta de pagamento em outros estados. No Rio, a isenção depende de reconhecimento pela Secretaria Municipal de Fazenda.

### 2.8 Compras de outros estados (ICMS)
| Federal | Estadual (RJ) |
|---|---|
| O ICMS de substituição tributária e o DIFAL ficam fora do valor fixo do Simples (LC 123, art. 13, §1º, XIII) 🔎 | Mercadoria sujeita a ST vinda de outro estado **sem retenção**: o MEI pode ter de pagar o ICMS-ST, com o **FECP** calculado à parte 🔎 ⚠️ |

⚠️ Os contadores divergem sobre o MEI pagar DIFAL em compras para uso e consumo. Vale para comércio que compra fora do RJ (ex.: roupas, com 80 mil MEIs no RJ).

### 2.9 Vigilância sanitária
| Federal | Municipal (Rio) |
|---|---|
| A LC 123 prevê licenciamento sanitário proporcional ao risco e dispensa para o MEI de baixo risco 🔎 | **Dec. 57.501/2026** regulamenta a licença sanitária e agropecuária sob a LC 238/2021 e manda revisar os critérios de risco 🔎. Licença sanitária pelo Carioca Digital |

**Relevância:** alimentação é um dos maiores grupos de MEIs no RJ (marmita com 75 mil, lanchonete com 50 mil, restaurante com 37 mil). Essas atividades têm risco sanitário e **raramente estão no "baixo risco"**.

### 2.10 Ambulantes e comércio em via pública
| Federal | Municipal (Rio) |
|---|---|
| Ser MEI **não autoriza** usar espaço público | Precisa de licença de ambulante da Prefeitura (SEOP). O **Programa Tolerância Zero** (Dec. 58.256/2026), em vigor desde 16/07/2026 na orla, apreende mercadoria sem nota fiscal. Há ação do MPF contra o programa 🔎. São cerca de 35 mil trabalhadores de rua, poucos licenciados |

**Para o agente:** o MEI ambulante precisa de **CNPJ, NF-e (Inscrição Estadual) e licença municipal**, três esferas diferentes.

### 2.11 Dívidas
| Federal | Estadual e municipal |
|---|---|
| **LC 238/2026:** perdão integral das dívidas **da União** do MEI até 13/10/2026, **só da contribuição ao INSS** (art. 18-A, §3º, V, "a") ✅ | **O ICMS (R$ 1) e o ISS (R$ 5) atrasados do DAS não são perdoados**, porque pertencem ao Estado e ao Município ✅ |

**Especificidade:** o MEI com DAS atrasado ainda deve a parte de ICMS/ISS mais os encargos. O agente não deve dizer "sua dívida foi perdoada" sem ressalva.

### 2.12 Reforma tributária: quem perde e quem ganha
| Federal | Estadual (RJ) | Municipal (Rio) |
|---|---|---|
| A CBS (federal) entra em 2027 e substitui PIS/Cofins | O ICMS do DAS cai de R$ 1,00 para R$ 0,60 entre 2029 e 2032 e some em 2033. O Estado passa a dividir o **IBS** | O ISS do DAS cai de R$ 5,00 para R$ 3,00 entre 2029 e 2032 e some em 2033. O Rio passa a dividir o **IBS** |
| | O IBS é gerido pelo **Comitê Gestor** (LC 227/2026), com estados e municípios | O Rio perde a autonomia sobre o ISS. Regras locais de ISS (como a do autônomo) deixam de valer para o MEI |

Valores fixos do MEI em 2033: CBS R$ 1,00 + IBS R$ 2,00 (LC 214, Anexo VII) ✅.

---

## 3. Resumo das diferenças que mais geram problema

| # | Situação | Esfera | O que o agente deve fazer |
|---|---|---|---|
| 1 | Cobrança de ISS de autônomo para MEI | Municipal x Federal | Gerar a defesa (LC 123, art. 18-A) e orientar a baixa da inscrição de autônomo |
| 2 | MEI de comércio sem Inscrição Estadual | Estadual | Alertar e explicar o pedido pelo REGIN/JUCERJA |
| 3 | Emissão na Nota Carioca | Municipal | Corrigir: MEI usa NFS-e Nacional |
| 4 | MEI em imóvel residencial onde não mora | Municipal | Alertar: sem dispensa de alvará (Dec. 40.710/2015) |
| 5 | Ambulante achando que o CNPJ basta | Municipal + Estadual | Listar licença da SEOP + NF-e |
| 6 | "Minha dívida foi perdoada" | Federal x Estadual/Municipal | Perdão só do INSS. ICMS e ISS seguem devidos |
| 7 | Compra de mercadoria com ST de outro estado | Estadual | Alertar sobre ICMS-ST/FECP e indicar contador |
| 8 | Alimentação sem licença sanitária | Municipal | Alertar: em geral não é baixo risco |

## Fontes
- Planalto: [LC 123/2006](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm) · [LC 214/2025](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm) · [LC 238/2026](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp238.htm)
- Prefeitura do Rio: [ISS do MEI (Nota Carioca vedada)](https://carioca.rio/servicos/iss-microempreendedor-individual-mei/) · [ISS do profissional autônomo](https://carioca.rio/servicos/iss-profissional-autonomo-autonomo-estabelecido-autonomo-equiparado-a-empresa-e-autonomo-nao-estabelecido/) · [Baixa de autônomo estabelecido](https://carioca.rio/servicos/iss-baixa-de-autonomos-estabelecidos/) · [Alvará a Jato](https://desenvolvimentourbano.prefeitura.rio/alvara-a-jato/) · [Lei de Liberdade Econômica do Rio (PDF)](https://smdeis.prefeitura.rio/wp-content/uploads/sites/50/2022/05/LLE.pdf)
- Normas municipais (texto secundário): [LC Rio 238/2021](https://www.legisweb.com.br/legislacao/?id=424862) · [Decreto Rio 50.205/2022](https://www.legisweb.com.br/legislacao/?id=427637) · [Decreto Rio 40.710/2015](https://www.normasbrasil.com.br/norma/decreto-40710-2015-rio-de-janeiro_304488.html)
- Estado do RJ: [SEFAZ-RJ: MEI](https://portal.fazenda.rj.gov.br/cadastro/microempreendedor-individual-mei/) · [SEFAZ-RJ: diferencial de alíquota](https://portal.fazenda.rj.gov.br/icms/diferencial-de-aliquota/) · [Lei estadual 8.953/2020](https://www.normasbrasil.com.br/norma/lei-8953-2020-rj_399309.html) · [CBMERJ NT 1-07 (baixo risco)](https://cbmerj.rj.gov.br/wp-content/uploads/2022/04/NT-1-07-Atividades-economicas-de-baixo-risco-2020.pdf) · [Cartilha CBMERJ de licenciamento](https://miracema.rj.gov.br/tributacao/cartilhacbmerjlicenciamento2021.pdf)
- Federal (orientação): [Res. CGSIM 59/2020](https://www.gov.br/mdic/pt-br/assuntos/drei/cgsim/arquivos/Resoluo59de2020.pdf) · [Nota técnica 55/2020: vedação de taxas do MEI pelos municípios](https://www.gov.br/empresas-e-negocios/pt-br/empreendedor/legislacao/pdf/nt_n-55-2020_a-vedacao-para-a-cobranca-de-taxas-do-mei_relacao-entre-os-municipios-e-os-microempreendedores-individuais-1.pdf) · [Cartilha do gestor público](https://www.gov.br/empresas-e-negocios/pt-br/empreendedor/entes-federados/cartilha-gestor-publico.pdf)
- Ambulantes: [MPF sobre o Programa Tolerância Zero](https://www.mpf.mp.br/o-mpf/unidades/pr-rj/noticias/em-audiencia-publica-mpf-aponta-necessidade-de-dialogo-com-trabalhadores-ambulantes-e-ilegalidades-em-programa-da-prefeitura-do-rio)
- Controvérsias: [Jus.com.br sobre o alcance da isenção de taxas](https://jus.com.br/artigos/67512/o-alcance-da-isencao-de-taxas-concedida-pela-lei-complementar-n-123-2006) · [Jornal Contábil: MEI precisa pagar DIFAL?](https://jornalcontabil.com.br/noticia/mei-precisa-pagar-diferencial-de-aliquota/)
