// Tabela MEI (FLOW-01 §7.6). kind PERMITIDO tem ocupação/itens; VEDADO tem o rótulo da vedação.
export interface CnaeRuleDefault {
  cnae: string;
  kind: "PERMITIDO" | "VEDADO";
  ocupacao: string;
  itemLc116: string | null;
  descricaoServico: string | null;
}

export const CNAE_DEFAULTS: CnaeRuleDefault[] = [
  { cnae: "4321-5/00", kind: "PERMITIDO", ocupacao: "Eletricista em residências e estabelecimentos comerciais", itemLc116: "7.02", descricaoServico: "Instalação e manutenção elétrica" },
  { cnae: "4322-3/01", kind: "PERMITIDO", ocupacao: "Encanador", itemLc116: "7.02", descricaoServico: "Instalações hidráulicas, sanitárias e de gás" },
  { cnae: "4330-4/04", kind: "PERMITIDO", ocupacao: "Pintor de parede", itemLc116: "7.02", descricaoServico: "Serviços de pintura de edificações" },
  { cnae: "4399-1/03", kind: "PERMITIDO", ocupacao: "Pedreiro", itemLc116: "7.02", descricaoServico: "Obras de alvenaria" },
  { cnae: "7420-0/01", kind: "PERMITIDO", ocupacao: "Fotógrafo", itemLc116: "13.03", descricaoServico: "Produção de fotografias" },
  { cnae: "9602-5/01", kind: "PERMITIDO", ocupacao: "Cabeleireiro(a)", itemLc116: "6.01", descricaoServico: "Cabeleireiros, manicure e pedicure" },
  { cnae: "9602-5/02", kind: "PERMITIDO", ocupacao: "Esteticista / Manicure", itemLc116: "6.01", descricaoServico: "Atividades de estética e cuidados com a beleza" },
  { cnae: "9511-8/00", kind: "PERMITIDO", ocupacao: "Técnico de manutenção de computadores", itemLc116: "14.01", descricaoServico: "Reparação e manutenção de computadores" },
  { cnae: "8593-7/00", kind: "PERMITIDO", ocupacao: "Instrutor de idiomas", itemLc116: "8.02", descricaoServico: "Ensino de idiomas" },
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
