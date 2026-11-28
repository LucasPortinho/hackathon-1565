// src/data/legislacao-rio.ts — MEI no Rio: regras federais x estaduais (RJ) x municipais (Rio).
// Pesquisa de 28/11/2026. Documento completo: docs/legislacao-esferas-rio.md. Módulo puro (sem I/O).

export type Esfera = "FEDERAL" | "ESTADUAL_RJ" | "MUNICIPAL_RIO";
/** CONFERIDO = fonte oficial lida; SECUNDARIA = imprensa/escritório; CONTROVERSO = fontes divergem, indicar contador. */
export type Confianca = "CONFERIDO" | "SECUNDARIA" | "CONTROVERSO";

export interface RegraEsfera { esfera: Esfera; regra: string; normas: string[]; confianca: Confianca }

export interface TemaEsferas {
  id: string;
  tema: string;
  regras: RegraEsfera[];
  especificidadeRio: string;   // o que muda por ser no Rio / RJ
  acaoAgente: string;          // como o agente deve agir
}

export const NORMAS_ESFERAS: Record<string, { nome: string; esfera: Esfera; url: string }> = {
  LC123: { nome: "LC 123/2006", esfera: "FEDERAL", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm" },
  LC214: { nome: "LC 214/2025", esfera: "FEDERAL", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" },
  LC238_2026: { nome: "LC federal 238/2026", esfera: "FEDERAL", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp238.htm" },
  CGSIM59: { nome: "Resolução CGSIM 59/2020", esfera: "FEDERAL", url: "https://www.gov.br/mdic/pt-br/assuntos/drei/cgsim/arquivos/Resoluo59de2020.pdf" },
  CGSN169: { nome: "Resolução CGSN 169/2022 (NFS-e nacional do MEI)", esfera: "FEDERAL", url: "https://www.gov.br/nfse/pt-br/nt-2023-001-obrigatoriedade-da-nfs-e-nacional-para-o-mei.pdf" },
  SEFAZ533: { nome: "Resolução SEFAZ-RJ 533/2023 (Inscrição Estadual do MEI)", esfera: "ESTADUAL_RJ", url: "https://portal.fazenda.rj.gov.br/cadastro/microempreendedor-individual-mei/" },
  SEFAZ_DIFAL: { nome: "SEFAZ-RJ: diferencial de alíquota e ICMS-ST", esfera: "ESTADUAL_RJ", url: "https://portal.fazenda.rj.gov.br/icms/diferencial-de-aliquota/" },
  LE8953: { nome: "Lei estadual RJ 8.953/2020 (baixo risco)", esfera: "ESTADUAL_RJ", url: "https://www.normasbrasil.com.br/norma/lei-8953-2020-rj_399309.html" },
  CBMERJ_NT107: { nome: "NT CBMERJ 1-07 (atividades de baixo risco)", esfera: "ESTADUAL_RJ", url: "https://cbmerj.rj.gov.br/wp-content/uploads/2022/04/NT-1-07-Atividades-economicas-de-baixo-risco-2020.pdf" },
  LCRIO238_2021: { nome: "LC municipal Rio 238/2021 (Liberdade Econômica)", esfera: "MUNICIPAL_RIO", url: "https://www.legisweb.com.br/legislacao/?id=424862" },
  DECRIO50205: { nome: "Decreto Rio 50.205/2022 (classificação de risco)", esfera: "MUNICIPAL_RIO", url: "https://www.legisweb.com.br/legislacao/?id=427637" },
  DECRIO40710: { nome: "Decreto Rio 40.710/2015 (MEI)", esfera: "MUNICIPAL_RIO", url: "https://www.normasbrasil.com.br/norma/decreto-40710-2015-rio-de-janeiro_304488.html" },
  DECRIO57501: { nome: "Decreto Rio 57.501/2026 (licença sanitária)", esfera: "MUNICIPAL_RIO", url: "https://doweb.rio.rj.gov.br/" },
  DECRIO58256: { nome: "Decreto Rio 58.256/2026 (Tolerância Zero)", esfera: "MUNICIPAL_RIO", url: "https://www.mpf.mp.br/o-mpf/unidades/pr-rj/noticias/em-audiencia-publica-mpf-aponta-necessidade-de-dialogo-com-trabalhadores-ambulantes-e-ilegalidades-em-programa-da-prefeitura-do-rio" },
  RIO_ISS_MEI: { nome: "Carioca Digital: ISS do MEI", esfera: "MUNICIPAL_RIO", url: "https://carioca.rio/servicos/iss-microempreendedor-individual-mei/" },
  RIO_ISS_AUTONOMO: { nome: "Carioca Digital: ISS do autônomo", esfera: "MUNICIPAL_RIO", url: "https://carioca.rio/servicos/iss-profissional-autonomo-autonomo-estabelecido-autonomo-equiparado-a-empresa-e-autonomo-nao-estabelecido/" },
};

const F = (regra: string, normas: string[], confianca: Confianca): RegraEsfera => ({ esfera: "FEDERAL", regra, normas, confianca });
const E = (regra: string, normas: string[], confianca: Confianca): RegraEsfera => ({ esfera: "ESTADUAL_RJ", regra, normas, confianca });
const M = (regra: string, normas: string[], confianca: Confianca): RegraEsfera => ({ esfera: "MUNICIPAL_RIO", regra, normas, confianca });

export const TEMAS_ESFERAS: TemaEsferas[] = [
  { id: "DAS", tema: "Tributos dentro do DAS",
    regras: [
      F("INSS de 5% do salário mínimo (R$ 81,05 em 2026). CBS entra em 2027.", ["LC123", "LC214"], "CONFERIDO"),
      E("ICMS fixo de R$ 1,00 para comércio/indústria; cai de 2029 a 2032 e acaba em 2033.", ["LC123", "LC214"], "CONFERIDO"),
      M("ISS fixo de R$ 5,00 para serviços; cai de 2029 a 2032 e acaba em 2033.", ["LC123", "LC214"], "CONFERIDO"),
    ],
    especificidadeRio: "O Rio e o Estado não aplicam suas alíquotas ao MEI: ISS e ICMS são valores fixos definidos em lei federal.",
    acaoAgente: "Nunca calcular ISS/ICMS percentual sobre a nota do MEI." },
  { id: "ISS_AUTONOMO", tema: "Cobrança de ISS de autônomo",
    regras: [
      F("ISS do MEI é fixo no DAS, independentemente da receita (art. 18-A, § 3º, V).", ["LC123"], "CONFERIDO"),
      M("Autônomo estabelecido paga ISS trimestral; a baixa exige ISS e TIS em dia.", ["RIO_ISS_AUTONOMO"], "CONFERIDO"),
    ],
    especificidadeRio: "Quem virou MEI sem dar baixa na inscrição de autônomo continua recebendo cobrança trimestral.",
    acaoAgente: "Gerar defesa por duplicidade (Caso 2) e orientar a baixa da inscrição de autônomo." },
  { id: "INSCRICAO_ESTADUAL", tema: "Inscrição Estadual",
    regras: [
      F("CNPJ gratuito pelo Portal do Empreendedor.", ["LC123"], "CONFERIDO"),
      E("Obrigatória para MEI com atividade de ICMS (comércio/indústria), pedida pelo REGIN/JUCERJA desde 2023.", ["SEFAZ533"], "CONFERIDO"),
    ],
    especificidadeRio: "No RJ a Inscrição Estadual do MEI de vendas é obrigatória; sem ela não emite NF-e.",
    acaoAgente: "Se o CNAE for de comércio/indústria, perguntar se já tem Inscrição Estadual." },
  { id: "ALVARA", tema: "Alvará e licença",
    regras: [
      F("Baixo risco dispensa alvará; dispensa do MEI depende de adesão do ente.", ["CGSIM59"], "SECUNDARIA"),
      E("Bombeiros: baixo risco dispensa regularização e taxa de licenciamento (Taxa de Incêndio anual continua).", ["CBMERJ_NT107", "LE8953"], "CONFERIDO"),
      M("Baixo risco não depende de licenciamento; Alvará a Jato por autodeclaração; começar antes da confirmação gera multa.", ["LCRIO238_2021", "DECRIO50205"], "SECUNDARIA"),
    ],
    especificidadeRio: "Alvará a Jato cobre cerca de 300 atividades de baixo risco; o resto passa por licenciamento.",
    acaoAgente: "Indicar o Alvará a Jato e lembrar que zoneamento e regras sanitárias continuam valendo." },
  { id: "RESIDENCIA", tema: "Trabalhar em casa",
    regras: [
      F("MEI pode ter a residência como sede; a prefeitura pode questionar o endereço.", ["CGSIM59"], "SECUNDARIA"),
      M("Dispensa de alvará não vale em imóvel residencial onde o MEI não mora; equivale a funcionar sem alvará.", ["DECRIO40710"], "SECUNDARIA"),
    ],
    especificidadeRio: "Regra carioca específica para imóvel residencial de terceiros.",
    acaoAgente: "Perguntar se o MEI mora no endereço da atividade e lembrar da convenção do condomínio." },
  { id: "NOTA_FISCAL", tema: "Nota fiscal",
    regras: [
      F("Serviço: NFS-e padrão nacional obrigatória desde 01/09/2023; para PF é facultativa.", ["CGSN169"], "CONFERIDO"),
      E("Mercadoria: NF-e estadual, que exige Inscrição Estadual.", ["SEFAZ533"], "SECUNDARIA"),
      M("Nota Carioca vedada ao MEI; desde 2026 todo ISS do Rio usa só o padrão nacional.", ["RIO_ISS_MEI"], "CONFERIDO"),
    ],
    especificidadeRio: "Nada de Nota Carioca para MEI.",
    acaoAgente: "Gerar espelho de NFS-e Nacional; nunca citar emissão na Nota Carioca." },
  { id: "TAXAS", tema: "Taxas",
    regras: [
      F("Isenção de taxas de abertura, registro, alvará, licença, alteração e baixa (art. 4º, §§ 3º e 3º-A).", ["LC123"], "SECUNDARIA"),
      E("Taxa de Incêndio anual continua devida.", ["CBMERJ_NT107"], "CONFERIDO"),
      M("Taxa de licença: isenção relatada, mas depende de reconhecimento da Fazenda municipal.", ["LCRIO238_2021"], "CONTROVERSO"),
    ],
    especificidadeRio: "Há quem leia a isenção da LC 123 como só federal; outros municípios já cobraram TFLF de MEI.",
    acaoAgente: "Se houver cobrança de taxa municipal, sugerir contestar com base na LC 123 e indicar contador." },
  { id: "ICMS_ST", tema: "Compras de outros estados",
    regras: [
      F("ICMS-ST e DIFAL ficam fora do valor fixo do Simples (art. 13, § 1º, XIII).", ["LC123"], "SECUNDARIA"),
      E("Mercadoria com ST sem retenção na origem: o MEI pode ter de pagar o ICMS-ST, com FECP à parte.", ["SEFAZ_DIFAL"], "CONTROVERSO"),
    ],
    especificidadeRio: "O RJ cobra o adicional do FECP separado do ICMS.",
    acaoAgente: "Alertar o MEI de comércio que compra fora do RJ e indicar contador." },
  { id: "SANITARIA", tema: "Vigilância sanitária",
    regras: [
      F("Licenciamento sanitário proporcional ao risco.", ["LC123"], "SECUNDARIA"),
      M("Decreto 57.501/2026 regulamenta a licença sanitária sob a LC 238/2021.", ["DECRIO57501", "LCRIO238_2021"], "SECUNDARIA"),
    ],
    especificidadeRio: "Alimentação (marmita, lanchonete, restaurante) é grande parte dos MEIs do RJ e raramente é baixo risco.",
    acaoAgente: "Para CNAE de alimentação, alertar sobre a licença sanitária." },
  { id: "AMBULANTE", tema: "Ambulante e via pública",
    regras: [
      F("Ser MEI não autoriza ocupar espaço público.", ["LC123"], "SECUNDARIA"),
      M("Exige licença de ambulante (SEOP). Tolerância Zero apreende mercadoria sem nota.", ["DECRIO58256"], "SECUNDARIA"),
    ],
    especificidadeRio: "Programa Tolerância Zero (2026) contestado pelo MPF.",
    acaoAgente: "Listar o que o ambulante precisa: CNPJ, NF-e (Inscrição Estadual) e licença municipal." },
  { id: "DIVIDAS", tema: "Perdão de dívidas (LC 238/2026)",
    regras: [
      F("Remissão da contribuição do MEI ao INSS \"até 13 de outubro de 2026\". Controverso: a lei não diz se a data é a do vencimento (PGFN lê vencimento) e o art. 6º fala em pedido, enquanto a PGFN diz que é automática. Não há devolução do que foi pago.", ["LC238_2026"], "CONTROVERSO"),
      E("ICMS atrasado do DAS não é perdoado.", ["LC238_2026"], "CONFERIDO"),
      M("ISS atrasado do DAS não é perdoado.", ["LC238_2026"], "CONFERIDO"),
    ],
    especificidadeRio: "A parte estadual e municipal do DAS continua devida.",
    acaoAgente: "Nunca dizer que toda a dívida foi perdoada; separar INSS de ICMS/ISS e indicar contador antes de pagar INSS antigo." },
];

/** Regras de uma esfera para um tema (ex.: regrasDaEsfera("NOTA_FISCAL", "MUNICIPAL_RIO")). */
export function regrasDaEsfera(temaId: string, esfera: Esfera): RegraEsfera[] {
  return TEMAS_ESFERAS.find((t) => t.id === temaId)?.regras.filter((r) => r.esfera === esfera) ?? [];
}
