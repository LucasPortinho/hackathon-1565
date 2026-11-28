// src/demo/seed.ts — persona e seed de notas (FLOW/00 §7.2 e §7.4). Soma 2026 = R$ 64.000,00 = 7901 bps.
import type { LedgerSnapshot, MeiProfile, NotaRegistrada } from "../contracts/index.js";

export const SEED_PROFILE: MeiProfile = {
  nome: "Rafael Souza",
  nomeEmpresarial: "RAFAEL SOUZA INSTALACOES ELETRICAS",
  cnpj: "48173629000160",
  cnaePrincipal: "4321-5/00",
  tipoAtividade: "SERVICOS",
  dataAbertura: "2022-03-01",
  optanteSimeiDesde: "2022-03-01",
  bairro: "Botafogo",
  municipio: "Rio de Janeiro",
  uf: "RJ",
  chavePix: "rafael.eletrica@pix.com.br",
};

type SeedRow = [id: string, data: string, tomador: string, doc: string | null, tipo: NotaRegistrada["tomadorTipo"], valorReais: number, venc: string, pago: boolean];

const ROWS: SeedRow[] = [
  ["s01", "2026-01-15", "Condomínio Edifício Mar Azul", "60384715000117", "PJ", 6200, "2026-01-22", true],
  ["s02", "2026-02-10", "Bar e Restaurante Sabor de Botafogo Ltda", "37291584000101", "PJ", 3800, "2026-02-17", true],
  ["s03", "2026-03-05", "Clínica Bem Estar Humaitá Ltda", "29506173000168", "PJ", 7500, "2026-03-12", true],
  ["s04", "2026-04-18", "Condomínio Edifício Mar Azul", "60384715000117", "PJ", 5400, "2026-04-25", true],
  ["s05", "2026-05-22", "Mariana Costa", "31847592619", "PF", 1900, "2026-05-29", true],
  ["s06", "2026-06-09", "Padaria Pão Carioca Ltda", "71834026000183", "PJ", 4700, "2026-06-16", true],
  ["s07", "2026-07-14", "Bar e Restaurante Sabor de Botafogo Ltda", "37291584000101", "PJ", 6300, "2026-07-21", true],
  ["s08", "2026-08-03", "Clínica Bem Estar Humaitá Ltda", "29506173000168", "PJ", 8200, "2026-08-10", true],
  ["s09", "2026-09-12", "Condomínio Edifício Mar Azul", "60384715000117", "PJ", 6900, "2026-09-19", true],
  ["s10", "2026-10-07", "Padaria Pão Carioca Ltda", "71834026000183", "PJ", 5600, "2026-10-14", true],
  ["s11", "2026-10-28", "Academia Movimento Flamengo Ltda", "53729061000150", "PJ", 4300, "2026-11-07", false],
  ["s12", "2026-11-11", "Mariana Costa", "31847592619", "PF", 3200, "2026-11-26", false],
];

export function buildSeedLedger(): LedgerSnapshot {
  return {
    ano: 2026,
    despesas: [],
    notas: ROWS.map(([id, data, tomador, doc, tipo, valor, venc, pago]) => ({
      id, runId: null, dataEmissao: data, tomadorNome: tomador, tomadorDoc: doc, tomadorTipo: tipo,
      descricao: "Serviço elétrico", valor: Math.round(valor * 100), cnae: "4321-5/00", vencimento: venc, pago,
    })),
  };
}
