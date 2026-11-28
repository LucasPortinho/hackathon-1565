// Um turno do chat: documentos vão ao pipeline (Harness de documentos); o resto, ao loop com ferramentas.
import { randomBytes } from "node:crypto";
import type { AgentRunResponse } from "../contracts/index.js";
import { AnthropicModelClient, type ModelClient } from "../agent/model.js";
import { formatBps, formatBrl } from "../engines/treasury.js";
import { createHttpClient, type HttpClient } from "../integrations/http.js";
import type { ConfigService } from "../services/config.service.js";
import type { LedgerService } from "../services/ledger.service.js";
import type { ProfileService } from "../services/profile.service.js";
import type { RunService } from "../services/run.service.js";
import type { SettingsService } from "../services/settings.service.js";
import type { PendenciasService } from "../services/pendencias.service.js";
import type { CrmService } from "../services/crm.service.js";
import type { UsoIaService } from "../services/uso-ia.service.js";
import { mensagemRecurso, redactRun, type PlanService } from "../services/plan.service.js";
import type { ContaContexto, DocResumo } from "./types.js";
import { resolveNow } from "../services/clock.js";
import { HttpError } from "../services/errors.js";
import type { ChatRequest, ChatResponse } from "./contract.js";
import { runChatTurn } from "./loop.js";
import { isDocumentRequest } from "./router.js";
import { answerDirect, matchDirect } from "./direct.js";
import { looksLikeNotaXml } from "../engines/nota-xml.js";
import { validarArquivo } from "../engines/arquivos.js";
import { lerArquivo, pareceDocumentoFiscal, perguntaSobreArquivo } from "./files.js";
import type { ArquivoChat, DocMeta, DocumentosAcesso } from "./types.js";
import type { AnexoService, DocumentoMeta } from "../services/anexo.service.js";
import { contaNaCota, docParaArquivo } from "./documentos.js";
import { resumoNotaLida } from "../harness/nota-lida.js";
import { CHAT_TOOLS } from "./tools/index.js";

/** O que já foi contado neste pedido (para devolver se o turno falhar). */
interface Contagem {
  pergunta?: import("../services/uso-ia.service.js").ReservaPergunta;
  /** Meses das unidades de cota de arquivos reservadas (arquivo enviado, documentos citados e abertos por ferramenta). */
  meses: string[];
  /** O pedido lê arquivo com IA: conta na cota de arquivos, não na de perguntas. */
  lido: boolean;
  /** Documentos abertos pela ferramenta ler_documento neste turno (pagos agora). */
  lidos: string[];
}

/** Documento da pessoa citado com @, já lido do armazenamento. */
interface DocRef { meta: DocumentoMeta; bytes: Buffer; arquivo: ArquivoChat }

const CALL_TIMEOUT_MS = 12_000;
const TURN_TIMEOUT_MS = 30_000;

export class ChatService {
  private readonly http: HttpClient;
  constructor(private readonly deps: {
    config: ConfigService; ledger: LedgerService; profile: ProfileService; settings: SettingsService; runs: RunService;
    /** Pendências e DAS da conta. Opcional nos testes do loop. */
    pendencias?: PendenciasService;
    /** Clientes cadastrados. Opcional nos testes do loop. */
    crm?: CrmService;
    /** Plano da conta: recursos e cota de arquivos. Sem ele, nada é limitado. */
    plans?: PlanService;
    /** Mede o uso de IA da conta. Sem ele, nada é medido. */
    usoIa?: UsoIaService;
    /** Documentos da conta (aba Documentos): citados com @ e abertos pelas ferramentas. Sem ele, o chat não os acessa. */
    anexos?: AnexoService;
    /** Injetável nos testes. Sem ele, usa a API da Anthropic. */
    chatModel?: () => ModelClient; http?: HttpClient;
  }) {
    this.http = deps.http ?? createHttpClient();
  }

  async handle(req: ChatRequest, userId: string): Promise<ChatResponse> {
    // Arquivo lido no chat (foto, PDF, planilha…) conta na cota mensal do plano. Texto colado e XML de nota, não.
    // A cota é reservada antes da chamada ao modelo (sem corrida) e devolvida se o turno falhar.
    // Pergunta ao assistente conta na cota de perguntas só quando o modelo vai responder (ver `pergunta`).
    // Documento citado com @ vale como arquivo enviado: um só, e roteia igual (nota vai ao pipeline); vários vão ao chat.
    const refs = await this.carregarRefs(req, userId); // 404 se algum não é da pessoa
    const solo = !req.anexo && refs.length === 1 ? refs[0] : undefined;
    const eff: ChatRequest = solo ? { ...req, anexo: anexoDe(solo) } : req;
    const lidos = solo ? (isArquivoLido(eff) ? 1 : 0) : (isArquivoLido(req) ? 1 : 0) + refs.filter((r) => contaNaCota(r.meta.nome)).length;
    const st: Contagem = { meses: [], lido: lidos > 0, lidos: [] };
    try {
      if (lidos) await this.deps.usoIa?.assertCap(userId);
      for (let i = 0; i < lidos && this.deps.plans; i++) st.meses.push(await this.deps.plans.reserveFile(userId));
      const res = await this.route(eff, userId, st, refs, solo);
      return st.lidos.length ? { ...res, documentosLidos: st.lidos } : res;
    } catch (err) {
      await this.devolver(userId, st);
      throw err;
    }
  }

  private async devolver(userId: string, st: Contagem) {
    for (const mes of st.meses) await this.deps.plans?.releaseFile(userId, mes).catch(() => undefined);
    await this.deps.usoIa?.desfazer(st.pergunta).catch(() => undefined);
  }

  /** Documentos citados com @: da pessoa (senão 404) e legíveis (senão 400). */
  private async carregarRefs(req: ChatRequest, userId: string): Promise<DocRef[]> {
    const ids = [...new Set(req.documentos ?? [])];
    if (!ids.length) return [];
    if (!this.deps.anexos) throw new HttpError(503, "DOCS_UNAVAILABLE", "Documentos indisponíveis agora.");
    const out: DocRef[] = [];
    for (const id of ids) {
      const { meta, bytes } = await this.deps.anexos.read(userId, id);
      const a = docParaArquivo(meta, bytes);
      if (!a.ok) throw new HttpError(400, "UNSUPPORTED_FILE", `${meta.titulo}: ${a.erro}`);
      out.push({ meta, bytes, arquivo: a.arquivo });
    }
    return out;
  }

  /** Acesso das ferramentas de documentos, preso à conta. Ler pela primeira vez na conversa gasta uma unidade da cota. */
  private acesso(userId: string, st: Contagem, pagos: Set<string>): DocumentosAcesso | undefined {
    const anexos = this.deps.anexos;
    if (!anexos) return undefined;
    const meta = (m: DocumentoMeta): DocMeta => m;
    return {
      listar: async ({ busca, categoria }) => (await anexos.search(userId, { busca, categoria, limit: 10 })).map(meta),
      ler: async (id) => {
        let lido;
        try { lido = await anexos.read(userId, id); } catch (err) {
          if (err instanceof HttpError && err.status === 404) return { ok: false as const, erro: "Documento não encontrado. Use listar_documentos para ver os ids." };
          throw err;
        }
        const a = docParaArquivo(lido.meta, lido.bytes);
        if (!a.ok) return { ok: false as const, erro: a.erro };
        if (contaNaCota(lido.meta.nome) && !pagos.has(id)) {
          pagos.add(id); // antes do await: duas leituras do mesmo documento no mesmo passo gastam uma unidade só
          try {
            const mes = await this.deps.plans?.reserveFile(userId);
            if (mes) st.meses.push(mes);
            st.lidos.push(id);
          } catch (err) {
            pagos.delete(id);
            if (err instanceof HttpError && err.status === 402) return { ok: false as const, erro: err.message, limite: true };
            throw err;
          }
        }
        return { ok: true as const, meta: meta(lido.meta), arquivo: a.arquivo };
      },
    };
  }

  /**
   * Conta UMA pergunta na cota do plano, só quando o modelo vai de fato ser chamado. Respostas só de código (consultas
   * de DAS, teto, alertas...) e a leitura de XML não chamam isto. Leitura de arquivo conta na cota de arquivos, não aqui.
   * 402 PLAN_LIMIT se a cota, a janela semanal ou o teto diário acabou.
   */
  private async pergunta(req: ChatRequest, userId: string, fonte: "chat" | "documento", st: Contagem): Promise<void> {
    if (st.lido || st.pergunta) return;
    st.pergunta = (await this.deps.usoIa?.countQuestion(userId, fonte)) ?? undefined;
  }

  private async route(req: ChatRequest, userId: string, st: Contagem, refs: DocRef[], solo?: DocRef): Promise<ChatResponse> {
    const rota = routeAttachment(req);
    if (rota.tipo === "DOCUMENTO") return this.document(rota.req, userId, st);
    if (rota.tipo === "PERGUNTA_SEM_ARQUIVO" && !refs.length && isDocumentRequest(req)) return this.document(req, userId, st);
    // Documento citado sozinho: o roteador já o tratou como anexo; no chat ele entra com o cabeçalho e a fonte DOC_<id>.
    const arquivo = !solo && rota.tipo === "PERGUNTA_COM_ARQUIVO" ? rota.arquivo : undefined;
    // Pergunta direta (DAS, teto, quem deve, Selic, pendências): o código responde, sem modelo e SEM contar na cota.
    // Fica antes de `this.pergunta` (a contagem) e da chave da API: nada aqui chama o ModelClient.
    if (!arquivo && !req.anexo && !refs.length) {
      const direta = await this.direta(req, userId);
      if (direta) return direta;
    }
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!this.deps.chatModel && !apiKey) throw new HttpError(503, "CHAT_UNAVAILABLE", "ANTHROPIC_API_KEY ausente");
    await this.pergunta(req, userId, "chat", st);
    const rules = await this.deps.config.loadRules();
    const now = await resolveNow(req.now, this.deps.settings);
    const turnId = "c_" + randomBytes(4).toString("hex");
    const base = this.deps.chatModel?.() ?? new AnthropicModelClient(apiKey!, { timeoutMs: CALL_TIMEOUT_MS });
    const turn = runChatTurn(req, {
      model: this.deps.usoIa ? this.deps.usoIa.wrap(base, { userId, fonte: "chat", refId: turnId }) : base,
      rules, tools: CHAT_TOOLS, now, http: this.http,
      profile: await this.deps.profile.get(userId),
      ledger: await this.deps.ledger.snapshot(userId, Number(now.slice(0, 4))),
      conta: await this.conta(userId, now),
      plano: await this.deps.plans?.features(userId),
      clientes: await this.deps.crm?.cadastros(userId).catch((err) => { console.error("chat clientes:", err instanceof Error ? err.message : err); return undefined; }),
      arquivo,
      documentos: refs.map((r) => r.arquivo),
      acessoDocumentos: this.acesso(userId, st, await this.jaPagos(req, userId, refs)),
      turnId,
    });
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([turn, new Promise<never>((_r, reject) => { timer = setTimeout(() => reject(new HttpError(502, "LIVE_FAILED", "O assistente demorou demais. Tente de novo.")), TURN_TIMEOUT_MS); })]);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error("chat:", err instanceof Error ? err.message : err);
      throw new HttpError(502, "LIVE_FAILED", "Não consegui falar com o assistente agora. Tente de novo.");
    } finally {
      clearTimeout(timer);
    }
  }

  /** Documentos já pagos na cota desta conversa, mais os citados agora (que acabaram de ser contados). */
  private async jaPagos(req: ChatRequest, userId: string, refs: DocRef[]): Promise<Set<string>> {
    const pagos = (await this.deps.anexos?.jaPagos(userId, req.conversationId).catch(() => undefined)) ?? new Set<string>();
    for (const r of refs) pagos.add(r.meta.id);
    return pagos;
  }

  /** Resposta montada só pelo código (chat/direct.ts), ou null se a pergunta não é direta ou o código não dá conta. */
  private async direta(req: ChatRequest, userId: string): Promise<ChatResponse | null> {
    const intent = matchDirect(req.mensagem);
    if (!intent) return null;
    try {
      const now = await resolveNow(req.now, this.deps.settings);
      return await answerDirect(intent, req.mensagem, {
        rules: await this.deps.config.loadRules(), now, http: this.http, turnId: "c_" + randomBytes(4).toString("hex"),
        profile: await this.deps.profile.get(userId),
        ledger: await this.deps.ledger.snapshot(userId, Number(now.slice(0, 4))),
        conta: await this.conta(userId, now),
        plano: await this.deps.plans?.features(userId),
        clientes: await this.deps.crm?.cadastros(userId).catch(() => undefined),
      });
    } catch (err) {
      console.error("chat direto:", err instanceof Error ? err.message : err);
      return null; // qualquer falha: o modelo responde, como antes
    }
  }

  /** DAS, pendências e documentos já analisados, para as ferramentas da conta. Falha aqui não derruba o turno. */
  private async conta(userId: string, now: string): Promise<ContaContexto | undefined> {
    const p = this.deps.pendencias;
    if (!p) return undefined;
    try {
      const [das, alertas, runs] = await Promise.all([p.das(userId, now), p.alertas(userId, now), this.deps.runs.list(userId, 30)]);
      return { das, alertas, documentos: runs.map(docResumo).filter((d): d is DocResumo => !!d) };
    } catch (err) {
      console.error("chat conta:", err instanceof Error ? err.message : err);
      return undefined;
    }
  }

  /** Documento: o modelo não decide o caminho, e o texto da resposta é montado pelo código. */
  private async document(req: ChatRequest, userId: string, st: Contagem): Promise<ChatResponse> {
    const a = req.anexo;
    const xml = a?.kind === "xml" ? a.texto : a?.kind === "text" && looksLikeNotaXml(a.texto) ? a.texto : null;
    const texto = a?.kind === "text" ? `${req.mensagem}\n\n${a.texto}` : req.mensagem;
    if (xml === null) await this.pergunta(req, userId, "documento", st); // XML é lido por código: não conta
    const run = xml !== null
      ? await this.deps.runs.importXml(userId, xml, { now: req.now })
      : await this.deps.runs.execute({
        userId,
        now: req.now,
        input: a?.kind === "image" ? { kind: "image", mediaType: a.mediaType, base64: a.base64, caption: req.mensagem }
          : a?.kind === "pdf" ? { kind: "pdf", base64: a.base64, caption: req.mensagem }
          : { kind: "text", text: texto },
      });
    const plano = await this.deps.plans?.features(userId);
    const { text, avisos, acoes } = describeRun(run, plano);
    return {
      turnId: "c_" + run.runId.slice(2),
      status: "DOCUMENTO",
      resposta: { texto: text, paragrafos: [], perguntas: [], avisos },
      fatos: [], fontes: [], acoesPropostas: acoes, documento: redactRun(run, plano), trace: run.trace,
      metrics: { modelCalls: run.metrics.modelCalls, toolCalls: run.metrics.toolCalls, blocks: run.metrics.blocks, fallbacks: 0,
        latencyMs: run.metrics.latencyMs, inputTokens: run.metrics.inputTokens, outputTokens: run.metrics.outputTokens, modelId: "pipeline-documento" },
    };
  }
}

export function describeRun(run: AgentRunResponse, plano?: { minutas: boolean }) {
  const avisos: string[] = [];
  const acoes: ChatResponse["acoesPropostas"] = [];
  const d = run.deliverable;
  let text: string;
  if (d?.kind === "ESPELHO_NFSE") {
    const delta = run.ledgerDelta!;
    text = `Preparei o espelho da NFS-e de ${formatBrl(d.espelho.valorServico)} para ${d.espelho.tomador.nome}. Confira os dados antes de usar.\n\nNada foi registrado ainda. Se você confirmar, seu uso do teto vai de ${formatBps(delta.limitBefore.pctBps)} para ${formatBps(delta.limitAfter.pctBps)}.`;
    acoes.push({ tipo: "CONFIRMAR_REGISTRO", runId: run.runId, rotulo: "Registrar no meu faturamento" });
  } else if (d?.kind === "PETICAO_ADMINISTRATIVA") {
    const dias = d.peticao.prazo.diasRestantes;
    const minuta = !plano || plano.minutas;
    text = `${minuta ? "Li a notificação e preparei uma minuta de contestação para você revisar." : "Li a notificação."}${dias === null ? " Informe a data de ciência para eu calcular o prazo." : dias < 0 ? " Atenção: pelo que li, o prazo já venceu. Procure um contador." : ` Pelo que li, restam ${dias} dias de prazo.`}`;
    if (minuta) avisos.push(d.peticao.instrucoesProtocolo[0], d.peticao.rodape);
    else avisos.push(mensagemRecurso("minutas"));
  } else if (d?.kind === "ALERTA_VEDACAO") {
    text = `Não preparei a nota. ${d.alerta.motivo}\n\n${d.alerta.alternativas.map((a) => `• ${a}`).join("\n")}`;
    avisos.push("A checagem é por palavras e lista de atividades. Se acha que foi engano, fale com um contador.");
  } else if (d?.kind === "REGISTRO_DESPESA") {
    text = `Entendi como despesa de ${formatBrl(d.despesa.valor)} com ${d.despesa.fornecedorNome}. Nada foi registrado ainda.`;
    acoes.push({ tipo: "CONFIRMAR_REGISTRO", runId: run.runId, rotulo: "Registrar a despesa" });
  } else if (d?.kind === "NOTA_LIDA") {
    text = resumoNotaLida(d.lida);
    acoes.push(...d.lida.acoes); // os avisos aparecem no cartão da nota
  } else if (d?.kind === "NOTA_IMPORTADA") {
    const delta = run.ledgerDelta!;
    const nota = `a nota${d.numero ? ` nº ${d.numero}` : ""} de ${formatBrl(d.valor)} ${d.papel === "RECEITA" ? "para" : "de"} ${d.contraparte.nome}`;
    text = d.papel === "RECEITA"
      ? `Li ${nota} direto do XML, sem interpretação. Nada foi registrado ainda. Se você confirmar, seu uso do teto vai de ${formatBps(delta.limitBefore.pctBps)} para ${formatBps(delta.limitAfter.pctBps)}.`
      : `Li ${nota} direto do XML: é uma compra sua. Nada foi registrado ainda.`;
    acoes.push({ tipo: "CONFIRMAR_REGISTRO", runId: run.runId, rotulo: d.papel === "RECEITA" ? "Registrar no meu faturamento" : "Registrar a despesa" });
  } else if (d?.kind === "PLANO_REGULARIZACAO_DAS") {
    text = `Montei uma estimativa para regularizar o DAS: ${formatBrl(d.plano.totalEstimado)}. Leia os avisos antes de pagar.`;
    avisos.push(...d.plano.passos);
  } else if (run.status === "ERROR") {
    text = "Não consegui analisar agora. Tente de novo.";
  } else {
    // O modelo costuma explicar o motivo no plano: melhor que a frase genérica.
    const plano = [...run.trace].reverse().find((e) => e.type === "AGENT_PLAN" && e.message.length > 40 && e.message.length <= 700)?.message;
    text = plano ?? "Não consegui concluir com segurança. Descreva o serviço, o valor e o cliente, ou fale com um contador.";
    if (run.errorMessage && run.errorMessage !== "Revisão humana necessária.") avisos.push(run.errorMessage);
  }
  if (run.possivelDuplicata) avisos.push("Parece que já existe um registro igual (mesmo cliente, valor e data).");
  return { text, avisos, acoes };
}

/** Resumo de uma análise, montado pelo código (o modelo só o insere com {{k:ID}}). */
export function docResumo(r: { id: string; createdAt: Date; status: string; confirmedAt: Date | null; deliverable: AgentRunResponse["deliverable"] }): DocResumo | null {
  const d = r.deliverable;
  if (!d) return null;
  const data = r.createdAt.toISOString().slice(0, 10);
  const quando = `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`;
  const reg = r.confirmedAt ? "registrado" : "não registrado";
  const resumo =
    d.kind === "ESPELHO_NFSE" ? `Espelho de nota de ${formatBrl(d.espelho.valorServico)} para ${d.espelho.tomador.nome}, enviado em ${quando} (${reg}).`
    : d.kind === "NOTA_IMPORTADA" ? `XML da nota${d.numero ? ` nº ${d.numero}` : ""} de ${formatBrl(d.valor)} ${d.papel === "RECEITA" ? "para" : "de"} ${d.contraparte.nome}, enviado em ${quando} (${reg}).`
    : d.kind === "REGISTRO_DESPESA" ? `Despesa de ${formatBrl(d.despesa.valor)} com ${d.despesa.fornecedorNome}, enviada em ${quando} (${reg}).`
    : d.kind === "PETICAO_ADMINISTRATIVA" ? `Notificação ${d.peticao.numeroAuto ?? "sem número"}${d.peticao.valorContestado ? ` de ${formatBrl(d.peticao.valorContestado)}` : ""}, enviada em ${quando}. Minuta de contestação pronta${d.peticao.prazo.dataLimite ? `, prazo até ${d.peticao.prazo.dataLimite.split("-").reverse().join("/")}` : ""}.`
    : d.kind === "PLANO_REGULARIZACAO_DAS" ? `Cobrança de DAS em atraso, enviada em ${quando}. Estimativa de ${formatBrl(d.plano.totalEstimado)}.`
    : d.kind === "NOTA_LIDA" ? `Nota lida de ${d.lida.valor !== null ? formatBrl(d.lida.valor) : "valor não lido"}, de ${d.lida.nota.emitente.nome ?? "emitente não lido"} para ${d.lida.nota.tomador.nome ?? "tomador não lido"}, enviada em ${quando} (${d.lida.papel === "DE_TERCEIROS" ? "nota de terceiros, " : ""}${reg}).`
    : d.kind === "ALERTA_VEDACAO" ? `Pedido de nota bloqueado por atividade vedada ao MEI, em ${quando}.`
    : null;
  return resumo ? { runId: r.id, data, tipo: d.kind, status: r.status, confirmado: !!r.confirmedAt, resumo } : null;
}

type Rota =
  | { tipo: "DOCUMENTO"; req: ChatRequest }
  | { tipo: "PERGUNTA_COM_ARQUIVO"; arquivo: ArquivoChat }
  | { tipo: "PERGUNTA_SEM_ARQUIVO" };

const semAcento = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Para onde vai a mensagem com anexo. Nota fiscal em XML, e documento fiscal sem pergunta, vão ao pipeline (que lê,
 * confere e propõe registro). Pergunta sobre o arquivo, ou arquivo que não é fiscal, vai ao chat, com o arquivo como dado.
 * Arquivos são validados aqui (tipo real, tamanho, páginas), antes de qualquer chamada ao modelo.
 */
export function routeAttachment(req: ChatRequest): Rota {
  const a = req.anexo;
  if (!a) return { tipo: "PERGUNTA_SEM_ARQUIVO" };
  const pergunta = perguntaSobreArquivo(req.mensagem);
  if (a.kind === "xml") return { tipo: "DOCUMENTO", req };
  // Texto colado: como antes, vai ao pipeline, a não ser que seja uma pergunta sobre ele (e não um XML de nota).
  if (a.kind === "text") return looksLikeNotaXml(a.texto) || !pergunta
    ? { tipo: "DOCUMENTO", req }
    : { tipo: "PERGUNTA_COM_ARQUIVO", arquivo: { kind: "texto", nome: "texto colado", formato: "TEXTO", texto: a.texto, truncado: false } };
  if (a.kind === "image" || a.kind === "pdf") {
    if (!pergunta) return { tipo: "DOCUMENTO", req };
    const v = validarArquivo(a.base64, a.kind === "pdf" ? "pdf" : "imagem");
    if (!v.ok) throw new HttpError(400, "UNSUPPORTED_FILE", v.erro);
    const nome = a.nome ?? (a.kind === "pdf" ? "documento.pdf" : "foto");
    return { tipo: "PERGUNTA_COM_ARQUIVO", arquivo: a.kind === "pdf" ? { kind: "pdf", nome, base64: a.base64 } : { kind: "image", nome, base64: a.base64, mediaType: a.mediaType } };
  }
  // Arquivo genérico: o texto sai aqui. XML de nota e texto fiscal sem pergunta vão ao pipeline.
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(a.base64)) throw new HttpError(400, "UNSUPPORTED_FILE", "Arquivo corrompido (base64 inválido).");
  const buf = Buffer.from(a.base64, "base64");
  // 3 MB: em base64 ~4 MB, abaixo do limite de ~4,5 MB por pedido da Vercel.
  if (buf.length > 3_000_000) throw new HttpError(400, "UNSUPPORTED_FILE", "Arquivo grande demais: o limite é 3 MB.");
  if (/\.pdf$/i.test(a.nome)) return routeAttachment({ ...req, anexo: { kind: "pdf", base64: a.base64, nome: a.nome } });
  if (/\.(jpe?g|png)$/i.test(a.nome)) {
    const mediaType = /\.png$/i.test(a.nome) ? "image/png" : "image/jpeg";
    return routeAttachment({ ...req, anexo: { kind: "image", mediaType, base64: a.base64, nome: a.nome } });
  }
  const lido = lerArquivo(a.nome, buf);
  if (!lido.ok) throw new HttpError(400, "UNSUPPORTED_FILE", lido.erro);
  if (lido.formato === "XML" && looksLikeNotaXml(lido.texto)) return { tipo: "DOCUMENTO", req: { ...req, anexo: { kind: "xml", texto: lido.texto } } };
  // Pediu para registrar/importar a nota, mas o XML não é de nota fiscal: resposta clara, sem turno do modelo.
  if (lido.formato === "XML" && !pergunta && /regist|lanc|import|nota|nfs|fiscal/.test(semAcento(req.mensagem))) {
    throw new HttpError(400, "UNSUPPORTED_FILE", `Não reconheci "${a.nome}" como XML de nota fiscal (NFS-e ou NF-e). O arquivo pode estar corrompido ou não ser uma nota. Baixe o XML de novo e envie outra vez.`);
  }
  if (!pergunta && pareceDocumentoFiscal(lido.texto)) return { tipo: "DOCUMENTO", req: { ...req, anexo: { kind: "text", texto: lido.texto.slice(0, 6000) } } };
  return { tipo: "PERGUNTA_COM_ARQUIVO", arquivo: { kind: "texto", nome: a.nome, formato: lido.formato, texto: lido.texto, truncado: lido.truncado } };
}

/** Pedido que faz o Emprio ler um arquivo (conta na cota mensal). Texto colado e XML de nota (lido sem IA) não contam. */
export function isArquivoLido(req: Pick<ChatRequest, "anexo">): boolean {
  const a = req.anexo;
  if (!a) return false;
  if (a.kind === "image" || a.kind === "pdf") return true;
  return a.kind === "file" && !/\.xml$/i.test(a.nome);
}

/** O documento citado, como se a pessoa o tivesse anexado: o mesmo roteador decide o caminho. */
function anexoDe(r: DocRef): NonNullable<ChatRequest["anexo"]> {
  const base64 = r.bytes.toString("base64");
  const { nome, mime } = r.meta;
  if (mime === "image/jpeg" || mime === "image/png") return { kind: "image", mediaType: mime, base64, nome };
  if (mime === "application/pdf") return { kind: "pdf", base64, nome };
  return { kind: "file", nome, base64 };
}
