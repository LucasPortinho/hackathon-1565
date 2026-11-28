// consultar_teto_mei, calcular_das, simular_faturamento — motores atuais + data/legislacao.ts.
import { z } from "zod";
import type { TipoAtividadeMei } from "../../contracts/index.js";
import type { ChatTool, ChatToolContext, ChatToolResult, FactDraft } from "../types.js";
import { parcelaFixaDas, regrasMeiPorAno } from "../../data/legislacao.js";
import { computeAnnualRevenue, computeLimitStatus, dasMensal, LEVEL_PT } from "../../engines/treasury.js";
import { toCents } from "../../harness/validators.js";
import { kbById } from "../../knowledge/kb.js";
import { SRC, anoDe, dedupeSources, fail } from "./common.js";

const TIPO_PT: Record<TipoAtividadeMei, string> = { SERVICOS: "serviços", COMERCIO_INDUSTRIA: "comércio ou indústria", AMBOS: "comércio e serviços" };
const fonteTeto = (ano: number) => (ano <= 2026 ? "LC123" : "LC238");

function statusLimite(ctx: ChatToolContext, ano: number, adicional = 0) {
  const r = regrasMeiPorAno(ano);
  const faturado = computeAnnualRevenue(ctx.ledger, ano);
  const status = computeLimitStatus({
    acumulado: faturado + adicional, ano, dataAbertura: ctx.profile.dataAbertura, now: ctx.now,
    params: { tetoMeiAnual: r.tetoAnual, tetoMeiMensalProporcional: r.tetoMensalInicioAtividade },
  });
  return { r, faturado, status };
}

const canon = (ids: string[]) => ids.map(kbById).filter((e) => !!e).map((e) => ({ id: e!.id, texto: e!.canonico ?? e!.texto, fonteId: e!.fontes[0] }));

export const consultarTetoMei: ChatTool<{ ano?: number }> = {
  name: "consultar_teto_mei",
  description: "Teto de faturamento do MEI no ano (padrão: ano atual), limite de empregados, e quanto do teto o MEI já usou pelas notas registradas.",
  schema: z.object({ ano: z.number().int().min(2024).max(2030).optional() }).strict(),
  async run({ ano: anoIn }, ctx): Promise<ChatToolResult> {
    const ano = anoIn ?? anoDe(ctx.now);
    const { r, faturado, status } = statusLimite(ctx, ano);
    const lei = fonteTeto(ano);
    const facts: FactDraft[] = [
      { tipo: "BRL", valor: r.tetoAnual, rotulo: `Teto anual do MEI em ${ano}`, ano, fonteId: lei },
      { tipo: "BRL", valor: r.tetoMensalInicioAtividade, rotulo: `Limite por mês no ano de abertura em ${ano}`, ano, fonteId: lei },
      { tipo: "INT", valor: r.maxEmpregados, rotulo: `Máximo de empregados do MEI em ${ano}`, ano, fonteId: ano <= 2026 ? "LC123" : "LC238" },
    ];
    if (ano >= 2028) facts.push({ tipo: "TEXTO", valor: "depende da condição orçamentária do art. 3º da LC 238/2026", rotulo: `Condição do teto de ${ano}`, ano, fonteId: "LC238" });
    const usaLedger = ano <= anoDe(ctx.now);
    if (usaLedger) {
      facts.push(
        { tipo: "BRL", valor: faturado, rotulo: `Faturamento registrado no Emprio em ${ano}`, ano, fonteId: "LEDGER" },
        { tipo: "BRL", valor: status.teto, rotulo: `Teto aplicável ao seu MEI em ${ano}`, ano, fonteId: "MOTOR_TESOURARIA" },
        { tipo: "PCT", valor: status.pctBps, rotulo: `Parte do teto já usada em ${ano}`, ano, fonteId: "MOTOR_TESOURARIA" },
        { tipo: "BRL", valor: status.saldo, rotulo: `Quanto ainda cabe no teto em ${ano}`, ano, fonteId: "MOTOR_TESOURARIA" },
        { tipo: "TEXTO", valor: LEVEL_PT[status.level], rotulo: `Situação no alerta do app em ${ano}`, ano, fonteId: "MOTOR_TESOURARIA" },
        { tipo: "BRL", valor: status.projecaoAnual, rotulo: `Projeção de faturamento até o fim de ${ano} no ritmo atual`, ano, fonteId: "MOTOR_TESOURARIA" },
      );
    }
    const sources = dedupeSources([SRC.lei(lei), SRC.lei(ano <= 2026 ? "LC123" : "LC238"), ...(usaLedger ? [SRC.ledger(ctx.now), SRC.tesouraria(ctx.now), SRC.lei("EMPRIO_ALERTAS")] : [])]);
    return {
      ok: true, facts, sources,
      dados: {
        ano, nivel: status.level, nivelProjecao: status.projecaoLevel,
        observacao: "Os níveis ATENÇÃO (80%) e CRÍTICO (95%) são alertas do app, não regra da lei.",
        ...(usaLedger ? {} : { semFaturamento: `Ainda não há faturamento de ${ano}.` }),
      },
      canonicos: canon(usaLedger ? ["ALERTAS_80_95"] : []),
    };
  },
};

export const calcularDas: ChatTool<{ ano?: number; tipoAtividade?: TipoAtividadeMei }> = {
  name: "calcular_das",
  description: "Valor mensal do DAS do MEI. Em 2026 dá o total; a partir de 2027 dá a parte fixa (ICMS/ISS/CBS/IBS) e avisa que o INSS depende do salário mínimo do ano.",
  schema: z.object({
    ano: z.number().int().min(2026).max(2033).optional(),
    tipoAtividade: z.enum(["SERVICOS", "COMERCIO_INDUSTRIA", "AMBOS"]).optional(),
  }).strict(),
  async run({ ano: anoIn, tipoAtividade }, ctx): Promise<ChatToolResult> {
    const ano = anoIn ?? anoDe(ctx.now);
    const tipo = tipoAtividade ?? ctx.profile.tipoAtividade;
    const tipoPt = TIPO_PT[tipo];
    const p = ctx.rules.params;
    const facts: FactDraft[] = [
      { tipo: "PCT", valor: 500, rotulo: "INSS do MEI: percentual sobre o salário mínimo", fonteId: "LC123" },
      { tipo: "TEXTO", valor: "dia 20 de cada mês", rotulo: "Vencimento do DAS", fonteId: "PORTAL_MEI" },
    ];
    const sources = [SRC.lei("LC123"), SRC.lei("PORTAL_MEI"), SRC.tesouraria(ctx.now)];
    if (ano <= 2026) {
      const inss = Math.round(p.salarioMinimo * 0.05);
      facts.push(
        { tipo: "BRL", valor: dasMensal(tipo, p), rotulo: `DAS mensal em ${ano} (${tipoPt})`, ano, fonteId: "MOTOR_TESOURARIA" },
        { tipo: "BRL", valor: inss, rotulo: `INSS dentro do DAS em ${ano}`, ano, fonteId: "MOTOR_TESOURARIA" },
        { tipo: "BRL", valor: p.salarioMinimo, rotulo: `Salário mínimo usado no cálculo (${ano})`, ano, fonteId: "MOTOR_TESOURARIA" },
        { tipo: "BRL", valor: dasMensal(tipo, p) - inss, rotulo: `Parte fixa de ICMS/ISS no DAS em ${ano} (${tipoPt})`, ano, fonteId: "LC123" },
      );
    } else {
      facts.push(
        { tipo: "BRL", valor: parcelaFixaDas(ano, tipo), rotulo: `Parte fixa do DAS sem o INSS em ${ano} (${tipoPt})`, ano, fonteId: "LC214" },
        { tipo: "TEXTO", valor: `depende do salário mínimo de ${ano}, ainda não publicado`, rotulo: `INSS do MEI em ${ano}`, ano, fonteId: "LC123" },
      );
      sources.push(SRC.lei("LC214"));
    }
    return {
      ok: true, facts, sources,
      dados: { ano, tipoAtividade: tipo, total2027EmDiante: ano > 2026 ? "O total só pode ser calculado quando o salário mínimo do ano for publicado." : undefined },
    };
  },
};

export const simularFaturamento: ChatTool<{ valorAdicionalReais: number }> = {
  name: "simular_faturamento",
  description: "Simula a situação do teto do MEI no ano atual se o MEI faturar mais esse valor (em reais). Nada é registrado.",
  schema: z.object({ valorAdicionalReais: z.number().positive().max(10_000_000) }).strict(),
  async run({ valorAdicionalReais }, ctx): Promise<ChatToolResult> {
    const adicional = toCents(valorAdicionalReais);
    if (adicional <= 0) return fail("Valor adicional inválido.");
    const ano = anoDe(ctx.now);
    const { faturado, status } = statusLimite(ctx, ano, adicional);
    const facts: FactDraft[] = [
      { tipo: "BRL", valor: adicional, rotulo: "Valor adicional simulado", ano, fonteId: "MOTOR_TESOURARIA" },
      { tipo: "BRL", valor: faturado, rotulo: `Faturamento registrado no Emprio em ${ano}`, ano, fonteId: "LEDGER" },
      { tipo: "BRL", valor: status.acumulado, rotulo: `Faturamento de ${ano} com o valor simulado`, ano, fonteId: "MOTOR_TESOURARIA" },
      { tipo: "BRL", valor: status.teto, rotulo: `Teto aplicável ao seu MEI em ${ano}`, ano, fonteId: fonteTeto(ano) },
      { tipo: "PCT", valor: status.pctBps, rotulo: `Parte do teto usada em ${ano} com o valor simulado`, ano, fonteId: "MOTOR_TESOURARIA" },
      { tipo: "BRL", valor: status.saldo, rotulo: `Quanto ainda caberia no teto em ${ano} (negativo = excesso)`, ano, fonteId: "MOTOR_TESOURARIA" },
      { tipo: "TEXTO", valor: LEVEL_PT[status.level], rotulo: `Situação simulada no alerta do app em ${ano}`, ano, fonteId: "MOTOR_TESOURARIA" },
    ];
    const kb = status.level === "EXCEDIDO_ATE_20" ? ["DESENQ_ATE_20"] : status.level === "EXCEDIDO_ACIMA_20" ? ["DESENQ_ACIMA_20"] : ["ALERTAS_80_95"];
    if (status.level === "EXCEDIDO_ATE_20") facts.push({ tipo: "DATA", valor: `${ano + 1}-01-01`, rotulo: "Desenquadramento passaria a valer em", ano, fonteId: "LC123" });
    if (status.level === "EXCEDIDO_ACIMA_20") facts.push({ tipo: "DATA", valor: `${ano}-01-01`, rotulo: "Desenquadramento retroagiria a", ano, fonteId: "LC123" });
    const sources = dedupeSources([SRC.tesouraria(ctx.now), SRC.ledger(ctx.now), SRC.lei(fonteTeto(ano)), SRC.lei("LC123"), SRC.lei("EMPRIO_ALERTAS")]);
    if (kb[0].startsWith("DESENQ")) { const i = sources.findIndex((s) => s.id === "LC123"); sources[i] = { ...sources[i], confianca: "SECUNDARIA", verificadoEm: null }; }
    return {
      ok: true, facts, sources,
      dados: { simulacao: true, registrado: false, aviso: "Simulação: nada foi registrado.", nivel: status.level },
      canonicos: canon(kb),
    };
  },
};
