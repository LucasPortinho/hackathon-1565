// Normalização e comparação campo a campo. Mapeia a saída da extração (schema atual OU futuro) para o gabarito neutro.
import type { Expected } from "./gen/cases.js";

export const FIELDS = [
  "emitente.nome", "emitente.doc", "emitente.municipio", "emitente.uf",
  "tomador.nome", "tomador.doc", "tomador.municipio", "tomador.uf",
  "numero", "chave_acesso", "competencia", "data_emissao", "codigo_servico", "descricao", "municipio_incidencia",
  "iss_retido", "aliquota", "valor_servico", "descontos", "valor_liquido",
] as const;
export type Field = (typeof FIELDS)[number];
export type Status = "ok" | "wrong" | "missing" | "NE"; // NE = o schema não extrai este campo

const get = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Record<string, unknown>)[k] : undefined), o);
export const expectedOf = (e: Expected, f: Field): unknown => get(e, f);

// ---- normalização ----
const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
function lev(a: string, b: string) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) m[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i]![j] = Math.min(m[i - 1]![j]! + 1, m[i]![j - 1]! + 1, m[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length]![b.length]!;
}
export const sim = (a: string, b: string) => { const x = strip(a), y = strip(b); return !x && !y ? 1 : 1 - lev(x, y) / Math.max(x.length, y.length, 1); };
export function toIsoDate(v: unknown): string | null {
  const s = String(v ?? "").trim(); let m: RegExpMatchArray | null;
  if ((m = s.match(/(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/(\d{2})\/(\d{2})\/(\d{4})/))) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}
export function toCompetencia(v: unknown): string | null {
  const s = String(v ?? "").trim(); let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{4})-(\d{2})/))) return `${m[1]}-${m[2]}`;
  if ((m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return `${m[3]}-${m[2]!.padStart(2, "0")}`;
  if ((m = s.match(/^(\d{1,2})\/(\d{4})$/))) return `${m[2]}-${m[1]!.padStart(2, "0")}`;
  return null;
}
const cents = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Math.round(v * 100);
  const s = String(v).replace(/[^\d,.-]/g, ""); if (!s) return null;
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};
const words = (s: string) => strip(s).split(" ").filter((w) => w.length > 2);

export function compare(f: Field, exp: unknown, got: unknown): boolean {
  const empty = got === null || got === undefined || got === "" || got === "-";
  if (exp === null) return empty || (f === "aliquota" && Number(got) === 0);
  if (empty && f !== "descontos") return false;
  switch (f) {
    case "emitente.doc": case "tomador.doc": case "chave_acesso": return digits(got) === digits(exp);
    case "emitente.nome": case "tomador.nome": return sim(String(got), String(exp)) >= 0.85;
    case "emitente.municipio": case "tomador.municipio": case "municipio_incidencia": return sim(String(got).replace(/\s*[-/]\s*[A-Za-z]{2}$/, ""), String(exp)) >= 0.85;
    case "emitente.uf": case "tomador.uf": return strip(String(got)) === strip(String(exp));
    case "numero": case "codigo_servico": return digits(got).replace(/^0+/, "") === digits(exp).replace(/^0+/, "");
    case "competencia": return toCompetencia(got) === exp;
    case "data_emissao": return toIsoDate(got) === exp;
    case "descricao": { const g = new Set(words(String(got))); const w = words(String(exp)); return w.filter((x) => g.has(x)).length / Math.max(w.length, 1) >= 0.6; }
    case "iss_retido": return typeof got === "boolean" ? got === exp : /^(sim|true|retido)/i.test(String(got)) === exp;
    case "aliquota": { let n = Number(String(got).replace("%", "").replace(",", ".")); if (n > 1) n /= 100; return Math.abs(n - Number(exp)) < 0.0005; }
    case "valor_servico": case "valor_liquido": return cents(got) === cents(exp);
    case "descontos": return (cents(got) ?? 0) === cents(exp);
    default: return false;
  }
}

// ---- mapeamento saída → gabarito ----
type Raw = Record<string, unknown>;
export interface Mapped { values: Partial<Record<Field, unknown>>; supported: Set<Field> }

/** props = propriedades do input_schema da ferramenta de extração (decide o que o schema "sabe" extrair). */
export function mapExtraction(raw: Raw, props: Set<string>, papel: string): Mapped {
  const values: Partial<Record<Field, unknown>> = {}; const supported = new Set<Field>();
  const put = (f: Field, v: unknown) => { supported.add(f); values[f] = v; };
  const first = (...names: string[]) => names.find((n) => props.has(n));
  const pick = (f: Field, ...names: string[]) => {
    const present = names.filter((n) => props.has(n)); if (!present.length) return;
    const vals = present.map((n) => (Array.isArray(raw[n]) ? (raw[n] as unknown[])[0] : raw[n]));
    put(f, vals.find((v) => v !== null && v !== undefined && v !== "") ?? null); // 1º alias preenchido
  };

  // partes: schema novo (emitente/tomador) ou legado (contraparte_*)
  for (const side of ["emitente", "tomador"] as const) {
    if (props.has(side)) for (const k of ["nome", "doc", "municipio", "uf"] as const) {
      const obj = raw[side] as Raw | undefined; supported.add(`${side}.${k}` as Field); values[`${side}.${k}` as Field] = obj?.[k] ?? (k === "doc" ? obj?.documento ?? obj?.cnpj_cpf ?? obj?.cnpj : undefined);
    }
  }
  if (!props.has("emitente") && props.has("contraparte_nome") && papel !== "terceiros") {
    const side = papel === "rafael_emitente" ? "tomador" : "emitente"; // contraparte = o outro lado em relação ao MEI
    put(`${side}.nome`, raw.contraparte_nome); put(`${side}.doc`, raw.contraparte_doc);
  }
  pick("numero", "numero_nfse", "numero", "numero_auto_ou_guia");
  pick("chave_acesso", "chave_acesso");
  pick("competencia", "competencia", "competencias");
  pick("data_emissao", "data_emissao", "data_documento");
  pick("codigo_servico", "codigo_servico", "codigo_tributacao_nacional", "codigo_tributacao");
  pick("municipio_incidencia", "municipio_incidencia", "municipio_incidencia_iss");
  pick("iss_retido", "iss_retido");
  pick("aliquota", "aliquota");
  pick("valor_servico", "valor_servico");
  pick("descontos", "descontos", "desconto", "valor_descontos");
  pick("valor_liquido", "valor_liquido", "valor_liquido_nfse");
  // descrição: campo próprio ou resumo + itens
  const dn = first("discriminacao", "descricao", "descricao_servico", "descricao_fatos");
  if (dn) put("descricao", [raw[dn], ...((raw.itens as Raw[] | undefined) ?? []).map((i) => i.descricao)].join(" "));
  // legado: derivar de itens/valor_total
  const itens = Array.isArray(raw.itens) ? (raw.itens as Raw[]) : null;
  if (props.has("itens")) {
    if (!supported.has("valor_servico")) put("valor_servico", itens ? itens.reduce((a, i) => a + Math.max(Number(i.valor_total_item) || 0, 0), 0) || null : null);
    if (!supported.has("descontos")) put("descontos", itens ? -itens.reduce((a, i) => a + Math.min(Number(i.valor_total_item) || 0, 0), 0) : null);
  }
  if (!supported.has("valor_liquido") && props.has("valor_total")) put("valor_liquido", raw.valor_total);
  return { values, supported };
}

export function scoreCase(e: Expected, m: Mapped) {
  const fields = {} as Record<Field, { status: Status; expected: unknown; got: unknown }>;
  for (const f of FIELDS) {
    const exp = expectedOf(e, f);
    if (!m.supported.has(f)) { fields[f] = { status: "NE", expected: exp, got: undefined }; continue; }
    const got = m.values[f];
    const empty = got === null || got === undefined || got === "";
    fields[f] = { status: compare(f, exp, got) ? "ok" : empty ? "missing" : "wrong", expected: exp, got };
  }
  return fields;
}
