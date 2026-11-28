// Uso de IA da conta. Dois olhos sobre o mesmo registro (uso_ia):
//  1) perguntas ao assistente: o que o plano limita (mês, janela semanal, teto diário) e o pacote avulso estende;
//  2) créditos de IA (custo em dólares ponderado por modelo e cache): a medida de gasto, com teto diário por conta.
// Tudo no banco, nada em memória. O que não usa IA (DAS, teto, alertas, notas, XML...) nunca passa por aqui.
import { randomBytes } from "node:crypto";
import { MeteredModelClient, type ModelClient, type UsoChamada } from "../agent/model.js";
import type { Repositories } from "../repositories/index.js";
import type { PerguntaTipo } from "../repositories/uso-ia.repo.js";
import { DAILY_CREDIT_CAP_PADRAO, PACOTE_PERGUNTAS } from "../defaults/plans.js";
import { calcCreditos } from "./creditos.js";
import { dateSP, monthSP, renovaMesPt, renovaSemanaPt, startOfDaySP, weekSP } from "./clock.js";
import { HttpError, isMissingTable } from "./errors.js";
import type { PlanService } from "./plan.service.js";

export type FonteUso = "chat" | "documento" | "titulo";
export const dailyCreditCapFromEnv = (env: NodeJS.ProcessEnv = process.env) => {
  const n = Number(env.DAILY_CREDIT_CAP);
  return Number.isFinite(n) && n > 0 ? n : DAILY_CREDIT_CAP_PADRAO;
};

const DAY = 86_400_000;
const pct = (usados: number, limite: number | null) => (limite ? Math.min(100, Math.round((usados / limite) * 100)) : null);
const pn = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

/** Reserva de uma pergunta. Desfazer se o turno falhar antes de usar o modelo. */
export interface ReservaPergunta { id: string; tipo: PerguntaTipo }

export class UsoIaService {
  constructor(
    private readonly repos: Repositories, private readonly plans: PlanService,
    private readonly clock: () => Date = () => new Date(), private readonly dailyCreditCap: number = dailyCreditCapFromEnv(),
  ) {}

  /** Tabela ausente (Neon antes da migração 0010): nada é medido nem limitado. */
  private async guarded<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try { return await fn(); } catch (err) {
      if (!isMissingTable(err, "uso_ia") && !isMissingTable(err, "pacotes_perguntas")) throw err;
      return fallback;
    }
  }

  /** Embrulha o modelo: cada chamada com `usage` vira uma linha em uso_ia (créditos). */
  wrap(model: ModelClient, ctx: { userId: string; fonte: FonteUso; refId: string | null }): ModelClient {
    return new MeteredModelClient(model, (u) => this.registrar(ctx.userId, ctx.fonte, ctx.refId, u));
  }

  async registrar(userId: string, fonte: FonteUso, refId: string | null, u: UsoChamada): Promise<void> {
    const creditos = calcCreditos(u.modelo, u);
    await this.guarded(() => this.repos.usoIa.insert({
      id: "ia_" + randomBytes(8).toString("hex"), userId, ocorreuEm: this.clock(), fonte, modelo: u.modelo,
      tokensIn: u.entrada, tokensOut: u.saida, cacheWrite: u.escritaCache, cacheRead: u.leituraCache, creditos, refId,
    }), undefined);
  }

  private dia() { const ini = startOfDaySP(dateSP(this.clock())); return { ini, fim: new Date(ini.getTime() + DAY) }; }

  /** Teto de gasto do dia, em créditos, por conta e para todos os planos (trava do operador). */
  async assertCap(userId: string): Promise<void> {
    const { ini, fim } = this.dia();
    const gasto = await this.guarded(() => this.repos.usoIa.creditos(userId, ini, fim), 0);
    if (gasto >= this.dailyCreditCap) {
      throw new HttpError(429, "RATE_LIMITED", "O uso de IA da sua conta chegou ao limite de hoje. Volte amanhã.", { recurso: "ia_dia", renovaEm: fim.toISOString() });
    }
  }

  private limitErr(recurso: "perguntas_mes" | "perguntas_semana" | "perguntas_dia", limite: number, usados: number, renovaEm: Date, texto: string, maiorPlano: boolean, planoAtual: string) {
    const extra = recurso === "perguntas_dia" ? "" : maiorPlano ? " Você pode comprar um pacote de perguntas extras em Conta › Plano." : ` O Pro tem 400 por mês, ou compre um pacote de ${PACOTE_PERGUNTAS.quantidade} perguntas em Conta › Plano.`;
    return new HttpError(402, "PLAN_LIMIT", texto + extra, { recurso, limite, usados, renovaEm: renovaEm.toISOString(), plano: maiorPlano ? null : "pro", planoAtual, pacote: recurso !== "perguntas_dia" });
  }

  /**
   * Conta uma pergunta ao assistente. Chamar SÓ quando o modelo vai de fato responder (resposta montada só por código,
   * leitura de XML e telas de consulta não passam por aqui). Confere teto de gasto, teto diário, mês e janela semanal;
   * a pergunta extra do pacote entra depois da cota do mês e passa por cima da janela semanal. 402 PLAN_LIMIT com a
   * janela que acabou e quando renova. Devolve a reserva (null se o plano não limita) para desfazer se o turno falhar.
   */
  async countQuestion(userId: string, fonte: Exclude<FonteUso, "titulo">): Promise<ReservaPergunta | null> {
    const { planoId, features: f, maiorPlano } = await this.plans.limits(userId);
    if (f.perguntasMes === null && f.perguntasSemana === null && f.perguntasDia === null) return null;
    await this.assertCap(userId);
    const agora = this.clock();
    const r = this.repos.usoIa;
    const dia = this.dia(), sem = weekSP(agora), mes = monthSP(agora);
    const ambos: PerguntaTipo[] = ["pergunta", "pergunta_extra"];
    const cont = () => this.guarded(async () => ({
      d: await r.perguntas(userId, dia.ini, dia.fim, ambos),
      s: await r.perguntas(userId, sem.inicio, sem.fim, ["pergunta"]),
      m: await r.perguntas(userId, mes.inicio, mes.fim, ["pergunta"]),
      xu: await r.perguntas(userId, mes.inicio, mes.fim, ["pergunta_extra"]),
    }), { d: 0, s: 0, m: 0, xu: 0 });
    const c = await cont();
    if (f.perguntasDia !== null && c.d >= f.perguntasDia) {
      throw this.limitErr("perguntas_dia", f.perguntasDia, c.d, dia.fim, `Você chegou às ${f.perguntasDia} perguntas de hoje. Volte amanhã.`, maiorPlano, planoId);
    }
    const dentroMes = f.perguntasMes === null || c.m < f.perguntasMes;
    const dentroSemana = f.perguntasSemana === null || c.s < f.perguntasSemana;
    let tipo: PerguntaTipo = "pergunta";
    if (!dentroMes || !dentroSemana) {
      const extras = (await this.guarded(() => this.repos.pacotes.validas(userId, agora), 0)) - c.xu;
      if (extras <= 0) {
        if (!dentroMes) throw this.limitErr("perguntas_mes", f.perguntasMes!, c.m, mes.fim, `Você usou as ${pn(f.perguntasMes!, "pergunta", "perguntas")} deste mês do seu plano. Renova ${renovaMesPt(mes.renovaDia)}.`, maiorPlano, planoId);
        throw this.limitErr("perguntas_semana", f.perguntasSemana!, c.s, sem.fim, `Seu limite semanal de ${f.perguntasSemana} perguntas acabou. Renova ${renovaSemanaPt(sem.renovaDia)}.`, maiorPlano, planoId);
      }
      tipo = "pergunta_extra";
    }
    const id = "ia_" + randomBytes(8).toString("hex");
    await this.guarded(() => r.insert({ id, userId, ocorreuEm: agora, fonte, modelo: tipo, creditos: 0, refId: null }), undefined);
    // Pedidos em paralelo: conta de novo já com a reserva; passou do limite, devolve e recusa.
    const depois = await cont();
    if (f.perguntasDia !== null && depois.d > f.perguntasDia) {
      await this.desfazer({ id, tipo });
      throw this.limitErr("perguntas_dia", f.perguntasDia, depois.d - 1, dia.fim, `Você chegou às ${f.perguntasDia} perguntas de hoje. Volte amanhã.`, maiorPlano, planoId);
    }
    if (tipo === "pergunta" && ((f.perguntasMes !== null && depois.m > f.perguntasMes) || (f.perguntasSemana !== null && depois.s > f.perguntasSemana))) {
      await this.desfazer({ id, tipo });
      const mensal = f.perguntasMes !== null && depois.m > f.perguntasMes;
      throw mensal
        ? this.limitErr("perguntas_mes", f.perguntasMes!, depois.m - 1, mes.fim, `Você usou as ${pn(f.perguntasMes!, "pergunta", "perguntas")} deste mês do seu plano. Renova ${renovaMesPt(mes.renovaDia)}.`, maiorPlano, planoId)
        : this.limitErr("perguntas_semana", f.perguntasSemana!, depois.s - 1, sem.fim, `Seu limite semanal de ${f.perguntasSemana} perguntas acabou. Renova ${renovaSemanaPt(sem.renovaDia)}.`, maiorPlano, planoId);
    }
    return { id, tipo };
  }

  /** Devolve a pergunta reservada (o turno falhou antes de o modelo responder). */
  async desfazer(r: ReservaPergunta | null | undefined): Promise<void> {
    if (r) await this.guarded(() => this.repos.usoIa.removeReserva(r.id), undefined);
  }

  /** Checkout simulado do pacote avulso: perguntas extras até o fim do mês. */
  async comprarPacote(userId: string) {
    const mes = monthSP(this.clock());
    await this.repos.pacotes.insert({
      id: "pk_" + randomBytes(8).toString("hex"), userId, quantidade: PACOTE_PERGUNTAS.quantidade, precoCents: PACOTE_PERGUNTAS.precoCents,
      compradoEm: this.clock(), expiraEm: mes.fim, provider: "mock",
    });
    return this.resumo(userId);
  }

  /** Perguntas (mês, semana, dia, extras), arquivos, créditos, por fonte e as últimas 8 semanas (para o gráfico). */
  async resumo(userId: string) {
    const { planoId, features: f } = await this.plans.limits(userId);
    const agora = this.clock();
    const dia = this.dia(), sem = weekSP(agora), mes = monthSP(agora);
    const inicio8 = startOfDaySP(weekSP(new Date(sem.inicio.getTime() - 7 * 7 * DAY + 12 * 3_600_000)).dia);
    const ambos: PerguntaTipo[] = ["pergunta", "pergunta_extra"];
    const r = this.repos.usoIa;
    const d = await this.guarded(async () => ({
      pd: await r.perguntas(userId, dia.ini, dia.fim, ambos), ps: await r.perguntas(userId, sem.inicio, sem.fim, ["pergunta"]),
      pm: await r.perguntas(userId, mes.inicio, mes.fim, ["pergunta"]), xu: await r.perguntas(userId, mes.inicio, mes.fim, ["pergunta_extra"]),
      xc: await this.repos.pacotes.validas(userId, agora),
      cd: await r.creditos(userId, dia.ini, dia.fim), cs: await r.creditos(userId, sem.inicio, sem.fim),
      soma: await r.sum(userId, mes.inicio, mes.fim), fontes: await r.porFonte(userId, mes.inicio, mes.fim),
      sems: await r.porSemana(userId, inicio8, sem.fim),
    }), { pd: 0, ps: 0, pm: 0, xu: 0, xc: 0, cd: 0, cs: 0, soma: { creditos: 0, tokens: 0, turnos: 0 }, fontes: [] as { fonte: string; creditos: number }[], sems: [] as { semana: string; creditos: number; perguntas: number }[] });
    const arquivos = await this.plans.filesUsed(userId, mes.mes);
    const porSemana = new Map(d.sems.map((s) => [s.semana, s]));
    const semanas = Array.from({ length: 8 }, (_, i) => {
      const dia8 = weekSP(new Date(inicio8.getTime() + i * 7 * DAY + 12 * 3_600_000)).dia;
      return { semana: dia8, perguntas: porSemana.get(dia8)?.perguntas ?? 0, creditos: porSemana.get(dia8)?.creditos ?? 0 };
    });
    const fonte = (x: string) => d.fontes.find((y) => y.fonte === x)?.creditos ?? 0;
    return {
      plano: planoId,
      perguntas: {
        mes: { usadas: d.pm, limite: f.perguntasMes, percentual: pct(d.pm, f.perguntasMes), renovaEm: mes.fim.toISOString(), renovaTexto: renovaMesPt(mes.renovaDia) },
        semana: { usadas: d.ps, limite: f.perguntasSemana, percentual: pct(d.ps, f.perguntasSemana), inicio: sem.inicio.toISOString(), renovaEm: sem.fim.toISOString(), renovaDia: sem.renovaDia, renovaTexto: renovaSemanaPt(sem.renovaDia) },
        dia: { usadas: d.pd, limite: f.perguntasDia, renovaEm: dia.fim.toISOString() },
        extras: { comprados: d.xc, usados: Math.min(d.xu, d.xc), disponiveis: Math.max(0, d.xc - d.xu), expiraEm: mes.fim.toISOString() },
      },
      arquivos: { usados: arquivos, limite: f.arquivosPorMes, renovaEm: mes.fim.toISOString() },
      pacote: { ...PACOTE_PERGUNTAS },
      mes: { mes: mes.mes, creditos: d.soma.creditos, tokens: d.soma.tokens, turnos: d.soma.turnos },
      creditos: { hoje: d.cd, semana: d.cs, mes: d.soma.creditos, tetoDia: this.dailyCreditCap },
      porFonte: { chat: fonte("chat"), documento: fonte("documento"), titulo: fonte("titulo") },
      semanas,
    };
  }
}
