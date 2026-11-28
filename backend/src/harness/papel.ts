// Papel de uma nota em relação ao MEI logado. Decidido pelo código, comparando documentos só com dígitos.
import type { ExtractionInput, MeiProfile, NotaLidaDados, ParteNota, ParteNotaInput, PapelNota } from "../contracts/index.js";
import { classifyDoc, normalizeDoc, toCents } from "./validators.js";
import { normalizeText } from "./guards.js";

/** CPF mascarado (***.123.456-**) ou formato que não é CPF/CNPJ: não dá para conferir, conta como não lido. */
export function lerDocumento(raw: string | null | undefined): { doc: string | null; docTipo: "CPF" | "CNPJ" | null; valido: boolean | null; formatoInvalido: boolean } {
  if (!raw || !raw.trim()) return { doc: null, docTipo: null, valido: null, formatoInvalido: false };
  if (/[*•]/.test(raw)) return { doc: null, docTipo: null, valido: null, formatoInvalido: false };
  const c = classifyDoc(raw);
  if (!c) return { doc: null, docTipo: null, valido: null, formatoInvalido: true };
  return { doc: c.normalized, docTipo: c.tipo, valido: c.valid, formatoInvalido: false };
}

export function parteNota(p: ParteNotaInput | null | undefined): ParteNota {
  const d = lerDocumento(p?.documento);
  return { nome: p?.nome?.trim() || null, doc: d.doc, docTipo: d.docTipo, municipio: p?.municipio?.trim() || null, uf: p?.uf?.trim().toUpperCase() || null };
}

/** O perfil só serve de referência se tem um CNPJ de 14 posições. */
export function cnpjDoPerfil(profile: Pick<MeiProfile, "cnpj">): string | null {
  const n = normalizeDoc(profile.cnpj ?? "");
  return /^[0-9A-Z]{12}[0-9]{2}$/.test(n) ? n : null;
}

const mesmoNome = (a: string | null, b: string | null | undefined) => {
  if (!a || !b) return false;
  const x = normalizeText(a).replace(/[^a-z0-9]+/g, " ").trim();
  const y = normalizeText(b).replace(/[^a-z0-9]+/g, " ").trim();
  return x.length >= 5 && y.length >= 5 && (x === y || x.includes(y) || y.includes(x));
};

/** Há dados de nota fiscal na extração (partes, número ou tipo de documento)? Texto livre e notificação, não. */
export function pareceNota(i: Pick<ExtractionInput, "caso" | "documento_tipo" | "emitente" | "tomador" | "numero_nfse" | "chave_acesso">): boolean {
  if (i.caso === "NOTIFICACAO_DEFESA_FISCAL") return false;
  if (i.documento_tipo === "NFSE" || i.documento_tipo === "NFE") return true;
  if (i.documento_tipo === "MENSAGEM_DO_USUARIO" || i.documento_tipo === "NOTIFICACAO") return false;
  return !!(i.emitente?.documento || i.tomador?.documento || i.emitente?.nome || i.tomador?.nome || i.numero_nfse || i.chave_acesso);
}

export function detectarPapel(
  p: { emitente: ParteNota; tomador: ParteNota },
  profile: Pick<MeiProfile, "cnpj" | "nomeEmpresarial" | "nome">,
): PapelNota {
  const meu = cnpjDoPerfil(profile);
  if (!meu) return "INDEFINIDO";
  const { emitente: em, tomador: to } = p;
  if (em.doc === meu) return "EMITIDA_PELO_MEI";
  if (to.doc === meu) return "RECEBIDA_PELO_MEI";
  const meuNome = (n: string | null) => mesmoNome(n, profile.nomeEmpresarial) || mesmoNome(n, profile.nome);
  if (!em.doc && meuNome(em.nome)) return "EMITIDA_PELO_MEI";
  if (!to.doc && meuNome(to.nome)) return "RECEBIDA_PELO_MEI";
  // O emitente foi lido e não é o MEI, e o tomador também não é: nota de outra pessoa.
  if (em.doc) return "DE_TERCEIROS";
  return "INDEFINIDO";
}

/** 1091102 / 1091-1/02 / 1091-1-02 → 1091-1/02. Outro formato volta como veio. */
export function formatCnae(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  const d = raw.replace(/\D/g, "");
  return d.length === 7 ? `${d.slice(0, 4)}-${d[4]}/${d.slice(5)}` : raw.trim();
}

export const cents = (v: number | null | undefined) => (v === null || v === undefined ? null : toCents(v));

/**
 * Chave de acesso da NFS-e nacional: 50 dígitos = município(7) + ambiente(1) + tipo de inscrição(1: 1 CPF, 2 CNPJ) +
 * inscrição(14) + nº da nota(13) + AAMM(4) + código(9) + DV(1). Limpa espaços e caracteres invisíveis; se o tamanho,
 * o CNPJ embutido ou o número da nota não baterem com o que foi lido, descarta a chave (não se confia nela).
 */
export function conferirChave(
  raw: string | null | undefined, emitenteDoc: string | null, numero: string | null,
  datas: { competencia?: string | null; dataEmissao?: string | null } = {},
): { chave: string | null; aviso: string | null } {
  if (!raw || !raw.trim()) return { chave: null, aviso: null };
  const d = raw.replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\D/g, "");
  if (d.length !== 50) {
    // Erro típico de leitura: zero a mais ou a menos na sequência de zeros do número. Como o cabeçalho (município, tipo,
    // CNPJ) e o final (AAMM, código, DV) são conferidos, o número da nota é refeito a partir do campo lido.
    const num = numero?.replace(/\D/g, "").replace(/^0+/, "");
    const aamm = (v?: string | null) => (v && /^\d{4}-\d{2}/.test(v) ? v.slice(2, 4) + v.slice(5, 7) : null);
    const esperado = [aamm(datas.competencia), aamm(datas.dataEmissao)].filter((x): x is string => !!x);
    if (num && num.length <= 13 && d.length >= 46 && d.length <= 54 && emitenteDoc && d[8] === "2" && d.slice(9, 23) === emitenteDoc && esperado.includes(d.slice(-14, -10))) {
      return { chave: d.slice(0, 23) + num.padStart(13, "0") + d.slice(-14), aviso: `Chave de acesso lida com ${d.length} dígitos: o número da nota foi refeito a partir do campo lido. Confira com o documento.` };
    }
    return { chave: null, aviso: `A chave de acesso foi lida com ${d.length} dígitos (o certo são 50) e foi descartada.` };
  }
  const insc = d[8] === "2" ? d.slice(9, 23) : d[8] === "1" ? d.slice(12, 23) : null;
  if (emitenteDoc && insc && emitenteDoc !== insc) return { chave: null, aviso: "A chave de acesso não confere com o CNPJ do emitente lido e foi descartada." };
  const nNota = d.slice(23, 36).replace(/^0+/, "");
  const num = numero?.replace(/\D/g, "").replace(/^0+/, "");
  if (num && nNota !== num) return { chave: null, aviso: "A chave de acesso não confere com o número da nota lido e foi descartada." };
  return { chave: d, aviso: null };
}

export function dadosDaNota(i: ExtractionInput): NotaLidaDados {
  const emitente = parteNota(i.emitente);
  const numero = i.numero_nfse?.trim() || null;
  const chave = conferirChave(i.chave_acesso, emitente.doc, numero, { competencia: i.competencia, dataEmissao: i.data_emissao });
  return {
    documentoTipo: i.documento_tipo ?? null,
    emitente, tomador: parteNota(i.tomador),
    numero, chaveAcesso: chave.chave, serieDps: i.serie_dps?.trim() || null,
    competencia: i.competencia ?? null, dataEmissao: i.data_emissao ?? null,
    codigoTributacao: i.codigo_servico?.trim() || null, codigoServicoDescricao: i.codigo_servico_descricao?.trim() || null,
    cnae: formatCnae(i.cnae_nota), municipioIncidencia: i.municipio_incidencia?.trim() || null,
    issRetido: i.iss_retido ?? null, issValor: cents(i.iss_valor), aliquota: i.aliquota,
    valorServico: cents(i.valor_servico), valorDeducoes: cents(i.descontos), valorRetencoes: cents(i.valor_retencoes),
    valorLiquido: cents(i.valor_liquido), discriminacao: i.discriminacao?.trim() || null,
    avisosLeitura: chave.aviso ? [chave.aviso] : [],
  };
}
