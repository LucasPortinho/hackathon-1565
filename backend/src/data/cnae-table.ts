// src/data/cnae-table.ts — doc 00/FLOW-01 §7.6 (subconjunto curado para a demo).
import type { CnaeEntry } from "../contracts/index.js";

export const CNAES_PERMITIDOS: CnaeEntry[] = [
  { cnae: "4321-5/00", ocupacao: "Eletricista em residências e estabelecimentos comerciais", itemLc116: "7.02", descricaoServico: "Instalação e manutenção elétrica" },
  { cnae: "4322-3/01", ocupacao: "Encanador", itemLc116: "7.02", descricaoServico: "Instalações hidráulicas, sanitárias e de gás" },
  { cnae: "4330-4/04", ocupacao: "Pintor de parede", itemLc116: "7.02", descricaoServico: "Serviços de pintura de edificações" },
  { cnae: "4399-1/03", ocupacao: "Pedreiro", itemLc116: "7.02", descricaoServico: "Obras de alvenaria" },
  { cnae: "7420-0/01", ocupacao: "Fotógrafo", itemLc116: "13.03", descricaoServico: "Produção de fotografias" },
  { cnae: "9602-5/01", ocupacao: "Cabeleireiro(a)", itemLc116: "6.01", descricaoServico: "Cabeleireiros, manicure e pedicure" },
  { cnae: "9602-5/02", ocupacao: "Esteticista / Manicure", itemLc116: "6.01", descricaoServico: "Atividades de estética e cuidados com a beleza" },
  { cnae: "9511-8/00", ocupacao: "Técnico de manutenção de computadores", itemLc116: "14.01", descricaoServico: "Reparação e manutenção de computadores" },
  { cnae: "8593-7/00", ocupacao: "Instrutor de idiomas", itemLc116: "8.02", descricaoServico: "Ensino de idiomas" },
];

export const CNAES_VEDADOS: string[] = [
  "7112-0/00", // engenharia
  "7111-1/00", // arquitetura
  "6911-7/01", // advocacia
  "8630-5/03", // medicina (consultas)
  "8630-5/04", // odontologia
  "8650-0/03", // psicologia
  "8650-0/04", // fisioterapia
  "8650-0/02", // nutrição
  "6920-6/01", // contabilidade
  "7020-4/00", // consultoria em gestão
  "7500-1/00", // veterinária
];

// Já normalizadas (minúsculas, sem acento).
export const PALAVRAS_VEDADAS: string[] = [
  "engenharia", "engenheiro", "laudo tecnico", "responsabilidade tecnica", "arquitetura",
  "arquiteto", "advocacia", "advogado", "consultoria", "psicologia", "psicologo", "odontologia",
  "dentista", "fisioterapia", "nutricionista", "veterinario", "contabilidade",
];
