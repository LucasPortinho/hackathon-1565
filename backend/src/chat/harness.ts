// Guards da resposta do chat (PLANO-FASE-2 §4). Puro: recebe a resposta proposta e as evidências do turno.
// O que NÃO é coberto: uma afirmação qualitativa falsa, sem número, que cite uma fonte verdadeira.
import { z } from "zod";
import type { GuardName, ISODate } from "../contracts/index.js";
import { validateCpf } from "../harness/validators.js";
import { PLACEHOLDER, refExists, type Evidence } from "./render.js";
import type { Intent } from "./router.js";

export const responderSchema = z.object({
  escopo: z.enum(["MEI_RIO", "FORA_DO_ESCOPO", "PRECISA_DADOS"]),
  paragrafos: z.array(z.object({ texto: z.string().min(1).max(900), evidencias: z.array(z.string()).default([]) })).max(6),
  perguntas_ao_usuario: z.array(z.string().max(300)).max(3).default([]),
  acoes_propostas: z.array(z.object({ tipo: z.literal("CONFIRMAR_REGISTRO"), runId: z.string() })).max(2).default([]),
});
export type Responder = z.infer<typeof responderSchema>;

export interface Violation { guard: GuardName; code: string; message: string; feedback: string }
const v = (guard: GuardName, code: string, message: string, feedback: string): Violation => ({ guard, code, message, feedback });

const NUMBER_WORDS = /(?<![a-zà-ú])(mil|milh[ãa]o|milh[õo]es|cem|cento|duzent[oa]s|trezent[oa]s|quatrocent[oa]s|quinhent[oa]s|seiscent[oa]s|setecent[oa]s|oitocent[oa]s|novecent[oa]s|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|por cento|dobro|triplo|metade)(?![a-zà-ú])/i;
const CITATION = /(?<![a-zà-ú])(lei(\s+complementar)?|lc|decreto|resolu[çc][ãa]o|portaria|art\.?|artigo|s[úu]mula)\s*(n[º°.o]*\s*)?\d|§/i;
const CITATION_BEFORE_REF = /(?<![a-zà-ú])(lei(\s+complementar)?|lc|decreto|resolu[çc][ãa]o|portaria|art\.?|artigo)\s*(n[º°.o]*\s*)?\{\{\s*f:/i;
const DONE_VERBS = /(?<![a-zà-ú])(registrei|emiti|enviei|mandei|paguei|protocolei|cadastrei|salvei|lancei|anotei|gerei|agendei|cancelei|confirmei|transmiti|criei|excluí|apaguei|removi|editei|alterei|atualizei|corrigi)(?![a-zà-ú])/gi;
const DONE_PASSIVE = /(nota|nfs-e|pedido|pagamento|guia|cobran[çc]a|mensagem|peti[çc][ãa]o|despesa|receita)[^.!?]{0,40}?(?<!ainda n[ãa]o )(?<!n[ãa]o )(foi|foram|j[áa] est[áa]|est[áa] sendo)\s+(emitid|enviad|registrad|pag[oa]|protocolad|lan[çc]ad|cadastrad)/i;

/** "é MEI", "não é de um MEI", "é optante pelo MEI", "está enquadrada como MEI", "se trata de um MEI". */
const MEI_VERDICT = /(?<![a-zà-ú])(é|eh|está|se trata)\s+((de|um|uma|optante|enquadrad[oa]|registrad[oa]|como|pelo|do|no)\s+){0,4}mei(?![a-zà-ú])/i;

function claimsAction(text: string): string | null {
  for (const m of text.matchAll(DONE_VERBS)) {
    const antes = text.slice(Math.max(0, m.index - 18), m.index);
    if (!/(n[ãa]o|nunca|nem)\s+(\S+\s+)?$/i.test(antes)) return m[0];
  }
  return text.match(DONE_PASSIVE)?.[0] ?? null;
}

export interface CheckContext {
  evidence: Evidence;
  intents: Intent[];
  toolsCalled: Set<string>;
  availableTools: Set<string>;
  pendingRunIds: Set<string>;
  now: ISODate;
  /** Cumprimento sem pedido: dispensa só a exigência de evidência por parágrafo. */
  smallTalk?: boolean;
  /** Números que aparecem literalmente no arquivo enviado: repeti-los não é inventar. */
  numerosPermitidos?: Set<string>;
}

export function checkResponder(r: Responder, c: CheckContext): Violation[] {
  const out: Violation[] = [];
  if (r.escopo === "FORA_DO_ESCOPO") {
    // G6: o que o roteador reconhece como assunto do MEI não pode ser descartado.
    return c.intents.length ? [v("ResponseSchema", "IN_SCOPE", "Assunto do MEI tratado como fora do escopo",
      "Essa pergunta é sobre o MEI ou o negócio da pessoa. Consulte as ferramentas e responda com escopo MEI_RIO.")] : out; // o texto do modelo é descartado
  }

  // G4: a intenção exige consulta, mesmo que o modelo só queira pedir dados.
  for (const intent of c.intents) {
    const possiveis = intent.exige.filter((t) => c.availableTools.has(t));
    if (possiveis.length && !possiveis.some((t) => c.toolsCalled.has(t))) {
      out.push(v("IntentCoverage", "INTENT_NOT_COVERED", `Faltou consultar: ${intent.nome}`,
        `Antes de responder, chame uma destas ferramentas: ${possiveis.join(", ")}.`));
    }
  }

  const anos = new Set<string>([c.now.slice(0, 4)]);
  for (const f of c.evidence.facts.values()) {
    if (f.ano) anos.add(String(f.ano));
    if (f.tipo === "DATA") anos.add(String(f.valor).slice(0, 4));
  }
  for (const s of c.evidence.sources.values()) anos.add(s.vigencia.inicio.slice(0, 4));

  if (!r.paragrafos.length && !r.perguntas_ao_usuario.length) {
    out.push(v("ResponseSchema", "EMPTY", "Resposta vazia", "Escreva ao menos um parágrafo ou uma pergunta."));
  }
  const textos = [...r.paragrafos.map((p) => p.texto), ...r.perguntas_ao_usuario];
  for (const texto of textos) {
    for (const m of texto.matchAll(PLACEHOLDER)) {
      if (!refExists(c.evidence, m[1], m[2])) {
        out.push(v("EvidenceRequired", "UNKNOWN_REF", `Referência inexistente: ${m[2]}`, `{{${m[1]}:${m[2]}}} não existe. Use só ids devolvidos pelas ferramentas.`));
      }
    }
    if (CITATION_BEFORE_REF.test(texto)) {
      out.push(v("CitationGrounding", "CITATION_LITERAL", "Citação montada à mão", "Não monte citações. Use {{s:ID}} de uma fonte consultada."));
    }
    const limpo = texto.replace(PLACEHOLDER, " ");
    const citacao = limpo.match(CITATION);
    if (citacao) out.push(v("CitationGrounding", "CITATION_LITERAL", `Citação digitada: ${citacao[0]}`, `Não escreva "${citacao[0]}". Cite apenas com {{s:ID}}.`));
    const digitos = (limpo.match(/\d+(?:[.,/]\d+)*/g) ?? []).filter((d) => !anos.has(d) && !c.numerosPermitidos?.has(d));
    if (digitos.length) {
      out.push(v("NumericGrounding", "NUMBER_LITERAL", `Número digitado: ${digitos.slice(0, 3).join(", ")}`,
        `Não digite números (${digitos.slice(0, 3).join(", ")}). Use {{f:ID}} de um fato consultado ou {{k:ID}}. Se não houver fato, retire a afirmação.`));
    }
    const extenso = limpo.match(NUMBER_WORDS);
    if (extenso) out.push(v("NumericGrounding", "NUMBER_WORD", `Número por extenso: ${extenso[0]}`, `Não escreva "${extenso[0]}". Use {{f:ID}} ou retire a afirmação.`));
    const acao = claimsAction(limpo);
    if (acao) out.push(v("ActionClaim", "ACTION_CLAIM", `Afirmou ação não realizada: ${acao}`, `Você não executa ações. Reescreva sem "${acao}". Nada é registrado, enviado ou pago pelo chat.`));
  }
  if (r.escopo === "MEI_RIO" && !c.smallTalk) {
    for (const p of r.paragrafos) {
      const ids = [...p.evidencias, ...[...p.texto.matchAll(PLACEHOLDER)].map((m) => m[2])];
      const valid = ids.filter((id) => c.evidence.facts.has(id) || c.evidence.sources.has(id) || c.evidence.canonicos.has(id));
      if (!valid.length && !p.texto.trim().endsWith("?")) {
        out.push(v("EvidenceRequired", "NO_EVIDENCE", "Parágrafo sem evidência",
          "Todo parágrafo precisa listar em evidencias os ids (fato, fonte ou trecho) que o sustentam. Consulte uma ferramenta ou retire a afirmação."));
      }
    }
  }
  // G14: se a fonte não informa se é MEI, o texto não pode concluir.
  const meiIndisponivel = [...c.evidence.facts.values()].some((f) => /mei/i.test(f.rotulo) && /indispon/i.test(String(f.valor)));
  if (meiIndisponivel) {
    for (const texto of textos) {
      for (const frase of texto.replace(PLACEHOLDER, " ").split(/(?<=[.!?;])\s+/)) {
        if (MEI_VERDICT.test(frase) &&
            // Frases de dúvida passam ("não dá para confirmar se é MEI"). Palavras inteiras: "Esse" não é "se".
            !/(?<![a-zà-ú])(confirmar se|confirme se|saber se|verificar se|dizer se|informa se|indispon[íi]vel|n[ãa]o (d[áa]|foi poss[íi]vel|consegui|informa|sei))(?![a-zà-ú])/i.test(frase)) {
          out.push(v("EvidenceRequired", "UNAVAILABLE_AS_FACT", "Concluiu sobre dado indisponível",
            "A base não informa se é MEI. Não diga que é nem que não é: diga que não foi possível confirmar."));
        }
      }
    }
  }
  for (const a of r.acoes_propostas) {
    if (!c.pendingRunIds.has(a.runId)) out.push(v("ActionClaim", "UNKNOWN_ACTION", "Ação proposta inexistente", "Deixe acoes_propostas vazio: não há análise pendente com esse runId."));
  }
  return out;
}

/** G10: CPF válido nunca sai por extenso. */
export function maskCpf(text: string): string {
  return text.replace(/(?<!\d)(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})(?!\d)/g, (m, a, b, c, d) => (validateCpf(a + b + c + d) ? `***.${b}.${c}-**` : m));
}
