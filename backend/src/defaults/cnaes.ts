import { OCUPACOES_MEI } from "./ocupacoes-mei.js";

// Tabela MEI (FLOW-01 §7.6). kind PERMITIDO tem ocupação/itens; VEDADO tem o rótulo da vedação.
export interface CnaeRuleDefault {
  cnae: string;
  kind: "PERMITIDO" | "VEDADO";
  ocupacao: string;
  itemLc116: string | null;
  descricaoServico: string | null;
}

/** Linhas curadas à mão (com item LC 116); têm precedência sobre a lista oficial para o mesmo CNAE. */
const CURADOS: CnaeRuleDefault[] = [
  { cnae: "4321-5/00", kind: "PERMITIDO", ocupacao: "Eletricista em residências e estabelecimentos comerciais", itemLc116: "7.02", descricaoServico: "Instalação e manutenção elétrica" },
  { cnae: "4322-3/01", kind: "PERMITIDO", ocupacao: "Encanador", itemLc116: "7.02", descricaoServico: "Instalações hidráulicas, sanitárias e de gás" },
  { cnae: "4330-4/04", kind: "PERMITIDO", ocupacao: "Pintor de parede", itemLc116: "7.02", descricaoServico: "Serviços de pintura de edificações" },
  { cnae: "4399-1/03", kind: "PERMITIDO", ocupacao: "Pedreiro", itemLc116: "7.02", descricaoServico: "Obras de alvenaria" },
  { cnae: "7420-0/01", kind: "PERMITIDO", ocupacao: "Fotógrafo", itemLc116: "13.03", descricaoServico: "Produção de fotografias" },
  { cnae: "9602-5/01", kind: "PERMITIDO", ocupacao: "Cabeleireiro(a)", itemLc116: "6.01", descricaoServico: "Cabeleireiros, manicure e pedicure" },
  { cnae: "9602-5/02", kind: "PERMITIDO", ocupacao: "Esteticista / Manicure", itemLc116: "6.01", descricaoServico: "Atividades de estética e cuidados com a beleza" },
  { cnae: "9511-8/00", kind: "PERMITIDO", ocupacao: "Técnico de manutenção de computadores", itemLc116: "14.01", descricaoServico: "Reparação e manutenção de computadores" },
  { cnae: "8593-7/00", kind: "PERMITIDO", ocupacao: "Instrutor de idiomas", itemLc116: "8.02", descricaoServico: "Ensino de idiomas" },
  // Serviços (ISS) com mais MEIs no RJ, segundo estatisticas/simei_rj_por_cnae.csv (posição de 21/11/2026).
  { cnae: "7319-0/02", kind: "PERMITIDO", ocupacao: "Promotor(a) de vendas", itemLc116: "17.06", descricaoServico: "Promoção de vendas" },
  { cnae: "4930-2/01", kind: "PERMITIDO", ocupacao: "Transportador municipal de cargas", itemLc116: "16.02", descricaoServico: "Transporte rodoviário de carga municipal" },
  { cnae: "4923-0/02", kind: "PERMITIDO", ocupacao: "Motorista (transporte de passageiros com motorista)", itemLc116: "16.02", descricaoServico: "Transporte municipal de passageiros com motorista" },
  { cnae: "8219-9/99", kind: "PERMITIDO", ocupacao: "Auxiliar administrativo / preparação de documentos", itemLc116: "17.02", descricaoServico: "Preparação de documentos e apoio administrativo" },
  { cnae: "5320-2/02", kind: "PERMITIDO", ocupacao: "Motoboy / entregador", itemLc116: "26.01", descricaoServico: "Serviços de entrega rápida" },
  { cnae: "8599-6/99", kind: "PERMITIDO", ocupacao: "Professor(a) particular / instrutor(a)", itemLc116: "8.02", descricaoServico: "Aulas e atividades de ensino" },
  { cnae: "5320-2/01", kind: "PERMITIDO", ocupacao: "Serviço de malote / entregas", itemLc116: "26.01", descricaoServico: "Serviços de malote não realizados pelo correio" },
  { cnae: "8230-0/01", kind: "PERMITIDO", ocupacao: "Organizador(a) de festas e eventos", itemLc116: "17.10", descricaoServico: "Organização de festas e eventos" },
  { cnae: "4520-0/01", kind: "PERMITIDO", ocupacao: "Mecânico(a) de veículos", itemLc116: "14.01", descricaoServico: "Manutenção e reparação mecânica de veículos" },
  { cnae: "7112-0/00", kind: "VEDADO", ocupacao: "Engenharia", itemLc116: null, descricaoServico: null },
  { cnae: "7111-1/00", kind: "VEDADO", ocupacao: "Arquitetura", itemLc116: null, descricaoServico: null },
  { cnae: "6911-7/01", kind: "VEDADO", ocupacao: "Advocacia", itemLc116: null, descricaoServico: null },
  { cnae: "8630-5/03", kind: "VEDADO", ocupacao: "Medicina (consultas)", itemLc116: null, descricaoServico: null },
  { cnae: "8630-5/04", kind: "VEDADO", ocupacao: "Odontologia", itemLc116: null, descricaoServico: null },
  { cnae: "8650-0/03", kind: "VEDADO", ocupacao: "Psicologia", itemLc116: null, descricaoServico: null },
  { cnae: "8650-0/04", kind: "VEDADO", ocupacao: "Fisioterapia", itemLc116: null, descricaoServico: null },
  { cnae: "8650-0/02", kind: "VEDADO", ocupacao: "Nutrição", itemLc116: null, descricaoServico: null },
  { cnae: "6920-6/01", kind: "VEDADO", ocupacao: "Contabilidade", itemLc116: null, descricaoServico: null },
  { cnae: "7020-4/00", kind: "VEDADO", ocupacao: "Consultoria em gestão", itemLc116: null, descricaoServico: null },
  { cnae: "7500-1/00", kind: "VEDADO", ocupacao: "Veterinária", itemLc116: null, descricaoServico: null },
];

/**
 * Lista oficial (Anexo XI da Res. CGSN 140/2018) agrupada por CNAE, que é a chave da tabela.
 * Para CNAEs fora dos curados, as ocupações viram uma só linha ("A / B") e itemLc116 fica nulo
 * (sem mapeamento confiável para a LC 116); descricaoServico repete a ocupação para não ficar vazia.
 */
function oficiaisPermitidos(excluir: Set<string>): CnaeRuleDefault[] {
  const porCnae = new Map<string, string[]>();
  for (const [cnae, ocupacao] of OCUPACOES_MEI) {
    if (excluir.has(cnae)) continue;
    const nomes = porCnae.get(cnae) ?? [];
    nomes.push(ocupacao);
    porCnae.set(cnae, nomes);
  }
  return [...porCnae].map(([cnae, nomes]) => {
    const ocupacao = nomes.join(" / ");
    return { cnae, kind: "PERMITIDO" as const, ocupacao, itemLc116: null, descricaoServico: ocupacao };
  });
}

export const CNAE_DEFAULTS: CnaeRuleDefault[] = [
  ...CURADOS,
  ...oficiaisPermitidos(new Set(CURADOS.map((c) => c.cnae))),
];
