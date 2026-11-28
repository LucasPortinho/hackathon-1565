// Validação dos arquivos enviados ao chat (SPEC Parte II, §7.3 CA-DOC-2 e CA-DOC-4). Puro: recebe o conteúdo.
// O tipo vem dos primeiros bytes, não do que o navegador declarou. O hash identifica o mesmo documento enviado de novo.
import { createHash } from "node:crypto";
import { MAX_XML_BYTES } from "./nota-xml.js";

/** O corpo da requisição tem 5 MB; em base64 o arquivo cresce cerca de 33%. */
export const MAX_FILE_BYTES = 3_000_000; // ~4 MB em base64: abaixo do limite de ~4,5 MB por pedido da Vercel
export const MAX_PDF_PAGES = 10;

export type TipoArquivo = "image/jpeg" | "image/png" | "application/pdf";

export type ArquivoValidado = { ok: true; tipo: TipoArquivo; bytes: number; hash: string } | { ok: false; erro: string };

const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");

export function sniff(buf: Buffer): TipoArquivo | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  return null;
}

/** Páginas de um PDF pelos objetos /Type /Page (não /Pages). Aproximado, suficiente para o limite. */
export function contarPaginasPdf(buf: Buffer): number {
  return (buf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

/** Confere base64, tamanho, tipo real e, no PDF, páginas e criptografia. `esperado` é o que o pedido declarou. */
export function validarArquivo(base64: string, esperado: "imagem" | "pdf"): ArquivoValidado {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return { ok: false, erro: "Arquivo corrompido (base64 inválido)." };
  const buf = Buffer.from(base64, "base64");
  if (!buf.length) return { ok: false, erro: "Arquivo vazio." };
  if (buf.length > MAX_FILE_BYTES) return { ok: false, erro: `Arquivo grande demais: o limite é ${Math.round(MAX_FILE_BYTES / 1_000_000 * 10) / 10} MB.` };
  const tipo = sniff(buf);
  if (!tipo) return { ok: false, erro: "Formato não aceito. Envie foto (JPG ou PNG), PDF ou o XML da nota." };
  if ((esperado === "pdf") !== (tipo === "application/pdf")) return { ok: false, erro: "O conteúdo do arquivo não corresponde ao tipo informado." };
  if (tipo === "application/pdf") {
    const texto = buf.toString("latin1");
    if (/\/Encrypt\b/.test(texto)) return { ok: false, erro: "PDF protegido por senha. Envie uma versão sem senha." };
    const paginas = contarPaginasPdf(buf);
    if (paginas > MAX_PDF_PAGES) return { ok: false, erro: `PDF com ${paginas} páginas: o limite é ${MAX_PDF_PAGES}. Envie só as páginas da nota ou da notificação.` };
  }
  return { ok: true, tipo, bytes: buf.length, hash: sha256(buf) };
}

/** Hash de um texto colado: espaços e caixa não mudam o documento. */
export function hashTexto(texto: string): string {
  return sha256(texto.replace(/\s+/g, " ").trim().toLowerCase());
}

export function validarXml(texto: string): { ok: true; hash: string } | { ok: false; erro: string } {
  if (Buffer.byteLength(texto, "utf8") > MAX_XML_BYTES) return { ok: false, erro: "O XML passa de 1 MB." };
  return { ok: true, hash: sha256(texto) };
}
