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
  modelo: "NFSE_NACIONAL" | "NFSE_ABRASF" | "NFE";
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
function el(xml: string, name: string, flags = ""): string | null {
  const re = new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, flags);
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

function doc(block: string | null, flags = ""): string | null {
  if (!block) return null;
  for (const tag of ["CNPJ", "CPF"]) {
    const v = text(el(block, tag, flags));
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
  return /<(?:[\w-]+:)?(NFSe|nfeProc|NFe|CompNfse|ConsultarNfseResposta|ListaNfse|Nfse|InfNfse|GerarNfseResposta)[\s>]/.test(head);
}

/** Valor com ponto ou vírgula decimal ("416.88", "1.234,56", "416,88"). */
function moneyLoose(raw: string | null): Cents | null {
  if (!raw) return null;
  const t = raw.trim().replace(/^R\$\s*/, "");
  const n = /^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : /^\d+,\d{1,2}$/.test(t) ? t.replace(",", ".") : t;
  return money(n);
}

/** NFS-e municipal no leiaute ABRASF (Nota Carioca e outras): <CompNfse>/<Nfse>/<InfNfse>. Tags sem diferenciar maiúsculas. */
function parseAbrasf(content: string): NotaXmlResult | null {
  const inf = el(content, "InfNfse", "i");
  if (inf === null) return null;
  const decl = el(inf, "InfDeclaracaoPrestacaoServico", "i") ?? inf;
  const serv = el(decl, "Servico", "i") ?? "";
  const valores = el(serv, "Valores", "i") ?? "";
  const valor = moneyLoose(text(el(valores, "ValorServicos", "i"))) ?? moneyLoose(text(el(valores, "ValorLiquidoNfse", "i")));
  const dataEmissao = isoDate(text(el(inf, "DataEmissao", "i"))) ?? isoDate(text(el(decl, "Competencia", "i")));
  if (valor === null || !dataEmissao) return { ok: false, erro: "NFS-e sem valor do serviço ou sem data de emissão." };
  const prest = el(inf, "PrestadorServico", "i") ?? el(inf, "Prestador", "i") ?? el(decl, "Prestador", "i");
  const toma = el(inf, "TomadorServico", "i") ?? el(inf, "Tomador", "i") ?? el(decl, "Tomador", "i");
  const nome = (b: string | null) => text(el(b ?? "", "RazaoSocial", "i")) ?? text(el(b ?? "", "NomeFantasia", "i"));
  const numero = text(el(inf, "Numero", "i"));
  const cod = text(el(inf, "CodigoVerificacao", "i"));
  const id = attr(content, "InfNfse", "Id") ?? null;
  return {
    ok: true,
    nota: {
      modelo: "NFSE_ABRASF",
      chave: id ?? (numero && cod ? `ABRASF:${doc(prest, "i") ?? "?"}:${numero}:${cod}` : null),
      numero,
      dataEmissao,
      dataCompetencia: isoDate(text(el(decl, "Competencia", "i"))) ?? dataEmissao,
      emitente: { doc: doc(prest, "i"), nome: nome(prest) },
      destinatario: { doc: doc(toma, "i"), nome: nome(toma) },
      descricao: text(el(serv, "Discriminacao", "i")),
      codigoServico: text(el(serv, "ItemListaServico", "i")) ?? text(el(serv, "CodigoTributacaoMunicipio", "i")),
      valor,
    },
  };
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

  const abrasf = parseAbrasf(content);
  if (abrasf) return abrasf;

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
  return { ok: false, erro: "Não reconheci esse XML como NFS-e (padrão nacional, ABRASF/Nota Carioca) nem NF-e." };
}

/** Quem é o MEI na nota: emitente = receita; destinatário = despesa; nenhum dos dois = nota de outra pessoa. */
export function papelDoMei(nota: NotaXml, cnpjMei: string): "RECEITA" | "DESPESA" | "ALHEIA" {
  if (nota.emitente.doc === cnpjMei) return "RECEITA";
  if (nota.destinatario.doc === cnpjMei) return "DESPESA";
  return "ALHEIA";
}
