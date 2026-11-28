// Documentos da pessoa (aba Documentos) a caminho do modelo: citados com @ ou abertos pela ferramenta ler_documento.
// Imagem e PDF vão como blocos; o resto vira texto extraído, com limite. O conteúdo é sempre dado, nunca instrução.
import { validarArquivo } from "../engines/arquivos.js";
import type { DocumentoMeta } from "../services/anexo.service.js";
import { lerArquivo } from "./files.js";
import type { ArquivoChat } from "./types.js";

/** Limite de texto de um documento citado ou lido (o extrator já corta em 15 mil; este é o teto de segurança). */
export const MAX_DOC_CHARS = 20_000;

const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export const fonteDoc = (id: string) => `DOC_${id}`;

export function cabecalhoDoc(m: DocumentoMeta): string {
  return `Documento @${m.titulo.replace(/\s+/g, " ").slice(0, 120)} (id ${m.id}, categoria ${m.categoria ?? "sem categoria"}, enviado em ${dataBr(m.data)})`;
}

/** Arquivos que o Emprio lê com IA contam na cota do plano. XML de nota é lido por código e não conta (como no envio direto). */
export const contaNaCota = (nome: string) => !/\.xml$/i.test(nome);

/** Bytes de um documento da conta no formato que o chat envia ao modelo. Erro em português, pronto para mostrar. */
export function docParaArquivo(meta: DocumentoMeta, bytes: Buffer): { ok: true; arquivo: ArquivoChat } | { ok: false; erro: string } {
  const ref = { id: meta.id, cabecalho: cabecalhoDoc(meta) };
  if (meta.mime === "image/jpeg" || meta.mime === "image/png") {
    const base64 = bytes.toString("base64");
    const v = validarArquivo(base64, "imagem");
    if (!v.ok) return { ok: false, erro: v.erro };
    return { ok: true, arquivo: { kind: "image", nome: meta.nome, base64, mediaType: meta.mime, ref } };
  }
  if (meta.mime === "application/pdf") {
    const base64 = bytes.toString("base64");
    const v = validarArquivo(base64, "pdf");
    if (!v.ok) return { ok: false, erro: v.erro };
    return { ok: true, arquivo: { kind: "pdf", nome: meta.nome, base64, ref } };
  }
  const lido = lerArquivo(meta.nome, bytes);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  const truncado = lido.truncado || lido.texto.length > MAX_DOC_CHARS;
  return { ok: true, arquivo: { kind: "texto", nome: meta.nome, formato: lido.formato, texto: lido.texto.slice(0, MAX_DOC_CHARS), truncado, ref } };
}
