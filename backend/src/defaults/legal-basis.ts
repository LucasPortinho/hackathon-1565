// Fundamentos legais (FLOW-02 §5.2). Única fonte de citações do sistema. Editável via API.
export interface LegalBasisDefault { id: string; citacao: string; texto: string }

export const LEGAL_BASIS_DEFAULTS: LegalBasisDefault[] = [
  { id: "LB_SIMEI_ISS_FIXO", citacao: "LC 123/2006, art. 18-A, §3º, V, \"c\"", texto: "O MEI optante pelo SIMEI recolhe o ISS em valor fixo mensal, incluído no DAS, independentemente da receita bruta auferida no mês." },
  { id: "LB_SIMPLES_ISS_UNIFICADO", citacao: "LC 123/2006, art. 13, VIII", texto: "O ISS integra o recolhimento mensal unificado do Simples Nacional, de modo que a exigência apartada sobre as mesmas receitas configura cobrança em duplicidade." },
  { id: "LB_TRATAMENTO_DIFERENCIADO", citacao: "CF/88, art. 146, III, \"d\"", texto: "A Constituição assegura tratamento diferenciado e favorecido às microempresas e empresas de pequeno porte, inclusive com regime único de arrecadação." },
  { id: "LB_SUSPENSAO", citacao: "CTN, art. 151, III", texto: "As reclamações e os recursos administrativos suspendem a exigibilidade do crédito tributário." },
  { id: "LB_RESTITUICAO", citacao: "CTN, art. 165, I", texto: "O sujeito passivo tem direito à restituição do tributo pago indevidamente." },
  { id: "LB_AMPLA_DEFESA", citacao: "CF/88, art. 5º, LV", texto: "São assegurados aos litigantes, em processo administrativo, o contraditório e a ampla defesa." },
  { id: "LB_DESENQ_EFEITOS", citacao: "LC 123/2006, art. 18-A, §7º, III", texto: "O excesso de receita de até 20% do limite produz efeitos de desenquadramento apenas a partir de 1º de janeiro do ano-calendário subsequente." },
  { id: "LB_MORA_FEDERAL", citacao: "Lei 9.430/1996, art. 61", texto: "Débitos em atraso sofrem multa de mora de 0,33% ao dia, limitada a 20%, e juros equivalentes à taxa Selic." },
];

/** Ordem dos fundamentos na petição de ISS (FLOW-02 §5.3). */
export const PETICAO_ISS_FUNDAMENTOS_DEFAULT: string[] = [
  "LB_SIMEI_ISS_FIXO", "LB_SIMPLES_ISS_UNIFICADO", "LB_TRATAMENTO_DIFERENCIADO", "LB_SUSPENSAO", "LB_RESTITUICAO", "LB_AMPLA_DEFESA",
];
