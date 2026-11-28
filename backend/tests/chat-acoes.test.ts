// Chat que propõe ações (SPEC Parte II, CA-ACT-2), pendências e documentos anteriores (CA-INT-2, CA-DOC-6).
// Modelo roteirizado, ferramentas reais. Nenhuma ação é executada pelo chat: só vira botão.
import { describe, expect, it } from "vitest";
import type { AnthropicMessageLike } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { runChatTurn } from "../src/chat/loop.js";
import { detectIntents } from "../src/chat/router.js";
import { CHAT_TOOLS } from "../src/chat/tools/index.js";
import { buscarDocumentos, consultarRegistros, prepararAcao, verPendencias } from "../src/chat/tools/conta.js";
import type { ChatToolContext, ContaContexto } from "../src/chat/types.js";
import { docResumo } from "../src/chat/service.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { createHttpClient } from "../src/integrations/http.js";
import { situacaoDas } from "../src/engines/das.js";
import { computeAlertas } from "../src/engines/alertas.js";
import { computeLimitStatus } from "../src/engines/treasury.js";
import { aggregateClients } from "../src/engines/crm.js";

const NOW = "2026-11-28";
const rules = defaultRules();
const ledger = buildDemoLedger();
const das = situacaoDas({ ano: 2026, now: NOW, dataAbertura: DEMO_PROFILE.dataAbertura, valor: 8605,
  pagos: ["01", "02", "03", "04", "05", "06", "07", "08", "09"].map((m) => ({ competencia: `2026-${m}`, pagoEm: "2026-10-01" })) });
const limite = computeLimitStatus({ acumulado: 6_400_000, ano: 2026, dataAbertura: DEMO_PROFILE.dataAbertura, now: NOW, params: rules.params });
const conta: ContaContexto = {
  das,
  alertas: computeAlertas({ now: NOW, limite, das, clientes: aggregateClients(ledger.notas, NOW), prazos: [], dispensados: new Set() }),
  documentos: [docResumo({ id: "r_iss", createdAt: new Date("2026-11-20T12:00:00Z"), status: "COMPLETED", confirmedAt: null,
    deliverable: { kind: "PETICAO_ADMINISTRATIVA", textoCopiavel: "", peticao: { numeroAuto: "2026/004417", valorContestado: 110_400, prazo: { dataCiencia: "2026-11-10", dataLimite: "2026-12-10", diasRestantes: 12 } } } as never })!],
};
const ctx: ChatToolContext = { now: NOW, profile: DEMO_PROFILE, ledger, rules, http: createHttpClient(async () => { throw new Error("sem rede"); }), conta };

const sp = (t: string) => t.replace(/\s/g, " ");
let n = 0;
const use = (name: string, input: unknown): AnthropicMessageLike => ({ content: [{ type: "tool_use", id: `a${++n}`, name, input }], stop_reason: "tool_use" });
const responder = (texto: string, evidencias: string[]) => use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto, evidencias }], perguntas_ao_usuario: [], acoes_propostas: [] });
const turn = (mensagem: string, script: AnthropicMessageLike[]) => runChatTurn({ mensagem }, {
  model: new ReplayModelClient(script), rules, tools: CHAT_TOOLS, now: NOW, profile: DEMO_PROFILE, ledger, http: ctx.http, conta,
});

describe("ferramentas da conta", () => {
  it("preparar_acao valida o alvo e nunca executa", async () => {
    const paga = await prepararAcao.run({ tipo: "MARCAR_NOTA_PAGA", id: "s11" }, ctx);
    expect(paga.acao).toEqual({ tipo: "MARCAR_NOTA_PAGA", notaId: "s11", rotulo: "Marcar a nota de R$ 4.300,00 de Academia Movimento Flamengo Ltda (28/10/2026) como paga" });
    expect(ledger.notas.find((x) => x.id === "s11")!.pago).toBe(false);
    expect((await prepararAcao.run({ tipo: "MARCAR_NOTA_PAGA", id: "s01" }, ctx)).ok).toBe(false); // já paga
    expect((await prepararAcao.run({ tipo: "MARCAR_NOTA_PAGA", id: "nao-existe" }, ctx)).ok).toBe(false);
    expect((await prepararAcao.run({ tipo: "MARCAR_DAS_PAGO", competencia: "2026-10" }, ctx)).acao).toMatchObject({ tipo: "MARCAR_DAS_PAGO", competencia: "2026-10" });
    expect((await prepararAcao.run({ tipo: "MARCAR_DAS_PAGO", competencia: "2026-09" }, ctx)).ok).toBe(false); // já pago
    expect((await prepararAcao.run({ tipo: "MARCAR_DAS_PAGO", competencia: "2026-12" }, ctx)).ok).toBe(false); // futuro
    expect((await prepararAcao.run({ tipo: "EXCLUIR_NOTA", id: "s02" }, ctx)).acao).toMatchObject({ tipo: "EXCLUIR_REGISTRO", registro: "nota", id: "s02" });
  });

  it("consultar_registros filtra por cliente e em aberto, com ids", async () => {
    const r = await consultarRegistros.run({ tipo: "notas", cliente: "academia", so_em_aberto: true }, ctx);
    expect(r.dados.notas).toEqual([{ id: "s11", cliente: "Academia Movimento Flamengo Ltda", pago: false }]);
    expect(r.facts.find((f) => f.rotulo === "Soma das notas encontradas")?.valor).toBe(430_000);
  });

  it("ver_pendencias e buscar_documentos entregam trechos montados pelo código", async () => {
    const p = await verPendencias.run({}, ctx);
    expect(p.canonicos?.[0].texto).toMatch(/^DAS de outubro em atraso\./);
    const d = await buscarDocumentos.run({ consulta: "notificação" }, ctx);
    expect(sp(d.canonicos![0].texto)).toBe("Notificação 2026/004417 de R$ 1.104,00, enviada em 20/11/2026. Minuta de contestação pronta, prazo até 10/12/2026.");
    expect((await verPendencias.run({}, { ...ctx, conta: undefined })).ok).toBe(false);
  });
});

describe("loop: a ação vira botão, o texto não pode dizer que fez", () => {
  it("'a Academia me pagou' → consulta, propõe marcar como paga, responde com o botão", async () => {
    expect(detectIntents("a Academia me pagou a nota de outubro").map((i) => i.nome)).toContain("ACAO");
    const res = await turn("a Academia me pagou a nota de outubro", [
      use("consultar_registros", { tipo: "notas", cliente: "Academia", so_em_aberto: true }),
      use("preparar_acao", { tipo: "MARCAR_NOTA_PAGA", id: "s11" }),
      // consultar_registros devolve F1..F3 (quantidade, soma, a nota); preparar_acao, F4.
      responder("Deixei pronto o botão para marcar a nota de {{f:F4}} como paga. Confirme nele.", ["F4"]),
    ]);
    expect(res.status).toBe("OK");
    expect(res.acoesPropostas).toEqual([expect.objectContaining({ tipo: "MARCAR_NOTA_PAGA", notaId: "s11" })]);
    expect(ledger.notas.find((x) => x.id === "s11")!.pago).toBe(false);
  });

  it("dizer que marcou é bloqueado mesmo com o botão pronto", async () => {
    const res = await turn("já paguei o DAS de outubro", [
      use("preparar_acao", { tipo: "MARCAR_DAS_PAGO", competencia: "2026-10" }),
      responder("Pronto, confirmei o pagamento do DAS de {{f:F1}}.", ["F1"]),
      responder("O botão para marcar o DAS de {{f:F1}} como pago está abaixo. Confirme nele.", ["F1"]),
    ]);
    expect(res.trace.some((e) => e.details?.code === "ACTION_CLAIM")).toBe(true);
    expect(res.status).toBe("OK");
    expect(res.acoesPropostas[0]).toMatchObject({ tipo: "MARCAR_DAS_PAGO", competencia: "2026-10" });
  });

  it("'o que preciso fazer?' exige consultar as pendências", async () => {
    const res = await turn("o que eu preciso fazer essa semana?", [
      responder("Está tudo em dia.", []),
      use("ver_pendencias", {}),
      use("responder", { escopo: "MEI_RIO", paragrafos: [{ texto: "{{k:PEND_1}}", evidencias: ["PEND_1"] }], perguntas_ao_usuario: [], acoes_propostas: [] }),
    ]);
    expect(res.trace.some((e) => e.details?.code === "INTENT_NOT_COVERED")).toBe(true);
    expect(res.resposta.texto).toMatch(/^DAS de outubro em atraso\./);
  });
});
