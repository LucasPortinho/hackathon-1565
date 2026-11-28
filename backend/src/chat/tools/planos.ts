// verificar_atividade, simular_reserva, plano_das — guards e motores atuais.
import { z } from "zod";
import type { ChatTool, ChatToolResult, FactDraft } from "../types.js";
import { meiLegalBoundaryGuard, normalizeText } from "../../harness/guards.js";
import { toCents } from "../../harness/validators.js";
import { aporteSugerido, computeAnnualRevenue, simulateSelic } from "../../engines/treasury.js";
import { buildPlanoDas } from "../../engines/legal.js";
import { kbById } from "../../knowledge/kb.js";
import { SRC, anoDe, bloqueioPlano, fail, obterSelic } from "./common.js";

const palavras = (s: string) => new Set(normalizeText(s).split(/[^a-z0-9]+/).filter((t) => t.length >= 4));

export const verificarAtividade: ChatTool<{ descricao: string }> = {
  name: "verificar_atividade",
  description: "Verifica a descrição de uma atividade contra a lista de termos vedados ao MEI e a tabela local de ocupações. Coincidência de palavra é um alerta para conferir, não um parecer.",
  schema: z.object({ descricao: z.string().trim().min(2).max(500) }).strict(),
  async run({ descricao }, ctx): Promise<ChatToolResult> {
    const { hard } = meiLegalBoundaryGuard({ cnae: null, rawText: descricao, cnaesVedados: ctx.rules.cnaesVedados, palavrasVedadas: ctx.rules.palavrasVedadas });
    const termos = hard && !hard.ok ? ((hard.details as { termos?: string[] } | undefined)?.termos ?? []) : [];
    const q = palavras(descricao);
    const parecidas = ctx.rules.cnaesPermitidos
      .filter((c) => [...palavras(`${c.ocupacao} ${c.descricaoServico}`)].some((p) => q.has(p)))
      .slice(0, 3);
    const src = SRC.tabelaMei(ctx.now);
    const facts: FactDraft[] = [
      { tipo: "TEXTO", fonteId: src.id, rotulo: "Resultado da verificação da atividade",
        valor: termos.length ? "há termos que indicam atividade vedada ao MEI; confirmar com um contador"
          : "nenhum termo de atividade vedada encontrado; isso não garante que a atividade seja permitida" },
      ...parecidas.map((c): FactDraft => ({ tipo: "TEXTO", valor: `${c.ocupacao} (CNAE ${c.cnae})`, rotulo: "Ocupação parecida na tabela local do MEI", fonteId: src.id })),
    ];
    return {
      ok: true, facts, sources: [src],
      dados: { termosEncontrados: termos, observacao: "É um alerta por palavras, não uma decisão legal. A lista oficial é o Anexo XI da Resolução CGSN 140/2018." },
    };
  },
};

export const simularReserva: ChatTool<{ aporteReais?: number; meses?: number }> = {
  name: "simular_reserva",
  description: "Simula uma reserva mensal aplicada no Tesouro Selic (com IR regressivo). Sem aporte informado, usa o aporte sugerido pelo app (DAS + 10% do faturamento médio).",
  schema: z.object({
    aporteReais: z.number().positive().max(1_000_000).optional(),
    meses: z.number().int().min(1).max(60).optional(),
  }).strict(),
  async run({ aporteReais, meses: mesesIn }, ctx): Promise<ChatToolResult> {
    const bloqueio = bloqueioPlano(ctx, "reservaSelic");
    if (bloqueio) return bloqueio;
    const meses = mesesIn ?? 12;
    const ano = anoDe(ctx.now);
    const aporte = aporteReais !== undefined ? toCents(aporteReais)
      : aporteSugerido({ acumulado: computeAnnualRevenue(ctx.ledger, ano), now: ctx.now, pctPoupanca: 0.1, tipo: ctx.profile.tipoAtividade, params: ctx.rules.params });
    if (aporte <= 0) return fail("Aporte inválido.");
    const selic = await obterSelic(ctx);
    const sim = simulateSelic({ aporteMensal: aporte, meses, selicAnual: selic.bps / 10000 });
    const T = "MOTOR_TESOURARIA";
    const facts: FactDraft[] = [
      { tipo: "BRL", valor: aporte, rotulo: aporteReais !== undefined ? "Aporte mensal simulado" : "Aporte mensal sugerido pelo app (DAS + 10% do faturamento médio)", fonteId: T },
      { tipo: "INT", valor: meses, rotulo: "Meses simulados", fonteId: T },
      selic.fact,
      { tipo: "BRL", valor: sim.totalInvestido, rotulo: "Total investido na simulação", fonteId: T },
      { tipo: "BRL", valor: sim.saldoBruto, rotulo: "Saldo bruto ao final da simulação", fonteId: T },
      { tipo: "BRL", valor: sim.saldoLiquido, rotulo: "Saldo líquido de IR ao final da simulação", fonteId: T },
      { tipo: "BRL", valor: sim.rendimentoLiquido, rotulo: "Rendimento líquido da simulação", fonteId: T },
    ];
    return {
      ok: true, facts, sources: [SRC.tesouraria(ctx.now), selic.source],
      dados: { simulacao: true, registrado: false, selicDeReserva: selic.reserva, observacao: "Estimativa com a Selic constante; não é recomendação de investimento." },
    };
  },
};

export const planoDas: ChatTool<{ competencias: string[] }> = {
  name: "plano_das",
  description: "Estima multa e juros de DAS em atraso das competências (AAAA-MM) e dá o passo a passo de regularização, com o aviso sobre a LC 238/2026.",
  schema: z.object({ competencias: z.array(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)).min(1).max(36) }).strict(),
  async run({ competencias }, ctx): Promise<ChatToolResult> {
    const comps = [...new Set(competencias)].sort();
    const mesAtual = ctx.now.slice(0, 7);
    if (comps.some((c) => c >= mesAtual)) return fail(`Só competências anteriores ao mês atual (${mesAtual}) podem estar em atraso.`);
    const { plano, textoCopiavel } = buildPlanoDas({ competencias: comps, profile: ctx.profile, now: ctx.now, params: ctx.rules.params });
    const M = "MOTOR_PLANO_DAS";
    const kb = ["DIVIDAS_REMISSAO", "DIVIDAS_ICMS_ISS"].map(kbById).filter((e) => !!e);
    return {
      ok: true,
      facts: [
        { tipo: "INT", valor: comps.length, rotulo: "Competências de DAS em atraso no plano", fonteId: M },
        { tipo: "BRL", valor: plano.valorOriginal, rotulo: "Valor original estimado dos DAS em atraso", fonteId: M },
        { tipo: "BRL", valor: plano.multa, rotulo: "Multa estimada", fonteId: M },
        { tipo: "BRL", valor: plano.juros, rotulo: "Juros estimados", fonteId: M },
        { tipo: "BRL", valor: plano.totalEstimado, rotulo: "Total estimado para regularizar (o valor oficial é o do PGMEI)", fonteId: M },
        { tipo: "TEXTO", valor: "controverso; confirmar com um contador antes de pagar INSS antigo", rotulo: "Perdão do INSS pela LC 238/2026", fonteId: "LC238_REMISSAO" },
      ],
      sources: [SRC.legal(ctx.now), SRC.lei("LC238_REMISSAO"), SRC.lei("LEI9430")],
      dados: { competencias: comps, passos: plano.passos, textoCopiavel },
      canonicos: kb.map((e) => ({ id: e!.id, texto: e!.canonico ?? e!.texto, fonteId: e!.fontes[0] })),
    };
  },
};
