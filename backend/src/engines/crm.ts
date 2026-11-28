// src/engines/crm.ts — FLOW-04 §4. Carteira, status e cobrança WhatsApp. Puro: `now` injetado.
import type { ISODate, MeiProfile, NotaRegistrada, Cents } from "../contracts/index.js";
import { diffDias } from "./dates.js";
import { formatBrl } from "./treasury.js";

export interface ClienteCrm {
  key: string; nome: string; doc: string | null; tipo: "PF" | "PJ" | "DESCONHECIDO";
  qtdNotas: number; ltv: Cents; ultimaNota: ISODate; badge: "Recorrente" | "Novo";
  emAberto: Cents; maiorAtrasoDias: number; status: "EM_DIA" | "A_VENCER" | "ATRASADO";
}

export const normalizeName = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const clientKey = (n: Pick<NotaRegistrada, "tomadorDoc" | "tomadorNome">) =>
  n.tomadorDoc ?? "nome:" + normalizeName(n.tomadorNome);

export function aggregateClients(notas: NotaRegistrada[], now: ISODate): ClienteCrm[] {
  const groups = new Map<string, NotaRegistrada[]>();
  for (const n of notas) {
    const k = clientKey(n);
    groups.set(k, [...(groups.get(k) ?? []), n]);
  }
  const out: ClienteCrm[] = [];
  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => a.dataEmissao.localeCompare(b.dataEmissao));
    const latest = sorted[sorted.length - 1];
    const abertas = list.filter((n) => !n.pago);
    const atrasos = abertas.map((n) => Math.max(0, diffDias(now, n.vencimento)));
    const maiorAtrasoDias = atrasos.length ? Math.max(...atrasos) : 0;
    const status: ClienteCrm["status"] = abertas.length === 0 ? "EM_DIA"
      : atrasos.some((a) => a > 0) ? "ATRASADO" : "A_VENCER";
    out.push({
      key, nome: latest.tomadorNome, doc: latest.tomadorDoc, tipo: latest.tomadorTipo,
      qtdNotas: list.length, ltv: list.reduce((s, n) => s + n.valor, 0), ultimaNota: latest.dataEmissao,
      badge: list.length >= 2 ? "Recorrente" : "Novo",
      emAberto: abertas.reduce((s, n) => s + n.valor, 0), maiorAtrasoDias, status,
    });
  }
  const rank = { ATRASADO: 0, A_VENCER: 1, EM_DIA: 1 } as const;
  return out.sort((a, b) => {
    const ra = rank[a.status], rb = rank[b.status];
    if (ra !== rb) return ra - rb;
    if (a.status === "ATRASADO" && b.status === "ATRASADO" && a.maiorAtrasoDias !== b.maiorAtrasoDias) return b.maiorAtrasoDias - a.maiorAtrasoDias;
    if (a.status !== "ATRASADO" && b.status !== "ATRASADO" && a.ltv !== b.ltv) return b.ltv - a.ltv;
    return a.nome.localeCompare(b.nome);
  });
}

const fmtDate = (d: ISODate) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const fmtCnpj = (c: string) => c.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})([0-9]{2})$/, "$1.$2.$3/$4-$5");

export type Tom = "LEMBRETE" | "COBRANCA_FORMAL" | "NOTIFICACAO_EXTRAJUDICIAL";

export function buildWhatsappCobranca(p: { cliente: ClienteCrm; nota: NotaRegistrada; profile: MeiProfile; now: ISODate }):
  { tom: Tom; texto: string; waLink: string; dias: number } {
  const { cliente, nota, profile } = p;
  const dias = Math.max(0, diffDias(p.now, nota.vencimento));
  const tom: Tom = dias <= 7 ? "LEMBRETE" : dias <= 30 ? "COBRANCA_FORMAL" : "NOTIFICACAO_EXTRAJUDICIAL";
  const valor = formatBrl(nota.valor);
  const venc = fmtDate(nota.vencimento);
  const cnpjFmt = fmtCnpj(profile.cnpj);
  let texto: string;
  if (tom === "LEMBRETE") {
    const saudacao = cliente.tipo === "PF" ? cliente.nome.split(" ")[0] : cliente.nome;
    texto = `Olá, ${saudacao}! Tudo bem? Aqui é o ${profile.nome}. Passando para lembrar do pagamento de ${valor} referente a "${nota.descricao}", com vencimento em ${venc}. Se já pagou, por favor desconsidere. Chave PIX: ${profile.chavePix}. Obrigado!`;
  } else if (tom === "COBRANCA_FORMAL") {
    texto = `Prezado(a) ${cliente.nome}, consta em aberto o pagamento de ${valor} referente a "${nota.descricao}", vencido em ${venc} (${dias} dias de atraso). Solicito a regularização em até 5 dias úteis pela chave PIX ${profile.chavePix}. Fico à disposição para combinarmos a melhor forma. Atenciosamente, ${profile.nome} — ${profile.nomeEmpresarial} (CNPJ ${cnpjFmt}).`;
  } else {
    texto = `NOTIFICAÇÃO EXTRAJUDICIAL — ${cliente.nome}: consta em aberto o valor de ${valor} referente a "${nota.descricao}", vencido em ${venc} (${dias} dias). Não havendo pagamento ou contato em até 10 dias, o débito poderá ser encaminhado a protesto e às medidas de cobrança cabíveis. PIX: ${profile.chavePix}. ${profile.nome} — ${profile.nomeEmpresarial} (CNPJ ${cnpjFmt}).`;
  }
  return { tom, texto, waLink: "https://wa.me/?text=" + encodeURIComponent(texto), dias };
}

/** Nota mais antiga em aberto do cliente (a que a cobrança usa). */
export function oldestOpenNota(notas: NotaRegistrada[], key: string): NotaRegistrada | undefined {
  return notas
    .filter((n) => clientKey(n) === key && !n.pago)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
}
