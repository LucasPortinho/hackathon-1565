// Leitura de arquivos genéricos enviados ao chat (SPEC Parte II, §5.5): DOCX, XLSX, CSV, TXT, MD, JSON e XML viram texto
// aqui, sem dependência externa (ZIP lido com zlib). PDF e imagem não são convertidos: vão ao modelo como bloco
// "document"/"image". O conteúdo é sempre dado, nunca instrução; o tamanho é limitado antes de ir ao modelo.
import { inflateRawSync } from "node:zlib";

export const MAX_TEXT_CHARS = 15_000;
const MAX_ZIP_ENTRY = 8_000_000;

export type ArquivoLido =
  | { ok: true; formato: "DOCX" | "XLSX" | "CSV" | "TEXTO" | "JSON" | "XML"; texto: string; truncado: boolean }
  | { ok: false; erro: string };

/** Entradas de um ZIP pelo diretório central (o que DOCX e XLSX são). Só stored (0) e deflate (8). */
export function unzip(buf: Buffer, wanted: (name: string) => boolean): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("ZIP inválido");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("ZIP inválido");
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    p += 46 + nameLen + extraLen + commentLen;
    if (!wanted(name)) continue;
    if (size > MAX_ZIP_ENTRY) throw new Error("Arquivo interno grande demais");
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error("ZIP inválido");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + compSize);
    if (method === 0) out.set(name, Buffer.from(data));
    else if (method === 8) out.set(name, inflateRawSync(data, { maxOutputLength: MAX_ZIP_ENTRY }));
  }
  return out;
}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescapeXml = (s: string) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_m, e: string) => ENT[e]).replace(/&#(x?[0-9a-f]+);/gi, (_m, n: string) =>
  String.fromCodePoint(n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n)));

export function docxText(buf: Buffer): string {
  const xml = unzip(buf, (n) => n === "word/document.xml").get("word/document.xml");
  if (!xml) throw new Error("DOCX sem documento");
  return unescapeXml(xml.toString("utf8")
    .replace(/<w:tab\/>/g, "\t").replace(/<w:br\/>/g, "\n").replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")).replace(/\n{3,}/g, "\n\n").trim();
}

/** Cada planilha vira linhas separadas por ";" (valores como estão na célula; fórmulas já calculadas pelo Excel). */
export function xlsxText(buf: Buffer): string {
  const files = unzip(buf, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const shared = [...(files.get("xl/sharedStrings.xml")?.toString("utf8") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((m) => unescapeXml([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")));
  const sheets = [...files.keys()].filter((k) => k.includes("worksheets")).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  const partes: string[] = [];
  for (const k of sheets) {
    const xml = files.get(k)!.toString("utf8");
    const linhas: string[] = [];
    for (const row of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [...row[1].matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((c) => {
        const attrs = c[1];
        const inner = c[2] ?? "";
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? inner.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? "";
        return /t="s"/.test(attrs) ? (shared[Number(v)] ?? "") : unescapeXml(v);
      });
      if (cells.some((c) => c !== "")) linhas.push(cells.join(";"));
    }
    partes.push(`[${sheets.length > 1 ? `Planilha ${partes.length + 1}` : "Planilha"}]\n${linhas.join("\n")}`);
  }
  return partes.join("\n\n").trim();
}

const utf8 = new TextDecoder("utf-8", { fatal: true });
function decodeText(buf: Buffer): string {
  // Arquivo salvo em Latin-1 (comum em CSV do Excel brasileiro) não é UTF-8 válido.
  try { return utf8.decode(buf).replace(/^\uFEFF/, ""); } catch { return buf.toString("latin1"); }
}

const ZIP_SIG = (b: Buffer) => b.length > 4 && b.readUInt32LE(0) === 0x04034b50;
const isBinary = (b: Buffer) => b.subarray(0, 4000).includes(0);

/** Tipo pelo nome e pelos primeiros bytes. Retorna texto limitado a MAX_TEXT_CHARS. */
export function lerArquivo(nome: string, buf: Buffer): ArquivoLido {
  const ext = (nome.match(/\.([a-z0-9]+)$/i)?.[1] ?? "").toLowerCase();
  let formato: Extract<ArquivoLido, { ok: true }>["formato"];
  let texto: string;
  try {
    if (ext === "docx" || ext === "xlsx") {
      if (!ZIP_SIG(buf)) return { ok: false, erro: `O arquivo não parece um ${ext.toUpperCase()} válido.` };
      formato = ext === "docx" ? "DOCX" : "XLSX";
      texto = ext === "docx" ? docxText(buf) : xlsxText(buf);
    } else if (["csv", "txt", "md", "json", "xml", "tsv"].includes(ext)) {
      if (isBinary(buf)) return { ok: false, erro: "O arquivo tem conteúdo binário, não é texto." };
      texto = decodeText(buf);
      formato = ext === "csv" || ext === "tsv" ? "CSV" : ext === "json" ? "JSON" : ext === "xml" ? "XML" : "TEXTO";
    } else if (ext === "doc" || ext === "xls") {
      return { ok: false, erro: `Formato antigo (.${ext}) não aceito. Salve como .${ext}x e envie de novo.` };
    } else {
      return { ok: false, erro: "Formato não aceito. Envie PDF, foto, DOCX, XLSX, CSV, TXT ou XML." };
    }
  } catch {
    return { ok: false, erro: "Não consegui ler o arquivo. Ele pode estar corrompido." };
  }
  texto = texto.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
  if (!texto) return { ok: false, erro: "O arquivo está vazio ou não tem texto que eu consiga ler." };
  const truncado = texto.length > MAX_TEXT_CHARS;
  return { ok: true, formato, texto: truncado ? texto.slice(0, MAX_TEXT_CHARS) : texto, truncado };
}

/** Texto parece documento fiscal (nota, recibo, orçamento, notificação): vai ao pipeline de documento. */
export function pareceDocumentoFiscal(texto: string): boolean {
  const t = texto.slice(0, 4000).toLowerCase();
  const temValor = /r\$\s?\d/.test(t);
  return temValor && /\b(cnpj|cpf)\b/.test(t) && /(nota fiscal|nfs-?e|recibo|or[çc]amento|notifica[çc][ãa]o|auto de infra|lan[çc]amento de iss|guia)/.test(t);
}

/** Pedido sobre o arquivo ("do que se trata?", "resuma", "o que diz"), e não um registro. */
export function perguntaSobreArquivo(mensagem: string): boolean {
  const t = mensagem.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return t.trim().endsWith("?") || /\b(do que se trata|resum|explica|o que (e|diz|tem|significa)|analis[ae] (esse|este|o) (arquivo|documento)|me ajuda a entender|leia|traduz)/.test(t);
}
