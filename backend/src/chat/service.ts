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
import { resolveNow } from "../services/clock.js";
import { HttpError } from "../services/errors.js";
import type { ChatRequest, ChatResponse } from "./contract.js";
import { runChatTurn } from "./loop.js";
import { isDocumentRequest, matchScenario } from "./router.js";
import { CHAT_TOOLS } from "./tools/index.js";

const CALL_TIMEOUT_MS = 12_000;
const TURN_TIMEOUT_MS = 30_000;

export class ChatService {
  private readonly http: HttpClient;
  constructor(private readonly deps: {
    config: ConfigService; ledger: LedgerService; profile: ProfileService; settings: SettingsService; runs: RunService;
    /** Injetável nos testes. Sem ele, usa a API da Anthropic. */
    chatModel?: () => ModelClient; http?: HttpClient;
  }) {
    this.http = deps.http ?? createHttpClient();
  }

  async handle(req: ChatRequest): Promise<ChatResponse> {
    if (isDocumentRequest(req)) return this.document(req);
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!this.deps.chatModel && !apiKey) throw new HttpError(503, "CHAT_UNAVAILABLE", "ANTHROPIC_API_KEY ausente");
    const rules = await this.deps.config.loadRules();
    const now = await resolveNow(req.now, this.deps.settings);
    const turn = runChatTurn(req, {
      model: this.deps.chatModel?.() ?? new AnthropicModelClient(apiKey!, { timeoutMs: CALL_TIMEOUT_MS }),
      rules, tools: CHAT_TOOLS, now, http: this.http,
      profile: await this.deps.profile.get(),
      ledger: await this.deps.ledger.snapshot(Number(now.slice(0, 4))),
      turnId: "c_" + randomBytes(4).toString("hex"),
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

  /** Documento: o modelo não decide o caminho, e o texto da resposta é montado pelo código. */
  private async document(req: ChatRequest): Promise<ChatResponse> {
    const texto = req.anexo?.kind === "text" ? `${req.mensagem}\n\n${req.anexo.texto}` : req.mensagem;
    const run = await this.deps.runs.execute({
      mode: "live",
      now: req.now,
      scenarioId: req.anexo ? undefined : matchScenario(req.mensagem),
      input: req.anexo?.kind === "image"
        ? { kind: "image", mediaType: req.anexo.mediaType, base64: req.anexo.base64, caption: req.mensagem }
        : { kind: "text", text: texto },
    });
    const { text, avisos, acoes } = describeRun(run);
    if (run.mode === "replay") avisos.push("Resposta de demonstração gravada: o modo ao vivo não estava disponível.");
    return {
      turnId: "c_" + run.runId.slice(2),
      status: "DOCUMENTO",
      resposta: { texto: text, paragrafos: [], perguntas: [], avisos },
      fatos: [], fontes: [], acoesPropostas: acoes, documento: run, trace: run.trace,
      metrics: { modelCalls: run.metrics.modelCalls, toolCalls: run.metrics.toolCalls, blocks: run.metrics.blocks, fallbacks: 0,
        latencyMs: run.metrics.latencyMs, inputTokens: run.metrics.inputTokens, outputTokens: run.metrics.outputTokens, modelId: "pipeline-documento" },
    };
  }
}

export function describeRun(run: AgentRunResponse) {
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
    text = `Li a notificação e preparei uma minuta de contestação para você revisar.${dias === null ? " Informe a data de ciência para eu calcular o prazo." : dias < 0 ? " Atenção: pelo que li, o prazo já venceu. Procure um contador." : ` Pelo que li, restam ${dias} dias de prazo.`}`;
    avisos.push(d.peticao.instrucoesProtocolo[0], d.peticao.rodape);
  } else if (d?.kind === "ALERTA_VEDACAO") {
    text = `Não preparei a nota. ${d.alerta.motivo}\n\n${d.alerta.alternativas.map((a) => `• ${a}`).join("\n")}`;
    avisos.push("A checagem é por palavras e lista de atividades. Se acha que foi engano, fale com um contador.");
  } else if (d?.kind === "REGISTRO_DESPESA") {
    text = `Entendi como despesa de ${formatBrl(d.despesa.valor)} com ${d.despesa.fornecedorNome}. Nada foi registrado ainda.`;
    acoes.push({ tipo: "CONFIRMAR_REGISTRO", runId: run.runId, rotulo: "Registrar a despesa" });
  } else if (d?.kind === "PLANO_REGULARIZACAO_DAS") {
    text = `Montei uma estimativa para regularizar o DAS: ${formatBrl(d.plano.totalEstimado)}. Leia os avisos antes de pagar.`;
    avisos.push(...d.plano.passos);
  } else if (run.status === "ERROR") {
    text = "Não consegui analisar agora. Tente de novo.";
  } else {
    text = "Não consegui concluir com segurança. Descreva o serviço, o valor e o cliente, ou fale com um contador.";
    if (run.errorMessage && run.errorMessage !== "Revisão humana necessária.") avisos.push(run.errorMessage);
  }
  if (run.possivelDuplicata) avisos.push("Parece que já existe um registro igual (mesmo cliente, valor e data).");
  return { text, avisos, acoes };
}
