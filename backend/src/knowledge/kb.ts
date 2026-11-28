// src/knowledge/kb.ts — Base de conhecimento do chat (PLANO-FASE-2 §5). Snapshot datado, sem I/O.
// Só fatos que já estão no repositório (data/legislacao*.ts, defaults/legal-basis.ts, docs/legislacao-*.md,
// docs/fontes-de-dados.md). `verificadoEm` só tem data quando o repositório registra leitura da fonte oficial.
// `canonico` (ou `texto`) é mostrado literalmente ao usuário: frases curtas, autocontidas, em pt-BR simples.
import type { ISODate } from "../contracts/index.js";
import type { Confianca, SourceRef } from "../chat/types.js";

export type TemaKb =
  | "TETO" | "EMPREGADOS" | "DAS" | "DECLARACAO" | "NOTA_FISCAL" | "DIVIDAS" | "DESENQUADRAMENTO"
  | "REFORMA" | "NANOEMPREENDEDOR" | "ALERTAS" | "ISS_AUTONOMO" | "INSCRICAO_ESTADUAL" | "ALVARA"
  | "TAXAS" | "ICMS_ST" | "SANITARIA" | "AMBULANTE" | "RESIDENCIA" | "ABERTURA";

export const TEMAS_KB: TemaKb[] = [
  "TETO", "EMPREGADOS", "DAS", "DECLARACAO", "NOTA_FISCAL", "DIVIDAS", "DESENQUADRAMENTO", "REFORMA",
  "NANOEMPREENDEDOR", "ALERTAS", "ISS_AUTONOMO", "INSCRICAO_ESTADUAL", "ALVARA", "TAXAS", "ICMS_ST",
  "SANITARIA", "AMBULANTE", "RESIDENCIA", "ABERTURA",
];

export interface KbEntry {
  id: string;
  tema: TemaKb;
  texto: string;
  canonico?: string;
  fontes: string[];              // ids de KB_SOURCES
  vigenciaInicio: ISODate;
  vigenciaFim: ISODate | null;   // exclusivo
  verificadoEm: ISODate | null;
  confianca: Confianca;
  palavras: string[];
}

const D = "2026-11-28"; // data da pesquisa/conferência registrada no repositório
const PLANALTO = "https://www.planalto.gov.br/ccivil_03/leis/lcp/";

const src = (id: string, titulo: string, url: string, verificadoEm: ISODate | null, inicio: ISODate, confianca: Confianca, tipo: SourceRef["tipo"] = "LEI"): SourceRef =>
  ({ id, titulo, url, verificadoEm, vigencia: { inicio, fim: null }, confianca, tipo });

export const KB_SOURCES: Record<string, SourceRef> = Object.fromEntries([
  src("LC123", "LC 123/2006, art. 18-A (MEI e SIMEI)", PLANALTO + "lcp123.htm", D, "2006-12-14", "CONFERIDO"),
  src("LC214", "LC 214/2025, Anexo VII (valores fixos do MEI)", PLANALTO + "lcp214.htm", D, "2025-01-16", "CONFERIDO"),
  src("LC214_ART26", "LC 214/2025, art. 26 (nanoempreendedor, redação da LC 227/2026)", PLANALTO + "lcp214.htm", D, "2026-01-14", "CONFERIDO"),
  src("LC214_ART41", "LC 214/2025, art. 41 (regime regular de IBS/CBS)", PLANALTO + "lcp214.htm", D, "2025-01-16", "CONTROVERSO"),
  src("LC214_ART47", "LC 214/2025, arts. 47 e 169 (crédito de quem compra do MEI)", PLANALTO + "lcp214.htm", D, "2025-01-16", "CONFERIDO"),
  src("LC238", "LC 238/2026 (teto e empregados do MEI)", PLANALTO + "lcp238.htm", D, "2026-10-21", "CONFERIDO"),
  src("LC238_REMISSAO", "LC 238/2026, arts. 5º e 6º (remissão do INSS do MEI)", PLANALTO + "lcp238.htm", D, "2026-10-21", "CONTROVERSO"),
  src("PGFN_MEI", "PGFN: perguntas frequentes sobre o perdão do MEI", "https://www.gov.br/pgfn/pt-br/servicos/perguntas-frequentes/perguntas-frequentes-perdao-do-mei", null, "2026-10-21", "CONTROVERSO"),
  src("LEI9430", "Lei 9.430/1996, art. 61 (multa e juros de mora)", "https://www.planalto.gov.br/ccivil_03/leis/l9430.htm", null, "1996-12-27", "SECUNDARIA"),
  src("PORTAL_MEI", "Portal do Empreendedor (gov.br)", "https://www.gov.br/empresas-e-negocios/pt-br/empreendedor", null, "2026-01-01", "SECUNDARIA"),
  src("CGSN169", "Resolução CGSN 169/2022 e NT 2023-001 (NFS-e nacional do MEI)", "https://www.gov.br/nfse/pt-br/nt-2023-001-obrigatoriedade-da-nfs-e-nacional-para-o-mei.pdf", D, "2023-09-01", "CONFERIDO"),
  src("RIO_ISS_MEI", "Prefeitura do Rio: ISS do MEI", "https://carioca.rio/servicos/iss-microempreendedor-individual-mei/", D, "2023-09-01", "CONFERIDO"),
  src("RIO_ISS_AUTONOMO", "Prefeitura do Rio: ISS do profissional autônomo", "https://carioca.rio/servicos/iss-profissional-autonomo-autonomo-estabelecido-autonomo-equiparado-a-empresa-e-autonomo-nao-estabelecido/", D, "2026-01-01", "CONFERIDO"),
  src("SEFAZ533", "Resolução SEFAZ-RJ 533/2023 (Inscrição Estadual do MEI)", "https://portal.fazenda.rj.gov.br/cadastro/microempreendedor-individual-mei/", D, "2023-01-01", "CONFERIDO"),
  src("SEFAZ_DIFAL", "SEFAZ-RJ: diferencial de alíquota e ICMS-ST", "https://portal.fazenda.rj.gov.br/icms/diferencial-de-aliquota/", null, "2026-01-01", "CONTROVERSO"),
  src("CBMERJ_NT107", "NT CBMERJ 1-07 (atividades de baixo risco)", "https://cbmerj.rj.gov.br/wp-content/uploads/2022/04/NT-1-07-Atividades-economicas-de-baixo-risco-2020.pdf", D, "2020-01-01", "CONFERIDO"),
  src("LCRIO238_2021", "LC municipal do Rio 238/2021 (Liberdade Econômica)", "https://www.legisweb.com.br/legislacao/?id=424862", null, "2021-01-01", "SECUNDARIA"),
  src("LCRIO_TAXAS", "LC 123/2006, art. 4º, e prática municipal no Rio (taxas do MEI)", "https://www.legisweb.com.br/legislacao/?id=424862", null, "2021-01-01", "CONTROVERSO"),
  src("DECRIO40710", "Decreto Rio 40.710/2015 (MEI)", "https://www.normasbrasil.com.br/norma/decreto-40710-2015-rio-de-janeiro_304488.html", null, "2015-01-01", "SECUNDARIA"),
  src("DECRIO57501", "Decreto Rio 57.501/2026 (licença sanitária)", "https://doweb.rio.rj.gov.br/", null, "2026-01-01", "SECUNDARIA"),
  src("DECRIO58256", "Decreto Rio 58.256/2026 (Tolerância Zero)", "https://www.mpf.mp.br/o-mpf/unidades/pr-rj/noticias/em-audiencia-publica-mpf-aponta-necessidade-de-dialogo-com-trabalhadores-ambulantes-e-ilegalidades-em-programa-da-prefeitura-do-rio", null, "2026-07-16", "SECUNDARIA"),
  src("EMPRIO_ALERTAS", "Regra de alertas do aplicativo Emprio", "https://emprio.local/regras/alertas", null, "2026-01-01", "CONFERIDO", "MOTOR"),
].map((s) => [s.id, s]));

export const KB: KbEntry[] = [
  // ───── Abertura ─────
  { id: "ABERTURA_MEI", tema: "ABERTURA", fontes: ["LC123", "PORTAL_MEI"], vigenciaInicio: "2021-01-01", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "Abrir o MEI é gratuito e feito pela internet, no Portal do Empreendedor, com a sua conta gov.br. O CNPJ e o Certificado do MEI saem ao fim do cadastro. Antes, confira se a sua atividade é permitida ao MEI e se você não é sócio ou titular de outra empresa.",
    palavras: ["abrir", "abertura", "criar", "formalizar", "formalizacao", "cnpj", "portal", "empreendedor", "gov", "cadastro", "virar", "registrar", "tirar"] },
  // ───── Teto ─────
  { id: "TETO_2026", tema: "TETO", fontes: ["LC123"], vigenciaInicio: "2026-01-01", vigenciaFim: "2027-01-01", verificadoEm: D, confianca: "CONFERIDO",
    texto: "Em 2026 o teto de faturamento do MEI é de R$ 81.000 por ano. No ano de abertura, o limite é de R$ 6.750 por mês de atividade.",
    palavras: ["teto", "limite", "faturamento", "receita", "anual", "81", "2026", "abertura"] },
  { id: "TETO_2027", tema: "TETO", fontes: ["LC238"], vigenciaInicio: "2027-01-01", vigenciaFim: "2028-01-01", verificadoEm: D, confianca: "CONFERIDO",
    texto: "Em 2027 o teto de faturamento do MEI é de R$ 110.000 por ano (LC 238/2026). No ano de abertura, o limite é de R$ 9.166,67 por mês de atividade.",
    palavras: ["teto", "limite", "faturamento", "receita", "anual", "110", "2027", "abertura"] },
  { id: "TETO_2028", tema: "TETO", fontes: ["LC238"], vigenciaInicio: "2028-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "A partir de 2028 a LC 238/2026 prevê teto de R$ 140.000 por ano para o MEI (R$ 11.666,67 por mês no ano de abertura). Esse aumento depende da condição orçamentária do art. 3º da lei.",
    palavras: ["teto", "limite", "faturamento", "receita", "anual", "140", "2028", "orcamento"] },
  { id: "TETO_MUDANCA_LC238", tema: "TETO", fontes: ["LC238"], vigenciaInicio: "2026-10-21", vigenciaFim: "2028-01-01", verificadoEm: D, confianca: "CONFERIDO",
    texto: "A LC 238/2026 aumenta o teto do MEI: continua R$ 81.000 em 2026, passa a R$ 110.000 em 2027 e a R$ 140.000 a partir de 2028, este último condicionado ao art. 3º da lei.",
    palavras: ["teto", "limite", "novo", "aumento", "mudanca", "lei", "238", "2027", "2028", "faturamento"] },
  // ───── Empregados ─────
  { id: "EMPREGADOS_2026", tema: "EMPREGADOS", fontes: ["LC123"], vigenciaInicio: "2026-01-01", vigenciaFim: "2027-01-01", verificadoEm: D, confianca: "CONFERIDO",
    texto: "Até 2026 o MEI pode ter só 1 empregado, que recebe o salário mínimo ou o piso da categoria.",
    palavras: ["empregado", "funcionario", "contratar", "contratacao", "salario", "piso"] },
  { id: "EMPREGADOS_2027", tema: "EMPREGADOS", fontes: ["LC238"], vigenciaInicio: "2027-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "A partir de 2027 o MEI pode ter até 2 empregados, cada um recebendo o salário mínimo ou o piso da categoria (LC 238/2026).",
    palavras: ["empregado", "funcionario", "contratar", "contratacao", "segundo", "dois"] },
  // ───── DAS ─────
  { id: "DAS_COMPOSICAO_2026", tema: "DAS", fontes: ["LC123"], vigenciaInicio: "2026-01-01", vigenciaFim: "2027-01-01", verificadoEm: D, confianca: "CONFERIDO",
    texto: "Em 2026 o DAS do MEI soma o INSS (5% do salário mínimo, R$ 81,05) com R$ 1,00 de ICMS para comércio e indústria e R$ 5,00 de ISS para serviços.",
    palavras: ["das", "guia", "boleto", "inss", "icms", "iss", "valor", "mensal", "imposto", "pagar"] },
  { id: "DAS_VALOR_FIXO", tema: "DAS", fontes: ["LC123"], vigenciaInicio: "2006-12-14", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "O MEI paga um valor fixo por mês no DAS, nunca um percentual sobre a venda. O Rio e o Estado do RJ não aplicam suas alíquotas de ISS e ICMS ao MEI.",
    palavras: ["das", "fixo", "percentual", "aliquota", "iss", "icms", "imposto", "nota", "venda"] },
  { id: "DAS_VENCIMENTO", tema: "DAS", fontes: ["PORTAL_MEI"], vigenciaInicio: "2026-01-01", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "O DAS do MEI vence no dia 20 de cada mês.",
    palavras: ["das", "vencimento", "vence", "prazo", "dia", "pagar", "guia", "quando"] },
  { id: "DAS_2027", tema: "DAS", fontes: ["LC214"], vigenciaInicio: "2027-01-01", vigenciaFim: "2029-01-01", verificadoEm: D, confianca: "CONFERIDO",
    texto: "Em 2027 e 2028 entram no DAS a CBS de R$ 0,994 e o IBS de R$ 0,006. A parte fixa sem o INSS fica em R$ 6,00 para serviços e R$ 2,00 para comércio. O INSS continua sendo 5% do salário mínimo do ano.",
    palavras: ["das", "2027", "2028", "cbs", "ibs", "reforma", "valor", "aumento", "inss"] },
  { id: "DAS_2029_2033", tema: "DAS", fontes: ["LC214"], vigenciaInicio: "2029-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "De 2029 a 2032 o ICMS e o ISS do DAS caem 10% ao ano e o IBS sobe. Em 2033 a parte fixa vira só CBS de R$ 1,00 e IBS de R$ 2,00, além do INSS.",
    palavras: ["das", "2029", "2030", "2031", "2032", "2033", "cbs", "ibs", "reforma", "transicao"] },
  // ───── Declaração ─────
  { id: "DASN_SIMEI", tema: "DECLARACAO", fontes: ["PORTAL_MEI"], vigenciaInicio: "2026-01-01", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "A declaração anual do MEI (DASN-SIMEI) deve ser entregue até 31 de maio, com o faturamento do ano anterior.",
    palavras: ["dasn", "simei", "declaracao", "anual", "prazo", "maio", "entregar", "faturamento"] },
  // ───── Nota fiscal ─────
  { id: "NFSE_NACIONAL", tema: "NOTA_FISCAL", fontes: ["CGSN169"], vigenciaInicio: "2023-09-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "Para serviços, o MEI emite a NFS-e no padrão nacional, obrigatória desde 1º de setembro de 2023. Para empresa a nota é obrigatória; para pessoa física é facultativa.",
    palavras: ["nota", "fiscal", "nfse", "nfs", "nacional", "emitir", "servico", "pessoa", "fisica", "cliente", "obrigatoria"] },
  { id: "NOTA_CARIOCA", tema: "NOTA_FISCAL", fontes: ["RIO_ISS_MEI"], vigenciaInicio: "2023-09-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    canonico: "O MEI não pode emitir Nota Carioca. No Rio ele emite a NFS-e no padrão nacional, e desde 2026 todo contribuinte de ISS da cidade usa só o padrão nacional.",
    texto: "Nota Carioca é vedada ao MEI desde 01/09/2023. Desde 01/01/2026 todo ISS do Rio usa só a NFS-e nacional; a Nota Carioca fica só para consultar notas antigas.",
    palavras: ["nota", "carioca", "nfse", "rio", "prefeitura", "emitir", "nacional"] },
  { id: "NFE_MERCADORIA", tema: "NOTA_FISCAL", fontes: ["SEFAZ533"], vigenciaInicio: "2023-01-01", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "Para vender mercadoria, o MEI usa a NF-e estadual, que exige Inscrição Estadual no RJ.",
    palavras: ["nota", "nfe", "mercadoria", "produto", "venda", "comercio", "inscricao", "estadual"] },
  { id: "NOTA_2027", tema: "NOTA_FISCAL", fontes: ["LC214"], vigenciaInicio: "2027-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "A partir de 2027 a nota fiscal ganha campos de IBS e CBS, mas o MEI não calcula nem destaca esses valores: eles já estão no DAS.",
    palavras: ["nota", "fiscal", "ibs", "cbs", "2027", "reforma", "destacar", "emissor"] },
  // ───── Dívidas ─────
  { id: "DIVIDAS_REMISSAO", tema: "DIVIDAS", fontes: ["LC238_REMISSAO", "PGFN_MEI"], vigenciaInicio: "2026-10-21", vigenciaFim: null, verificadoEm: D, confianca: "CONTROVERSO",
    texto: "A LC 238/2026 prevê perdão (remissão) da contribuição do MEI ao INSS 'até 13 de outubro de 2026'. A lei não diz se essa é a data de vencimento; a PGFN entende que sim. Ponto controverso.",
    canonico: "A LC 238/2026 prevê perdão da dívida de INSS do MEI até 13 de outubro de 2026, mas o alcance ainda é controverso: a lei não deixa claro se essa data é a do vencimento. Confirme com um contador antes de pagar INSS de competências antigas.",
    palavras: ["divida", "atrasado", "atraso", "perdao", "remissao", "anistia", "inss", "238", "pgfn", "debito", "das"] },
  { id: "DIVIDAS_REMISSAO_PEDIDO", tema: "DIVIDAS", fontes: ["LC238_REMISSAO", "PGFN_MEI"], vigenciaInicio: "2026-10-21", vigenciaFim: null, verificadoEm: D, confianca: "CONTROVERSO",
    texto: "O art. 6º da LC 238/2026 condiciona a baixa da dívida a um pedido, enquanto a PGFN diz que a baixa é automática. A lei não prevê devolução do que já foi pago.",
    canonico: "Não está claro se o perdão do INSS do MEI é automático ou se precisa ser pedido: a lei fala em pedido e a PGFN fala em baixa automática. O que já foi pago não é devolvido.",
    palavras: ["divida", "perdao", "remissao", "pedido", "automatico", "devolucao", "restituicao", "pago", "pgfn", "inss"] },
  { id: "DIVIDAS_ICMS_ISS", tema: "DIVIDAS", fontes: ["LC238_REMISSAO"], vigenciaInicio: "2026-10-21", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "O perdão da LC 238/2026 alcança só o INSS. O ICMS e o ISS atrasados do DAS continuam devidos, porque pertencem ao Estado e ao Município.",
    palavras: ["divida", "perdao", "icms", "iss", "atrasado", "estado", "municipio", "das", "remissao"] },
  { id: "DIVIDAS_MORA", tema: "DIVIDAS", fontes: ["LEI9430"], vigenciaInicio: "1996-12-27", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "DAS pago em atraso tem multa de 0,33% por dia, limitada a 20%, e juros pela taxa Selic.",
    palavras: ["multa", "juros", "atraso", "atrasado", "selic", "das", "mora", "pagar"] },
  // ───── Desenquadramento ─────
  { id: "DESENQ_ATE_20", tema: "DESENQUADRAMENTO", fontes: ["LC123"], vigenciaInicio: "2006-12-14", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "Se o faturamento do ano passar do teto em até 20%, o desenquadramento do MEI só vale a partir de 1º de janeiro do ano seguinte.",
    palavras: ["passar", "estourar", "ultrapassar", "excesso", "teto", "limite", "desenquadramento", "20", "desenquadrar"] },
  { id: "DESENQ_ACIMA_20", tema: "DESENQUADRAMENTO", fontes: ["LC123"], vigenciaInicio: "2006-12-14", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "Se o faturamento do ano passar do teto em mais de 20%, o desenquadramento retroage a 1º de janeiro do próprio ano. Nesse caso, procure um contador.",
    palavras: ["passar", "estourar", "ultrapassar", "excesso", "teto", "limite", "desenquadramento", "retroativo", "20"] },
  // ───── Alertas do produto ─────
  { id: "ALERTAS_80_95", tema: "ALERTAS", fontes: ["EMPRIO_ALERTAS"], vigenciaInicio: "2026-01-01", vigenciaFim: null, verificadoEm: null, confianca: "CONFERIDO",
    texto: "Os avisos de 80% e 95% do teto são alertas do aplicativo Emprio para ajudar no planejamento. Eles não estão na lei; a lei define o teto e o que acontece quando ele é ultrapassado.",
    palavras: ["alerta", "aviso", "80", "95", "atencao", "critico", "teto", "limite", "aplicativo"] },
  // ───── Reforma ─────
  { id: "REGIME_REGULAR_IBS_CBS", tema: "REFORMA", fontes: ["LC214_ART41"], vigenciaInicio: "2027-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONTROVERSO",
    texto: "Pelo texto da LC 214/2025, o MEI paga CBS e IBS em valores fixos e não tem a opção de apurar esses tributos por fora do DAS. Há quem leia a LC 227/2026 de outro jeito; confirme com um contador.",
    palavras: ["regime", "regular", "ibs", "cbs", "credito", "opcao", "fora", "das", "hibrido", "simples", "reforma"] },
  { id: "CREDITO_B2B", tema: "REFORMA", fontes: ["LC214_ART47"], vigenciaInicio: "2027-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "A partir de 2027, a empresa que compra do MEI só aproveita como crédito o IBS e a CBS pagos no DAS, que são centavos por mês. A exceção é o frete de transportador autônomo de carga, que gera crédito presumido.",
    palavras: ["credito", "empresa", "cliente", "b2b", "ibs", "cbs", "frete", "transportador", "compra", "reforma"] },
  { id: "NANOEMPREENDEDOR", tema: "NANOEMPREENDEDOR", fontes: ["LC214_ART26"], vigenciaInicio: "2026-01-14", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "Nanoempreendedor é a pessoa física com receita abaixo de 50% do teto do MEI que não aderiu ao MEI. Esse limite é de R$ 40.500 em 2026, R$ 55.000 em 2027 e R$ 70.000 a partir de 2028. Ela não é contribuinte de IBS e CBS. Motorista e entregador de aplicativo contam só 25% do valor bruto recebido.",
    palavras: ["nano", "nanoempreendedor", "pessoa", "fisica", "aplicativo", "motorista", "entregador", "ibs", "cbs", "alternativa"] },
  // ───── Rio e RJ ─────
  { id: "ISS_AUTONOMO_DUPLICIDADE", tema: "ISS_AUTONOMO", fontes: ["LC123", "RIO_ISS_AUTONOMO"], vigenciaInicio: "2026-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "O ISS do MEI já é pago em valor fixo no DAS. Quem virou MEI sem dar baixa na inscrição de autônomo no Rio pode continuar recebendo cobrança trimestral de ISS, o que é duplicidade. Para dar baixa, o ISS de autônomo e a TIS precisam estar em dia.",
    palavras: ["iss", "autonomo", "trimestral", "cobranca", "duplicidade", "baixa", "inscricao", "prefeitura", "notificacao", "tis"] },
  { id: "INSCRICAO_ESTADUAL_RJ", tema: "INSCRICAO_ESTADUAL", fontes: ["SEFAZ533"], vigenciaInicio: "2023-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "No RJ, o MEI de comércio ou indústria precisa de Inscrição Estadual, pedida sem custo pelo REGIN/JUCERJA. Sem ela não emite NF-e.",
    palavras: ["inscricao", "estadual", "sefaz", "comercio", "industria", "icms", "jucerja", "regin", "nfe"] },
  { id: "ALVARA_BAIXO_RISCO", tema: "ALVARA", fontes: ["LCRIO238_2021"], vigenciaInicio: "2021-01-01", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "No Rio, atividade de baixo risco não depende de licenciamento, e o Alvará a Jato dá a licença na hora por autodeclaração para cerca de 300 atividades. Zoneamento e regras sanitárias continuam valendo.",
    palavras: ["alvara", "licenca", "jato", "baixo", "risco", "prefeitura", "abrir", "funcionamento"] },
  { id: "BOMBEIROS_TAXA_INCENDIO", tema: "TAXAS", fontes: ["CBMERJ_NT107"], vigenciaInicio: "2020-01-01", vigenciaFim: null, verificadoEm: D, confianca: "CONFERIDO",
    texto: "No RJ, atividade de baixo risco fica dispensada da regularização e da taxa de licenciamento dos Bombeiros, mas a Taxa de Incêndio anual continua devida.",
    palavras: ["bombeiros", "taxa", "incendio", "licenciamento", "baixo", "risco", "cbmerj"] },
  { id: "TAXAS_MUNICIPAIS", tema: "TAXAS", fontes: ["LCRIO_TAXAS"], vigenciaInicio: "2021-01-01", vigenciaFim: null, verificadoEm: null, confianca: "CONTROVERSO",
    texto: "A LC 123/2006 isenta o MEI de taxas de abertura, registro, alvará, licença, alteração e baixa, mas no Rio essa isenção depende de reconhecimento da Fazenda municipal. Se houver cobrança, procure um contador.",
    palavras: ["taxa", "isencao", "licenca", "municipal", "prefeitura", "cobranca", "tflf", "abertura"] },
  { id: "ICMS_ST_OUTROS_ESTADOS", tema: "ICMS_ST", fontes: ["SEFAZ_DIFAL"], vigenciaInicio: "2026-01-01", vigenciaFim: null, verificadoEm: null, confianca: "CONTROVERSO",
    texto: "O ICMS de substituição tributária e o diferencial de alíquota ficam fora do valor fixo do DAS. O MEI de comércio que compra de outro estado sem retenção pode ter de pagar ICMS-ST, com o FECP à parte. Confirme com um contador.",
    palavras: ["icms", "st", "substituicao", "difal", "outro", "estado", "compra", "fecp", "mercadoria"] },
  { id: "LICENCA_SANITARIA", tema: "SANITARIA", fontes: ["DECRIO57501"], vigenciaInicio: "2026-01-01", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "Atividades de alimentação, como marmita, lanchonete e restaurante, raramente são de baixo risco no Rio e costumam precisar de licença sanitária.",
    palavras: ["sanitaria", "vigilancia", "alimentacao", "marmita", "comida", "lanchonete", "restaurante", "licenca"] },
  { id: "AMBULANTE", tema: "AMBULANTE", fontes: ["DECRIO58256"], vigenciaInicio: "2026-07-16", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "Ser MEI não autoriza vender em via pública no Rio: é preciso licença de ambulante da Prefeitura. Na orla, o programa Tolerância Zero apreende mercadoria sem nota fiscal.",
    palavras: ["ambulante", "rua", "praia", "orla", "via", "publica", "licenca", "seop", "apreensao"] },
  { id: "RESIDENCIA_SEDE", tema: "RESIDENCIA", fontes: ["DECRIO40710"], vigenciaInicio: "2015-01-01", vigenciaFim: null, verificadoEm: null, confianca: "SECUNDARIA",
    texto: "O MEI pode usar a casa onde mora como sede. No Rio, a dispensa de alvará não vale em imóvel residencial onde o MEI não mora.",
    palavras: ["casa", "residencia", "sede", "endereco", "imovel", "condominio", "morar", "alvara"] },
];

export const kbById = (id: string): KbEntry | undefined => KB.find((e) => e.id === id);
