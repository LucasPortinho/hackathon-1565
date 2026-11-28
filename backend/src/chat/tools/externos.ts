// consultar_cnpj, consultar_cnae, consultar_selic — fontes públicas via ctx.http (timeout 3 s, cache).
// Só vai para fora o CNPJ informado pelo usuário ou um código CNAE. Texto externo entra como dado_nao_confiavel.
import { z } from "zod";
import type { ChatTool, ChatToolContext, ChatToolResult, FactDraft, SourceRef } from "../types.js";
import { normalizeDoc, validateCnpj } from "../../harness/validators.js";
import { TIMEOUT_MS, TTL, SRC, api, fail, obterSelic, sanitizeExterno } from "./common.js";

const fmtCnae = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5, 7)}`;
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const meiTexto = (v: unknown) => (v === true ? "sim" : v === false ? "não" : "indisponível");

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});

export interface CnpjBruto { situacao: unknown; cnae: unknown; cnaeDesc: unknown; municipio: unknown; uf: unknown; mei: unknown; simples: unknown; abertura: unknown; razao: unknown; fantasia: unknown; bairro: unknown; dataMei: unknown }

/** Dados públicos do CNPJ: BrasilAPI (Receita), com o CNPJá aberto de reserva. Usado pelo chat e pelas boas-vindas. */
export async function lookupCnpj(cnpj: string, ctx: Pick<ChatToolContext, "http" | "now">):
  Promise<{ ok: true; source: SourceRef; m: CnpjBruto } | { ok: false; notFound: boolean }> {
  let source = api("BRASILAPI_CNPJ", "BrasilAPI, dados públicos do CNPJ (Receita Federal)", `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, ctx.now);
  const r = await ctx.http.getJson(source.url, { timeoutMs: TIMEOUT_MS, ttlMs: TTL.CNPJ });
  if (r.ok && r.data && typeof r.data === "object") {
    const d = obj(r.data);
    return { ok: true, source, m: { situacao: d.descricao_situacao_cadastral, cnae: d.cnae_fiscal, cnaeDesc: d.cnae_fiscal_descricao, municipio: d.municipio, uf: d.uf,
      mei: d.opcao_pelo_mei, simples: d.opcao_pelo_simples, abertura: d.data_inicio_atividade, razao: d.razao_social, fantasia: d.nome_fantasia, bairro: d.bairro, dataMei: d.data_opcao_pelo_mei } };
  }
  const brasilApi404 = r.status === 404;
  source = api("CNPJA_OPEN", "CNPJá (API aberta), dados públicos do CNPJ", `https://open.cnpja.com/office/${cnpj}`, ctx.now);
  const r2 = await ctx.http.getJson(source.url, { timeoutMs: TIMEOUT_MS, ttlMs: TTL.CNPJ });
  if (!r2.ok || !r2.data || typeof r2.data !== "object") return { ok: false, notFound: brasilApi404 && (r2.status === 404 || r2.status === 0) };
  const d = obj(r2.data);
  const company = obj(d.company), status = obj(d.status), main = obj(d.mainActivity), addr = obj(d.address);
  return { ok: true, source, m: { situacao: status.text, cnae: main.id, cnaeDesc: main.text, municipio: addr.city, uf: addr.state,
    mei: obj(company.simei).optant, simples: obj(company.simples).optant, abertura: d.founded, razao: company.name, fantasia: d.alias, bairro: addr.district, dataMei: obj(company.simei).since } };
}

export const consultarCnpj: ChatTool<{ cnpj: string }> = {
  name: "consultar_cnpj",
  description: "Consulta dados cadastrais públicos de um CNPJ (situação, CNAE principal, município, opção pelo MEI). O CNPJ informado é enviado a uma base pública externa.",
  schema: z.object({ cnpj: z.string().trim().min(14).max(18) }).strict(),
  async run({ cnpj: raw }, ctx): Promise<ChatToolResult> {
    const cnpj = normalizeDoc(raw);
    if (!validateCnpj(cnpj)) return fail("CNPJ inválido (dígitos verificadores não conferem). Peça ao usuário para conferir o número.");

    const found = await lookupCnpj(cnpj, ctx);
    if (!found.ok) return fail(found.notFound ? "CNPJ não encontrado nas bases públicas. Peça para conferir o número." : "As bases públicas de CNPJ não responderam agora. Diga que não foi possível consultar e sugira tentar mais tarde.");
    const { source, m } = found;

    const facts: FactDraft[] = [];
    const add = (f: FactDraft | null) => { if (f) facts.push(f); };
    const situacao = sanitizeExterno(m.situacao, 40);
    add(situacao ? { tipo: "TEXTO", valor: situacao, rotulo: "Situação cadastral do CNPJ", fonteId: source.id } : null);
    add({ tipo: "TEXTO", valor: meiTexto(m.mei), rotulo: "Opção pelo MEI (SIMEI) segundo a base pública", fonteId: source.id });
    add({ tipo: "TEXTO", valor: meiTexto(m.simples), rotulo: "Opção pelo Simples Nacional segundo a base pública", fonteId: source.id });
    const cnae = digits(m.cnae).padStart(7, "0");
    add(/^\d{7}$/.test(cnae) && cnae !== "0000000" ? { tipo: "TEXTO", valor: fmtCnae(cnae), rotulo: "CNAE principal do CNPJ", fonteId: source.id } : null);
    const abertura = typeof m.abertura === "string" && /^\d{4}-\d{2}-\d{2}/.test(m.abertura) ? m.abertura.slice(0, 10) : null;
    add(abertura ? { tipo: "DATA", valor: abertura, rotulo: "Data de abertura do CNPJ", fonteId: source.id } : null);
    const uf = sanitizeExterno(m.uf, 2);
    add(uf && /^[A-Z]{2}$/.test(uf) ? { tipo: "TEXTO", valor: uf, rotulo: "UF do CNPJ", fonteId: source.id } : null);

    return {
      ok: true, facts, sources: [source],
      dados: {
        dado_nao_confiavel: {
          razao_social: sanitizeExterno(m.razao), nome_fantasia: sanitizeExterno(m.fantasia),
          municipio: sanitizeExterno(m.municipio, 60), cnae_descricao: sanitizeExterno(m.cnaeDesc),
        },
        aviso_privacidade: "O CNPJ informado foi consultado numa base pública externa. CNPJ de MEI pode identificar a pessoa.",
        ...(source.id === "CNPJA_OPEN" ? { observacao: "Base de reserva; a opção pelo MEI pode vir como indisponível." } : {}),
      },
    };
  },
};

export const consultarCnae: ChatTool<{ codigo: string }> = {
  name: "consultar_cnae",
  description: "Descrição oficial (IBGE) de um CNAE de 7 dígitos e se ele consta na tabela local de ocupações MEI do app. O IBGE não diz se a atividade é permitida ao MEI.",
  schema: z.object({ codigo: z.string().trim().regex(/^\d{4}-?\d\/?\d{2}$/) }).strict(),
  async run({ codigo }, ctx): Promise<ChatToolResult> {
    const d7 = digits(codigo);
    if (d7.length !== 7) return fail("Código CNAE deve ter 7 dígitos (ex.: 4321-5/00).");
    const fmt = fmtCnae(d7);
    const local = SRC.tabelaMei(ctx.now);
    const permitido = ctx.rules.cnaesPermitidos.find((c) => digits(c.cnae) === d7);
    const vedado = ctx.rules.cnaesVedados.some((c) => digits(c) === d7);
    const situacaoLocal = vedado ? "consta como vedado ao MEI"
      : permitido ? "consta como ocupação permitida ao MEI"
      : "não consta (a tabela local é parcial; conferir no Anexo XI da Resolução CGSN 140/2018)";
    const facts: FactDraft[] = [
      { tipo: "TEXTO", valor: fmt, rotulo: "CNAE consultado", fonteId: local.id },
      { tipo: "TEXTO", valor: situacaoLocal, rotulo: `CNAE ${fmt} na tabela local de ocupações MEI`, fonteId: local.id },
    ];
    const sources = [local];
    const url = `https://servicodados.ibge.gov.br/api/v2/cnae/subclasses/${d7}`;
    const r = await ctx.http.getJson(url, { timeoutMs: TIMEOUT_MS, ttlMs: TTL.CNAE });
    const row = obj(Array.isArray(r.data) ? r.data[0] : r.data);
    const descricao = r.ok ? sanitizeExterno(row.descricao) : null;
    if (descricao) {
      const ibge = api("IBGE_CNAE", "IBGE, CNAE 2.3 (subclasses)", url, ctx.now);
      sources.push(ibge);
      facts.push({ tipo: "TEXTO", valor: "encontrado no IBGE", rotulo: `CNAE ${fmt} na classificação oficial`, fonteId: ibge.id });
    }
    return {
      ok: true, facts, sources,
      dados: {
        dado_nao_confiavel: { descricao_ibge: descricao },
        ocupacao_local: permitido ? { ocupacao: permitido.ocupacao, servico: permitido.descricaoServico } : null,
        ...(descricao ? {} : { aviso: r.ok ? "CNAE não encontrado no IBGE." : "O IBGE não respondeu agora." }),
        observacao: "O IBGE só descreve a atividade; não informa se ela é permitida ao MEI.",
      },
    };
  },
};

export const consultarSelic: ChatTool<Record<string, never>> = {
  name: "consultar_selic",
  description: "Meta atual da taxa Selic (Banco Central, série 432), com reservas se a fonte não responder.",
  schema: z.object({}).strict(),
  async run(_i, ctx): Promise<ChatToolResult> {
    const s = await obterSelic(ctx);
    return {
      ok: true, facts: s.factData ? [s.fact, s.factData] : [s.fact], sources: [s.source],
      dados: s.reserva ? { reserva: true, aviso: "As fontes ao vivo não responderam; o valor é o parâmetro de reserva do app, não a taxa do dia." } : { reserva: false },
    };
  },
};
