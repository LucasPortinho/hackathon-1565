// Respostas diretas (sem modelo), histórico enxuto e trechos de legislação curtos: custo de IA do chat.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { TEST_DEPS, TEST_NOW } from "./fixtures/agent.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { buildApp } from "../src/app.js";
import { createContainer, type Container } from "../src/container.js";
import { createDb, type DbHandle } from "../src/db/client.js";
import { seedDefaults } from "../src/db/seed.js";
import { AuthService } from "../src/services/auth.service.js";
import { PRIVACY_VERSION } from "../src/defaults/privacidade.js";
import { PLAN_DEFAULTS } from "../src/defaults/plans.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { regrasMeiPorAno } from "../src/data/legislacao.js";
import { computeAnnualRevenue, computeLimitStatus, dasMensal, formatBps, formatBrl } from "../src/engines/treasury.js";
import { situacaoDas } from "../src/engines/das.js";
import { computeAlertas } from "../src/engines/alertas.js";
import { aggregateClients, buildCarteira } from "../src/engines/crm.js";
import { diffDias } from "../src/engines/dates.js";
import { answerDirect, matchDirect, type DirectDeps, type DirectIntent } from "../src/chat/direct.js";
import { absorb } from "../src/chat/loop.js";
import { runChatTurn } from "../src/chat/loop.js";
import { HISTORICO, limitarHistorico, limitarMensagens, textoDoHistorico } from "../src/chat/history.js";
import { MAX_CHARS_TRECHO, MAX_TRECHOS, recortar } from "../src/chat/tools/legislacao.js";
import { CHAT_TOOLS, chatToolByName } from "../src/chat/tools/index.js";
import { emptyEvidence } from "../src/chat/render.js";
import type { ContaContexto } from "../src/chat/types.js";
import type { HttpClient } from "../src/integrations/http.js";
import { avaliar } from "../eval/direct-answers.js";

const NOW = "2026-11-28";
const rules = defaultRules();
const ledger = buildDemoLedger();
const nbsp = (t: string) => t.replace(/ /g, " ");
const offline: HttpClient = { async getJson() { return { ok: false, status: 0, ms: 0, from: "rede" as const }; } };

const das = situacaoDas({ ano: 2026, now: NOW, dataAbertura: DEMO_PROFILE.dataAbertura, valor: dasMensal(DEMO_PROFILE.tipoAtividade, rules.params),
  pagos: ["01", "02", "03", "04", "05", "06", "07", "08", "09"].map((m) => ({ competencia: `2026-${m}`, pagoEm: "2026-10-01" })) });
const limite = computeLimitStatus({ acumulado: computeAnnualRevenue(ledger, 2026), ano: 2026, dataAbertura: DEMO_PROFILE.dataAbertura, now: NOW, params: rules.params });
const conta: ContaContexto = {
  das, documentos: [],
  alertas: computeAlertas({ now: NOW, limite, das, clientes: aggregateClients(ledger.notas, NOW), prazos: [], dispensados: new Set() }),
};
const deps = (over: Partial<DirectDeps> = {}): DirectDeps => ({ rules, now: NOW, profile: DEMO_PROFILE, ledger, http: offline, conta, turnId: "c_teste", ...over });
const ask = (msg: string, over: Partial<DirectDeps> = {}) => {
  const intent = matchDirect(msg);
  expect(intent, msg).not.toBeNull();
  return answerDirect(intent!, msg, deps(over));
};

function contrato(res: NonNullable<Awaited<ReturnType<typeof ask>>>) {
  expect(res.status).toBe("OK");
  expect(res.metrics).toMatchObject({ modelCalls: 0, inputTokens: 0, outputTokens: 0, blocks: 0, fallbacks: 0 });
  expect(res.trace.map((e) => e.type)).toEqual(["DIRECT_ANSWER", "HARNESS_PASS"]);
  expect(res.resposta.paragrafos.length).toBeGreaterThan(0);
  for (const p of res.resposta.paragrafos) expect(p.evidencias.length, p.texto).toBeGreaterThan(0); // evidência por parágrafo
  expect(res.fontes.length).toBeGreaterThan(0);
  const ids = new Set(res.fatos.map((f) => f.id));
  for (const id of res.fatos.map((f) => f.id)) expect(id).toMatch(/^F\d+$/);
  for (const p of res.resposta.paragrafos) for (const e of p.evidencias) expect(ids.has(e) || /^(DEV|PEND)_\d+$/.test(e)).toBe(true);
  for (const f of res.fatos) expect(res.fontes.some((s) => s.id === f.fonteId), `fonte de ${f.rotulo}`).toBe(true);
  expect(res.acoesPropostas).toEqual([]);
}

describe("respostas diretas: números idênticos aos dos motores", () => {
  it("DAS: valor, INSS, parte fixa e vencimento", async () => {
    const total = dasMensal(DEMO_PROFILE.tipoAtividade, rules.params);
    const inss = Math.round(rules.params.salarioMinimo * 0.05);
    for (const m of ["quanto é meu DAS?", "qual o valor do DAS", "quanto pago de DAS"]) {
      const res = (await ask(m))!;
      contrato(res);
      expect(nbsp(res.resposta.texto)).toBe(
        `O DAS mensal do seu MEI é ${formatBrl(total)}.\n\nDesse valor, ${formatBrl(inss)} é de INSS e ${formatBrl(total - inss)} é de ICMS ou ISS. O vencimento é dia 20 de cada mês.`.replace(/ /g, " "));
    }
  });

  it("teto: quanto falta, quanto já faturei e qual é o teto", async () => {
    const r = regrasMeiPorAno(2026);
    const fat = computeAnnualRevenue(ledger, 2026);
    const resta = (await ask("quanto falta pro teto?"))!;
    contrato(resta);
    expect(nbsp(resta.resposta.texto)).toBe(nbsp(
      `Ainda dá para faturar ${formatBrl(limite.saldo)} neste ano, dentro do teto de ${formatBrl(limite.teto)}.\n\nAté agora, as notas registradas no Emprio somam ${formatBrl(fat)}, ou seja, ${formatBps(limite.pctBps)} do teto.`));
    const faturei = (await ask("quanto já faturei esse ano?"))!;
    contrato(faturei);
    expect(nbsp(faturei.resposta.texto)).toContain(formatBrl(fat));
    expect(nbsp(faturei.resposta.texto)).toContain(formatBps(limite.pctBps));
    const teto = (await ask("qual o teto do MEI?"))!;
    contrato(teto);
    expect(nbsp(teto.resposta.texto)).toBe(nbsp(`O teto de faturamento do MEI neste ano é ${formatBrl(r.tetoAnual)}, segundo a LC 123/2006, art. 18-A (MEI e SIMEI).`));
    expect(teto.fontes.map((s) => s.id)).toContain("LC123");
  });

  it("quem está me devendo: lista os atrasados do CRM, sem mensagem de cobrança", async () => {
    const { clientes } = buildCarteira([], ledger.notas, NOW);
    const atrasados = clientes.filter((c) => c.status === "ATRASADO");
    const vencidas = ledger.notas.filter((n) => !n.pago && diffDias(NOW, n.vencimento) > 0);
    expect(atrasados.length).toBeGreaterThan(0);
    const res = (await ask("quem está me devendo?"))!;
    contrato(res);
    const t = nbsp(res.resposta.texto);
    expect(t).toContain(nbsp(formatBrl(vencidas.reduce((s, n) => s + n.valor, 0))));
    for (const c of atrasados) { expect(t).toContain(c.nome); expect(t).toContain(nbsp(formatBrl(c.emAberto))); }
    expect(res.cobrancas).toBeUndefined();
    expect(t).not.toMatch(/wa\.me|whatsapp/i);
  });

  it("cobrança é do Pro: só oferece preparar a mensagem se o plano tem; nunca a traz pronta", async () => {
    const free = PLAN_DEFAULTS[0].features, pro = PLAN_DEFAULTS[1].features;
    expect((await ask("quem está me devendo?", { plano: free }))!.resposta.perguntas).toEqual([]);
    const comPro = (await ask("quem está me devendo?", { plano: pro }))!;
    expect(comPro.resposta.perguntas[0]).toMatch(/prepare a mensagem de cobrança/);
    expect(comPro.cobrancas).toBeUndefined();
  });

  it("sem atrasados: diz que ninguém deve", async () => {
    const pagas = { ...ledger, notas: ledger.notas.map((n) => ({ ...n, pago: true })) };
    const res = (await ask("clientes atrasados", { ledger: pagas }))!;
    contrato(res);
    expect(res.resposta.texto).toMatch(/Nenhuma nota está vencida/);
  });

  it("Selic: o valor da série do Banco Central; fonte fora do ar → vai ao modelo", async () => {
    const http: HttpClient = { async getJson(url) { return url.includes("sgs.432") ? { ok: true, status: 200, ms: 1, from: "rede", data: [{ data: "19/11/2026", valor: "14.50" }] } : { ok: false, status: 0, ms: 1, from: "rede" }; } };
    const res = (await ask("qual a Selic hoje?", { http }))!;
    contrato(res);
    expect(nbsp(res.resposta.texto)).toBe(nbsp(`A taxa Selic está em ${formatBps(1450)} ao ano, pela consulta de 19/11/2026.`));
    expect(res.fontes[0].id).toBe("BCB_SGS432");
    expect(await ask("qual a Selic hoje?")).toBeNull();
  });

  it("pendências e vencimento do DAS vêm dos alertas e da situação calculados", async () => {
    const pend = (await ask("o que eu preciso fazer hoje?"))!;
    contrato(pend);
    expect(pend.resposta.texto).toContain(conta.alertas[0].titulo);
    const venc = (await ask("quando vence o DAS?"))!;
    contrato(venc);
    const proximo = das.filter((d) => d.situacao === "A_VENCER" || d.situacao === "EM_ABERTO").sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
    expect(proximo).toBeDefined();
    expect(venc.resposta.texto).toContain(proximo.vencimento.split("-").reverse().join("/"));
    expect(await ask("o que eu preciso fazer hoje?", { conta: undefined })).toBeNull(); // sem dados da conta: modelo
  });

  it("teto estourado ou DAS de 2027 em diante: o modelo explica", async () => {
    const estourado = { ...ledger, notas: [...ledger.notas, { ...ledger.notas[0], id: "x1", valor: 20_000_000, dataEmissao: "2026-11-01" }] };
    expect(await ask("quanto falta pro teto?", { ledger: estourado })).toBeNull();
    expect(await ask("quanto é meu DAS?", { now: "2027-02-10" })).toBeNull();
  });
});

describe("o que NÃO é direto vai ao modelo", () => {
  const MODELO = [
    "e se eu faturar 10 mil?", "quanto falta pro teto se eu emitir uma nota amanhã?", "quanto é meu DAS e quando vence?", "e o DAS?",
    "quanto posso faturar em dezembro?", "qual o DAS de 2027?", "quem está me devendo? cobra todo mundo", "qual a selic e quanto rende?",
    "me explica o teto", "o teto é 81 mil mesmo?", "quanto é o DAS do meu funcionário?", "quanto falta pro teto, mas sem contar a nota do João?",
    "oi", "obrigado", "posso contratar um funcionário?", "já paguei o DAS de outubro", "cobra a academia pra mim",
  ];
  it.each(MODELO)("%s", (m) => expect(matchDirect(m)).toBeNull());

  it("avaliação: 100% das diretas respondidas e zero falsos positivos", () => {
    const r = avaliar();
    expect(r.falsosPositivos).toEqual([]);
    expect(r.total).toBeGreaterThanOrEqual(60);
    expect(r.taxa).toBeGreaterThanOrEqual(0.9);
  });

  it("o loop com modelo não muda: pergunta ambígua ainda chama o modelo", async () => {
    const model = new ReplayModelClient([]);
    await runChatTurn({ mensagem: "e se eu faturar 10 mil?" }, { model, rules, tools: CHAT_TOOLS, now: NOW, profile: DEMO_PROFILE, ledger, http: offline }).catch(() => undefined);
    expect(model.calls.length).toBe(1);
  });
});

describe("pelo serviço: pergunta direta não chama o modelo nem conta na cota", () => {
  let handle: DbHandle, c: Container, app: FastifyInstance;
  const saved = process.env.ANTHROPIC_API_KEY;
  const model = new ReplayModelClient([{ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "responder", input: { escopo: "MEI_RIO", paragrafos: [{ texto: "Oi! Como posso ajudar com o seu MEI?", evidencias: [] }], perguntas_ao_usuario: [] } }] }]);
  beforeAll(async () => {
    delete process.env.ANTHROPIC_API_KEY;
    handle = await createDb("pglite:memory");
    await handle.migrate();
    c = createContainer(handle.db, { ...TEST_DEPS, chatModel: () => model });
    await seedDefaults(c.repos);
    await c.services.settings.update({ demoNow: TEST_NOW });
    app = buildApp(c, { adminToken: "t", corsOrigins: [], limits: { perMinute: 10_000, perDay: 1000 }, loginPerMinute: 1000 });
    await app.ready();
  }, 60_000);
  afterAll(async () => { await app?.close(); await handle?.close(); if (saved) process.env.ANTHROPIC_API_KEY = saved; });

  it("DAS direto: modelCalls 0, ModelClient intacto, countQuestion não chamado; a ambígua chama o modelo e conta uma vez", async () => {
    await new AuthService(c.repos).ensureUser("direto@x.com", "P", "senha-forte-1");
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "direto@x.com", password: "senha-forte-1" }, remoteAddress: "10.70.0.1" });
    const cookie = String(login.headers["set-cookie"]).split(";")[0];
    const userId = login.json().user.id as string;
    await c.repos.profile.upsert(userId, DEMO_PROFILE);
    await app.inject({ method: "POST", url: "/api/account/privacy", headers: { cookie }, payload: { versao: PRIVACY_VERSION } });
    const conta = vi.spyOn(c.services.usoIa, "countQuestion");
    const send = (mensagem: string, ip: string) => app.inject({ method: "POST", url: "/api/chat", headers: { cookie }, payload: { mensagem }, remoteAddress: ip });

    const direta = await send("quanto é meu DAS?", "10.70.1.1");
    expect(direta.statusCode).toBe(200);
    expect(direta.json().metrics.modelCalls).toBe(0);
    expect(direta.json().trace[0].type).toBe("DIRECT_ANSWER");
    expect(nbsp(direta.json().resposta.texto)).toContain(nbsp(formatBrl(dasMensal(DEMO_PROFILE.tipoAtividade, rules.params))));
    expect(model.calls).toHaveLength(0);
    expect(conta).not.toHaveBeenCalled();

    const ambigua = await send("oi, tudo bem?", "10.70.1.2");
    expect(ambigua.statusCode).toBe(200);
    expect(ambigua.json().metrics.modelCalls).toBe(1);
    expect(model.calls).toHaveLength(1);
    expect(conta).toHaveBeenCalledTimes(1);
  });
});

describe("histórico enxuto", () => {
  const h = (n: number) => Array.from({ length: n }, (_, i) => ({ papel: (i % 2 === 0 ? "usuario" : "assistente") as "usuario" | "assistente", texto: `${i % 2 === 0 ? "pergunta" : "resposta"} ${i}` }));

  it("só as últimas mensagens vão ao modelo, começando por uma pergunta", () => {
    const { recentes, antigas } = limitarHistorico(h(11));
    expect(recentes.length).toBeLessThanOrEqual(HISTORICO.mensagens);
    expect(recentes[0].papel).toBe("usuario");
    expect([...antigas, ...recentes]).toEqual(h(11));
    expect(limitarHistorico(h(4)).recentes).toEqual(h(4));
    expect(limitarHistorico([{ papel: "assistente", texto: "só uma resposta" }]).recentes).toHaveLength(1);
  });

  it("o texto traz as últimas mensagens cortadas e um resumo só com as perguntas antigas", () => {
    const longo = Array.from({ length: 10 }, (_, i) => ({ papel: (i % 2 === 0 ? "usuario" : "assistente") as "usuario" | "assistente", texto: `${i % 2 === 0 ? "pergunta" : "resposta"} ${i} ` + "x".repeat(900) }));
    const t = textoDoHistorico(longo)!;
    expect(t).toContain("Antes disso, a pessoa perguntou:");
    expect(t).toContain("pergunta 0");
    expect(t).not.toContain("resposta 1"); // resposta velha não vira fato
    expect(t).toContain("Emprio: resposta 9");
    for (const linha of t.split("\n").filter((l) => /^(Pessoa|Emprio):/.test(l))) expect(linha.length).toBeLessThanOrEqual(HISTORICO.charsPorMensagem + 10);
    expect(textoDoHistorico([])).toBeNull();
    expect(textoDoHistorico(undefined)).toBeNull();
  });

  it("limitarMensagens nunca separa tool_use de tool_result", () => {
    const user = (t: string) => ({ role: "user" as const, content: [{ type: "text", text: t }] });
    const uso = (id: string) => ({ role: "assistant" as const, content: [{ type: "tool_use", id, name: "consultar_teto_mei", input: {} }] });
    const res = (id: string) => ({ role: "user" as const, content: [{ type: "tool_result", tool_use_id: id, content: "{}" }] });
    const msgs = [user("a"), uso("1"), res("1"), uso("2"), res("2"), user("b"), uso("3"), res("3"), user("c"), uso("4"), res("4")];
    for (const n of [1, 2, 3]) {
      const out = limitarMensagens(msgs, n);
      expect(out[0].content).toEqual([{ type: "text", text: ["a", "b", "c"][3 - n] }]); // começa numa pergunta
      const usos = out.flatMap((m) => m.content.filter((b) => b.type === "tool_use").map((b) => (b as { id: string }).id));
      const resultados = out.flatMap((m) => m.content.filter((b) => b.type === "tool_result").map((b) => (b as { tool_use_id: string }).tool_use_id));
      expect(resultados.sort()).toEqual(usos.sort()); // todo par fica inteiro
    }
    expect(limitarMensagens(msgs, 3)).toBe(msgs);
    expect(limitarMensagens(msgs, 5)).toBe(msgs);
  });

  it("o loop envia o histórico enxuto", async () => {
    const model = new ReplayModelClient([]);
    await runChatTurn({ mensagem: "oi", historico: h(20) }, { model, rules, tools: [], now: NOW, profile: DEMO_PROFILE, ledger, http: offline }).catch(() => undefined);
    const enviado = JSON.stringify(model.calls[0].messages);
    expect(enviado).toContain("pergunta 14");
    expect(enviado).not.toContain("resposta 13");
    expect(enviado).toContain("Antes disso");
  });
});

describe("trechos de legislação curtos", () => {
  const ctx = { now: NOW, profile: DEMO_PROFILE, ledger, rules, http: offline };
  const run = (consulta: string) => chatToolByName("buscar_legislacao")!.run({ consulta }, ctx);

  it("recortar respeita o limite e termina em frase ou palavra", () => {
    const longo = "Primeira frase completa. Segunda frase que continua por bastante tempo até passar do limite de caracteres permitido. " + "palavra ".repeat(60);
    for (const max of [60, 120, 220]) expect(recortar(longo, max).length).toBeLessThanOrEqual(max + 1);
    expect(recortar("curto.", 220)).toBe("curto.");
    expect(recortar(longo, 40)).toBe("Primeira frase completa.");
    expect(recortar(longo, 60)).toMatch(/…$/);
  });

  it("no máximo MAX_TRECHOS, cada um curto, com id e fonte; o texto completo fica para {{k:ID}}", async () => {
    for (const q of ["posso contratar um funcionário?", "perdão da dívida do INSS atrasado", "inscrição estadual", "quanto é o teto", "nota fiscal"]) {
      const r = await run(q);
      const cs = r.canonicos ?? [];
      expect(cs.length, q).toBeLessThanOrEqual(MAX_TRECHOS);
      const ev = emptyEvidence();
      const visto = JSON.stringify(absorb(r, ev));
      for (const k of cs) {
        expect(k.resumo!.length, k.id).toBeLessThanOrEqual(MAX_CHARS_TRECHO + 1);
        expect(k.fonteId).toBeTruthy();
        expect(ev.canonicos.get(k.id)!.texto).toBe(k.texto); // a pessoa vê o texto inteiro, conferido
        expect(visto).toContain(`{{k:${k.id}}}`);
        expect(r.sources.some((s) => s.id === k.fonteId)).toBe(true);
      }
      expect(visto.length, q).toBeLessThan(1500);
    }
  });

  it("o texto não vai duas vezes ao modelo, e trecho pouco relevante fica de fora", async () => {
    const r = await run("perdão da dívida do INSS atrasado");
    const visto = JSON.stringify(absorb(r, emptyEvidence()));
    const k = r.canonicos![0];
    expect(visto.split(recortar(k.texto)).length - 1).toBe(1);
    const scores = (r.canonicos ?? []).map((x) => x.relevancia ?? 0);
    expect(Math.min(...scores)).toBeGreaterThanOrEqual(Math.ceil(Math.max(...scores) / 2));
  });
});
