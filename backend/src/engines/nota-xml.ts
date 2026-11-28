// Leitura determinística de XML de nota fiscal (SPEC Parte II, §7.3 CA-DOC-5). Sem modelo e sem dependência:
// o XML já traz os dados estruturados, então nada aqui é "lido" por IA.
// Suporta NFS-e do padrão nacional (raiz <NFSe>, DPS dentro) e NF-e de produto (<nfeProc>/<NFe>).
// Os nomes de tag seguem os leiautes públicos; confira com XMLs reais do Emissor Nacional antes de ampliar.
// Segurança: recusa DOCTYPE/ENTITY (sem expansão de entidades) e arquivos acima de 1 MB.
import type { Cents, ISODate } from "../contracts/index.js";
import { classifyDoc } from "../harness/validators.js";
import { toCents } from "../harness/validators.js";

export const MAX_XML_BYTES = 1_000_000;

export interface NotaXml {
  modelo: "NFSE_NACIONAL" | "NFE";
  /** Chave de acesso (50 dígitos na NFS-e nacional, 44 na NF-e), sem o prefixo. Serve para deduplicar. */
  chave: string | null;
  numero: string | null;
  dataEmissao: ISODate;
  /** Competência da NFS-e (dCompet); na NF-e, a data de emissão. */
  dataCompetencia: ISODate;
  emitente: { doc: string | null; nome: string | null };
  destinatario: { doc: string | null; nome: string | null };
  descricao: string | null;
  codigoServico: string | null;
  valor: Cents;
}

export type NotaXmlResult = { ok: true; nota: NotaXml } | { ok: false; erro: string };

/** Conteúdo do primeiro elemento com esse nome local (ignora prefixo de namespace), dentro de `xml`. */
function el(xml: string, name: string): string | null {
  const re = new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`);
  const m = xml.match(re);
  return m ? m[1] : null;
}

function attr(xml: string, name: string, attribute: string): string | null {
  const m = xml.match(new RegExp(`<(?:[\\w-]+:)?${name}\\s[^>]*\\b${attribute}="([^"]*)"`));
  return m ? m[1] : null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function text(raw: string | null): string | null {
  if (raw === null) return null;
  const t = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|apos);/g, (_m, e: string) => ENTITIES[e])
    .replace(/&#(\d+);/g, (_m, n: string) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ").trim();
  return t || null;
}

function doc(block: string | null): string | null {
  if (!block) return null;
  for (const tag of ["CNPJ", "CPF"]) {
    const v = text(el(block, tag));
    if (v) {
      const d = classifyDoc(v);
      return d?.valid ? d.normalized : null;
    }
  }
  return null;
}

/** "2026-10-03T10:00:00-03:00" ou "2026-10-03" → "2026-10-03". A data local do documento, sem converter fuso. */
function isoDate(raw: string | null): ISODate | null {
  const m = raw?.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function money(raw: string | null): Cents | null {
  if (!raw || !/^\d+(\.\d{1,2})?$/.test(raw)) return null;
  return toCents(Number(raw));
}

export function looksLikeNotaXml(content: string): boolean {
  const head = content.slice(0, 2000);
  return /<(?:[\w-]+:)?(NFSe|nfeProc|NFe|CompNfse)[\s>]/.test(head);
}

export function parseNotaXml(content: string): NotaXmlResult {
  if (Buffer.byteLength(content, "utf8") > MAX_XML_BYTES) return { ok: false, erro: "O XML passa de 1 MB." };
  if (/<!DOCTYPE|<!ENTITY/i.test(content)) return { ok: false, erro: "XML com DOCTYPE ou ENTITY não é aceito." };

  const nfse = el(content, "infNFSe");
  if (nfse !== null) {
    const dps = el(nfse, "infDPS") ?? "";
    const valores = el(dps, "valores") ?? "";
    const valor = money(text(el(el(valores, "vServPrest") ?? "", "vServ"))) ?? money(text(el(el(nfse, "valores") ?? "", "vLiq")));
    const dataEmissao = isoDate(text(el(dps, "dhEmi"))) ?? isoDate(text(el(nfse, "dhProc")));
    if (valor === null || !dataEmissao) return { ok: false, erro: "NFS-e sem valor do serviço ou sem data de emissão." };
    const prest = el(dps, "prest") ?? el(nfse, "emit");
    const toma = el(dps, "toma");
    const cServ = el(el(dps, "serv") ?? "", "cServ") ?? "";
    const id = attr(content, "infNFSe", "Id");
    return {
      ok: true,
      nota: {
        modelo: "NFSE_NACIONAL",
        chave: id ? id.replace(/^NFS/, "") : null,
        numero: text(el(nfse, "nNFSe")),
        dataEmissao,
        dataCompetencia: isoDate(text(el(dps, "dCompet"))) ?? dataEmissao,
        emitente: { doc: doc(prest), nome: text(el(prest ?? "", "xNome")) ?? text(el(el(nfse, "emit") ?? "", "xNome")) },
        destinatario: { doc: doc(toma), nome: text(el(toma ?? "", "xNome")) },
        descricao: text(el(cServ, "xDescServ")),
        codigoServico: text(el(cServ, "cTribNac")),
        valor,
      },
    };
  }

  const nfe = el(content, "infNFe");
  if (nfe !== null) {
    const ide = el(nfe, "ide") ?? "";
    const valor = money(text(el(el(el(nfe, "total") ?? "", "ICMSTot") ?? "", "vNF")));
    const dataEmissao = isoDate(text(el(ide, "dhEmi"))) ?? isoDate(text(el(ide, "dEmi")));
    if (valor === null || !dataEmissao) return { ok: false, erro: "NF-e sem valor total ou sem data de emissão." };
    const emit = el(nfe, "emit");
    const dest = el(nfe, "dest");
    const itens = [...nfe.matchAll(/<(?:[\w-]+:)?xProd>([\s\S]*?)<\/(?:[\w-]+:)?xProd>/g)].map((m) => text(m[1])).filter(Boolean);
    const id = attr(content, "infNFe", "Id");
    return {
      ok: true,
      nota: {
        modelo: "NFE",
        chave: id ? id.replace(/^NFe/, "") : null,
        numero: text(el(ide, "nNF")),
        dataEmissao,
        dataCompetencia: dataEmissao,
        emitente: { doc: doc(emit), nome: text(el(emit ?? "", "xNome")) },
        destinatario: { doc: doc(dest), nome: text(el(dest ?? "", "xNome")) },
        descricao: itens.length ? itens.slice(0, 5).join("; ").slice(0, 400) : null,
        codigoServico: null,
        valor,
      },
    };
  }
  return { ok: false, erro: "Não reconheci o XML como NFS-e nacional nem NF-e." };
}

/** Quem é o MEI na nota: emitente = receita; destinatário = despesa; nenhum dos dois = nota de outra pessoa. */
export function papelDoMei(nota: NotaXml, cnpjMei: string): "RECEITA" | "DESPESA" | "ALHEIA" {
  if (nota.emitente.doc === cnpjMei) return "RECEITA";
  if (nota.destinatario.doc === cnpjMei) return "DESPESA";
  return "ALHEIA";
}
