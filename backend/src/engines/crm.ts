// src/engines/crm.ts — FLOW-04 §4. Carteira, status e cobrança WhatsApp. Puro: `now` injetado.
import type { ISODate, MeiProfile, NotaRegistrada, Cents } from "../contracts/index.js";
import { diffDias } from "./dates.js";
import { formatBrl } from "./treasury.js";
import { classifyDoc } from "../harness/validators.js";

export interface ClienteCrm {
  key: string; nome: string; doc: string | null; tipo: "PF" | "PJ" | "DESCONHECIDO";
  qtdNotas: number; ltv: Cents; ultimaNota: ISODate; badge: "Recorrente" | "Novo";
  emAberto: Cents; maiorAtrasoDias: number; status: "EM_DIA" | "A_VENCER" | "ATRASADO";
}

export const normalizeName = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const clientKey = (n: Pick<NotaRegistrada, "tomadorDoc" | "tomadorNome">) =>
  n.tomadorDoc ?? "nome:" + normalizeName(n.tomadorNome);

/** Chave de agrupamento de uma nota. Padrão: documento, senão nome normalizado. */
export type KeyOf = (n: NotaRegistrada) => string;

export function aggregateClients(notas: NotaRegistrada[], now: ISODate, keyOf: KeyOf = clientKey): ClienteCrm[] {
  const groups = new Map<string, NotaRegistrada[]>();
  for (const n of notas) {
    const k = keyOf(n);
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
  return out.sort(compareClients);
}

function compareClients(a: Pick<ClienteCrm, "status" | "maiorAtrasoDias" | "ltv" | "nome">, b: Pick<ClienteCrm, "status" | "maiorAtrasoDias" | "ltv" | "nome">): number {
  const rank = { ATRASADO: 0, A_VENCER: 1, EM_DIA: 1 } as const;
  const ra = rank[a.status], rb = rank[b.status];
  if (ra !== rb) return ra - rb;
  if (a.status === "ATRASADO" && b.status === "ATRASADO" && a.maiorAtrasoDias !== b.maiorAtrasoDias) return b.maiorAtrasoDias - a.maiorAtrasoDias;
  if (a.status !== "ATRASADO" && b.status !== "ATRASADO" && a.ltv !== b.ltv) return b.ltv - a.ltv;
  return a.nome.localeCompare(b.nome);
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
export function oldestOpenNota(notas: NotaRegistrada[], key: string, keyOf: KeyOf = clientKey): NotaRegistrada | undefined {
  return notas
    .filter((n) => keyOf(n) === key && !n.pago)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
}

// ───── Carteira: clientes cadastrados + clientes que só aparecem nas notas ─────

/** O que a pessoa cadastrou. Os números vêm sempre das notas. */
export interface ClienteCadastro {
  id: string; nome: string; documento: string | null; tipo: "PF" | "PJ" | "DESCONHECIDO";
  telefone: string | null; email: string | null; observacao: string | null;
}

/** Cliente da carteira: os campos do CRM e, se houver, o cadastro. Sem notas, os números são zero. */
export interface ClienteCarteira extends Omit<ClienteCrm, "ultimaNota"> {
  ultimaNota: ISODate | null;
  /** id do cadastro, ou null quando o cliente só aparece nas notas. */
  id: string | null;
  cadastrado: boolean;
  telefone: string | null; email: string | null; observacao: string | null;
}

/** Chave natural de um cadastro: a mesma das notas (documento, senão nome). */
export const cadastroKey = (c: Pick<ClienteCadastro, "documento" | "nome">) => c.documento ?? "nome:" + normalizeName(c.nome);

/**
 * Junta cadastros e notas. Uma nota é do cadastro com o mesmo documento; sem documento igual, é do cadastro com o
 * mesmo nome (desde que os dois documentos não se contradigam). As outras notas formam clientes "só das notas".
 */
export function buildCarteira(cadastros: ClienteCadastro[], notas: NotaRegistrada[], now: ISODate): { clientes: ClienteCarteira[]; keyOf: KeyOf } {
  const byDoc = new Map(cadastros.filter((c) => c.documento).map((c) => [c.documento!, c]));
  const byName = new Map<string, ClienteCadastro>();
  for (const c of cadastros) {
    const k = normalizeName(c.nome);
    if (!byName.has(k)) byName.set(k, c);
  }
  const keyOf: KeyOf = (n) => {
    const porDoc = n.tomadorDoc ? byDoc.get(n.tomadorDoc) : undefined;
    if (porDoc) return cadastroKey(porDoc);
    const porNome = byName.get(normalizeName(n.tomadorNome));
    if (porNome && (!porNome.documento || !n.tomadorDoc)) return cadastroKey(porNome);
    return clientKey(n);
  };
  const agregados = new Map(aggregateClients(notas, now, keyOf).map((c) => [c.key, c]));
  const out: ClienteCarteira[] = [];
  for (const c of cadastros) {
    const key = cadastroKey(c);
    const a = agregados.get(key);
    agregados.delete(key);
    out.push({
      key, nome: c.nome, doc: c.documento, tipo: c.tipo,
      qtdNotas: a?.qtdNotas ?? 0, ltv: a?.ltv ?? 0, ultimaNota: a?.ultimaNota ?? null,
      badge: a?.badge ?? "Novo", emAberto: a?.emAberto ?? 0, maiorAtrasoDias: a?.maiorAtrasoDias ?? 0, status: a?.status ?? "EM_DIA",
      id: c.id, cadastrado: true, telefone: c.telefone, email: c.email, observacao: c.observacao,
    });
  }
  for (const a of agregados.values()) out.push({ ...a, id: null, cadastrado: false, telefone: null, email: null, observacao: null });
  return { clientes: out.sort(compareClients), keyOf };
}

/** Documento do cliente: CPF ou CNPJ válido (com ou sem pontuação). Vazio = sem documento. */
export function parseDocumento(raw: string | null | undefined):
  { ok: true; documento: string | null; tipo: "PF" | "PJ" | "DESCONHECIDO" } | { ok: false; erro: string } {
  const t = (raw ?? "").trim();
  if (!t) return { ok: true, documento: null, tipo: "DESCONHECIDO" };
  const c = classifyDoc(t);
  if (!c) return { ok: false, erro: "Documento deve ser um CPF (11 dígitos) ou CNPJ (14 caracteres)." };
  if (!c.valid) return { ok: false, erro: c.tipo === "CPF" ? "CPF inválido: confira os dígitos." : "CNPJ inválido: confira os dígitos." };
  return { ok: true, documento: c.normalized, tipo: c.tipo === "CPF" ? "PF" : "PJ" };
}
