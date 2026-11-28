// src/data/legislacao.ts — Regras do MEI por ano: regime atual (LC 123/2006) x reforma (LC 214/2025, LC 227/2026, LC 238/2026).
// Conferido no texto compilado do Planalto em 28/11/2026. Comparativo completo: docs/legislacao-comparativo.md.
// Módulo puro: sem I/O, sem Date. Dinheiro em centavos (Cents).
import type { Cents } from "../contracts/index.js";

export interface NormaRef { id: string; nome: string; dispositivo: string; url: string }

export const NORMAS = {
  LC123: { id: "LC123", nome: "LC 123/2006 (Estatuto da ME/EPP e do MEI)", dispositivo: "art. 18-A", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm" },
  LC214_ANEXO_VII: { id: "LC214_ANEXO_VII", nome: "LC 214/2025 (IBS e CBS)", dispositivo: "Anexo VII — valores fixos do MEI", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" },
  LC214_ART41: { id: "LC214_ART41", nome: "LC 214/2025", dispositivo: "art. 41, §§ 1º a 3º — regime regular x Simples/MEI", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" },
  LC214_ART47: { id: "LC214_ART47", nome: "LC 214/2025", dispositivo: "art. 47, § 9º — crédito de quem compra do Simples/MEI", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" },
  LC214_ART26: { id: "LC214_ART26", nome: "LC 214/2025 (redação da LC 227/2026)", dispositivo: "art. 26, IV e § 10 — nanoempreendedor", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" },
  LC214_ART169: { id: "LC214_ART169", nome: "LC 214/2025", dispositivo: "art. 169 — crédito presumido no frete de transportador autônomo/MEI", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" },
  LC238: { id: "LC238", nome: "LC 238/2026 (novo teto do MEI)", dispositivo: "arts. 1º, 2º, 5º e 10", url: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp238.htm" },
} satisfies Record<string, NormaRef>;

/** Parcelas fixas mensais do DAS-MEI além do INSS (5% do salário mínimo), em centavos de real. */
export interface ParcelasFixasDas {
  icms: Cents;      // só para quem é contribuinte do ICMS (comércio/indústria)
  iss: Cents;       // só para quem é contribuinte do ISS (serviços)
  cbs: number;      // em centavos; pode ter fração (R$ 0,994 = 99,4)
  ibs: number;      // em centavos; pode ter fração (R$ 0,006 = 0,6)
  fonte: NormaRef;
}

export interface RegrasMeiAno {
  ano: number;
  regime: "ATUAL" | "TRANSICAO" | "NOVO";
  tetoAnual: Cents;
  tetoMensalInicioAtividade: Cents;   // limite proporcional por mês no ano de abertura
  maxEmpregados: number;
  limiteNanoempreendedor: Cents;      // 50% do teto do MEI (LC 214, art. 26, IV)
  parcelas: ParcelasFixasDas;
  fontes: NormaRef[];
}

// Anexo VII da LC 214/2025: 2027–2028, depois redução gradual de ICMS/ISS e aumento do IBS até 2033.
const ANEXO_VII: Record<number, Omit<ParcelasFixasDas, "fonte">> = {
  2027: { icms: 100, iss: 500, cbs: 99.4, ibs: 0.6 },
  2028: { icms: 100, iss: 500, cbs: 99.4, ibs: 0.6 },
  2029: { icms: 90, iss: 450, cbs: 100, ibs: 20 },
  2030: { icms: 80, iss: 400, cbs: 100, ibs: 40 },
  2031: { icms: 70, iss: 350, cbs: 100, ibs: 60 },
  2032: { icms: 60, iss: 300, cbs: 100, ibs: 80 },
  2033: { icms: 0, iss: 0, cbs: 100, ibs: 200 },
};

/** Regras do MEI vigentes no ano-calendário informado. */
export function regrasMeiPorAno(ano: number): RegrasMeiAno {
  // Teto: R$ 81.000 até 2026; R$ 110.000 em 2027 (LC 238, art. 2º); R$ 140.000 a partir de 2028 (LC 238, art. 1º e art. 10, I).
  const [tetoAnual, tetoMensalInicioAtividade] =
    ano <= 2026 ? [8_100_000, 675_000] : ano === 2027 ? [11_000_000, 916_667] : [14_000_000, 1_166_667];
  // Empregados: 1 até 2026; 2 a partir de 2027 (LC 238, art. 10, II).
  const maxEmpregados = ano <= 2026 ? 1 : 2;
  const regime = ano <= 2026 ? "ATUAL" : ano >= 2033 ? "NOVO" : "TRANSICAO";
  const base = ANEXO_VII[Math.min(Math.max(ano, 2027), 2033)];
  const parcelas: ParcelasFixasDas = ano <= 2026
    ? { icms: 100, iss: 500, cbs: 0, ibs: 0, fonte: NORMAS.LC123 }
    : { ...base, fonte: NORMAS.LC214_ANEXO_VII };
  const fontes = ano <= 2026 ? [NORMAS.LC123] : [NORMAS.LC123, NORMAS.LC214_ANEXO_VII, NORMAS.LC238];
  return { ano, regime, tetoAnual, tetoMensalInicioAtividade, maxEmpregados, limiteNanoempreendedor: Math.round(tetoAnual / 2), parcelas, fontes };
}

/** Parcela fixa (sem INSS) do DAS para o tipo de atividade, em centavos arredondados. */
export function parcelaFixaDas(ano: number, tipo: "SERVICOS" | "COMERCIO_INDUSTRIA" | "AMBOS"): Cents {
  const p = regrasMeiPorAno(ano).parcelas;
  const icms = tipo === "SERVICOS" ? 0 : p.icms;
  const iss = tipo === "COMERCIO_INDUSTRIA" ? 0 : p.iss;
  return Math.round(icms + iss + p.cbs + p.ibs);
}

/** Receita considerada para enquadrar motorista/entregador de app como nanoempreendedor: 25% do bruto (LC 214, art. 26, § 10). */
export function receitaConsideradaNano(brutoAnual: Cents, motoristaOuEntregadorApp: boolean): Cents {
  return motoristaOuEntregadorApp ? Math.round(brutoAnual * 0.25) : brutoAnual;
}

// ───────── Comparativo antigo x novo (para o RAG / respostas do agente) ─────────
export interface ItemComparativo {
  tema: string;
  antes: string;          // regime atual (até 2026)
  depois: string;         // com a reforma / novas leis
  aPartirDe: string;      // ano ou data em que muda
  impactoMei: string;     // o que o MEI precisa fazer ou saber
  fontes: NormaRef[];
}

export const COMPARATIVO_MEI: ItemComparativo[] = [
  { tema: "Teto de faturamento", antes: "R$ 81.000/ano (R$ 6.750/mês no ano de abertura).",
    depois: "R$ 110.000 em 2027 (R$ 9.166,67/mês na abertura) e R$ 140.000 a partir de 2028 (R$ 11.666,67/mês).",
    aPartirDe: "2027", impactoMei: "Quem estava perto de estourar o teto ganha folga; o alerta de 80%/95% deve usar o teto do ano.",
    fontes: [NORMAS.LC123, NORMAS.LC238] },
  { tema: "Número de empregados", antes: "Até 1 empregado (salário mínimo ou piso da categoria).",
    depois: "Até 2 empregados (salário mínimo ou piso da categoria).", aPartirDe: "2027",
    impactoMei: "Pode contratar um segundo funcionário sem perder o enquadramento.", fontes: [NORMAS.LC238] },
  { tema: "Tributos dentro do DAS", antes: "INSS (5% do salário mínimo) + ICMS R$ 1 e/ou ISS R$ 5.",
    depois: "INSS + ICMS/ISS + CBS R$ 0,994 + IBS R$ 0,006 (2027–2028). ICMS/ISS caem 10% ao ano de 2029 a 2032; em 2033 sobram só CBS R$ 1 + IBS R$ 2.",
    aPartirDe: "2027", impactoMei: "O DAS sobe cerca de R$ 1 em 2027 e cai a partir de 2029. Continua um valor fixo, sem percentual sobre a venda.",
    fontes: [NORMAS.LC123, NORMAS.LC214_ANEXO_VII] },
  { tema: "PIS, Cofins, ICMS e ISS", antes: "Já embutidos no regime do MEI (PIS/Cofins isentos; ICMS/ISS fixos).",
    depois: "CBS substitui PIS/Cofins em 2027; IBS substitui ICMS/ISS de 2029 a 2033.", aPartirDe: "2027–2033",
    impactoMei: "Para o MEI a troca acontece dentro do DAS; não há guia nova.", fontes: [NORMAS.LC214_ANEXO_VII] },
  { tema: "Opção pelo regime regular de IBS/CBS", antes: "Não existia.",
    depois: "Optantes do Simples Nacional (ME/EPP) podem apurar IBS/CBS por fora do DAS para gerar crédito integral ao cliente. Pelo texto, o MEI fica nas regras do próprio regime e paga valores fixos.",
    aPartirDe: "2027", impactoMei: "Quem vende muito para empresas e precisa gerar crédito pode ter de sair do MEI e virar ME. ⚠️ Há fontes que leem a LC 227 de outro jeito; confirmar com contador.",
    fontes: [NORMAS.LC214_ART41, NORMAS.LC123] },
  { tema: "Crédito para o cliente empresa (B2B)", antes: "Sem sistema de crédito amplo (PIS/Cofins cumulativo/não cumulativo).",
    depois: "Quem compra do Simples/MEI só credita o IBS/CBS efetivamente pago nesse regime — no MEI, centavos por mês. Exceção: crédito presumido para frete de transportador autônomo/MEI.",
    aPartirDe: "2027", impactoMei: "MEI que vende para empresas pode ficar menos competitivo. Transportador de carga MEI tem vantagem: o cliente ganha crédito presumido.",
    fontes: [NORMAS.LC214_ART47, NORMAS.LC214_ART169] },
  { tema: "Nanoempreendedor", antes: "Não existia.",
    depois: "Pessoa física com receita abaixo de 50% do teto do MEI, sem aderir ao MEI, não é contribuinte de IBS/CBS. Motorista e entregador de app contam só 25% do bruto.",
    aPartirDe: "2026 (efeitos práticos a partir de 2027)", impactoMei: "Alternativa ao MEI para quem fatura pouco; mas sem CNPJ e sem INSS do MEI. Limite sobe com o teto: R$ 55 mil em 2027 e R$ 70 mil em 2028.",
    fontes: [NORMAS.LC214_ART26] },
  { tema: "Nota fiscal", antes: "NFS-e nacional obrigatória para serviços desde 09/2023 (venda para PF facultativa).",
    depois: "Campos de IBS/CBS no documento fiscal a partir de 2027, sem destaque de valor pelo MEI.",
    aPartirDe: "2027", impactoMei: "Emissor precisa estar atualizado; o MEI não calcula IBS/CBS na nota.", fontes: [NORMAS.LC214_ANEXO_VII] },
  { tema: "Dívidas de INSS do MEI", antes: "Cobradas com multa e juros (Selic).",
    depois: "A LC 238/2026 prevê remissão da contribuição do MEI ao INSS \"até 13 de outubro de 2026\". ⚠️ Ponto controverso: a lei não diz se a data é a do vencimento (a PGFN lê como vencimento); o art. 6º condiciona a baixa a um pedido, enquanto a PGFN fala em baixa automática. ICMS e ISS não entram, e o que já foi pago não é devolvido.",
    aPartirDe: "2026-10-21 (entrada em vigor da lei)", impactoMei: "Antes de pagar INSS atrasado de competências antigas, confirmar com contador. ICMS e ISS atrasados continuam devidos.",
    fontes: [NORMAS.LC238] },
];
