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

  // Serviços (ISS) com mais MEIs no RJ, segundo estatisticas/simei_rj_por_cnae.csv (posição de 21/11/2026).
  // Só entram atividades de serviço: comércio e alimentação (ICMS) usam NF-e, não o espelho NFS-e.
  { cnae: "7319-0/02", ocupacao: "Promotor(a) de vendas", itemLc116: "17.06", descricaoServico: "Promoção de vendas" },                                         // 74.254 MEIs no RJ
  { cnae: "4930-2/01", ocupacao: "Transportador municipal de cargas", itemLc116: "16.02", descricaoServico: "Transporte rodoviário de carga municipal" },        // 55.726
  { cnae: "4923-0/02", ocupacao: "Motorista (transporte de passageiros com motorista)", itemLc116: "16.02", descricaoServico: "Transporte municipal de passageiros com motorista" }, // 50.698
  { cnae: "8219-9/99", ocupacao: "Auxiliar administrativo / preparação de documentos", itemLc116: "17.02", descricaoServico: "Preparação de documentos e apoio administrativo" }, // 46.167
  { cnae: "5320-2/02", ocupacao: "Motoboy / entregador", itemLc116: "26.01", descricaoServico: "Serviços de entrega rápida" },                                   // 44.060
  { cnae: "8599-6/99", ocupacao: "Professor(a) particular / instrutor(a)", itemLc116: "8.02", descricaoServico: "Aulas e atividades de ensino" },              // 41.354
  { cnae: "5320-2/01", ocupacao: "Serviço de malote / entregas", itemLc116: "26.01", descricaoServico: "Serviços de malote não realizados pelo correio" },    // 38.753
  { cnae: "8230-0/01", ocupacao: "Organizador(a) de festas e eventos", itemLc116: "17.10", descricaoServico: "Organização de festas e eventos" },              // 31.229
  { cnae: "4520-0/01", ocupacao: "Mecânico(a) de veículos", itemLc116: "14.01", descricaoServico: "Manutenção e reparação mecânica de veículos" },             // 18.057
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
