// Planos e assinatura. Sem pagamento: o "checkout" é simulado (provider "mock") e ativa o plano na hora.
// Quem não tem assinatura ativa está no Grátis. Os limites aplicados vêm de plans.features.
import { randomBytes } from "node:crypto";
import type { PlanFeatures } from "../db/schema.js";
import type { Repositories } from "../repositories/index.js";
import type { PlanRow, SubscriptionRow } from "../repositories/plan.repo.js";
import { FREE_PLAN_ID, LEGACY_FEATURES, PLAN_DEFAULTS } from "../defaults/plans.js";
import { HttpError, isMissingTable, isUniqueViolation, notFound } from "./errors.js";
import { todaySP } from "./clock.js";

export type RecursoPlano = "cobrancaWhatsapp" | "minutas" | "reservaSelic";

/** Plano no formato da landing (Pricing.jsx) e da escolha de plano no app. */
export interface PlanView {
  slug: string;
  name: string;
  /** "R$ 19,90", "R$ 0" */
  price: string;
  /** "por mês", "para sempre" */
  per: string;
  priceCents: number;
  interval: "month" | "forever";
  lead: string;
  features: string[];
  /** Limites e recursos aplicados pelo servidor. null = sem limite. */
  limits: { mensagensPorDia: number | null; arquivosPorMes: number | null; cobrancaWhatsapp: boolean; minutas: boolean; reservaSelic: boolean };
}

const RECURSO_PT: Record<RecursoPlano, string> = {
  cobrancaWhatsapp: "A cobrança pronta para o WhatsApp faz parte do Pro.",
  minutas: "A minuta de contestação para cartas e notificações faz parte do Pro.",
  reservaSelic: "A reserva na Selic e a projeção do ano fazem parte do Pro.",
};
export const UPSELL = "Para usar, assine o Pro em Conta › Plano (nesta demonstração, sem cobrança).";
export const mensagemRecurso = (r: RecursoPlano) => `${RECURSO_PT[r]} ${UPSELL}`;

const brl = (c: number) => (c === 0 ? "R$ 0" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(c / 100).replace(/ /g, " "));
const finite = (n: number | null) => (n === null || !Number.isFinite(n) ? null : n);

export function toPlanView(p: Pick<PlanRow, "id" | "name" | "priceCents" | "interval" | "lead" | "highlights" | "features">): PlanView {
  return {
    slug: p.id, name: p.name, price: brl(p.priceCents), per: p.interval === "month" ? "por mês" : "para sempre",
    priceCents: p.priceCents, interval: p.interval, lead: p.lead, features: p.highlights,
    limits: { ...p.features, mensagensPorDia: finite(p.features.mensagensPorDia), arquivosPorMes: finite(p.features.arquivosPorMes) },
  };
}

/** Análise cuja minuta o plano não inclui: o prazo e os dados da notificação ficam; o texto da minuta sai. */
export function redactRun<T extends { deliverable?: unknown }>(run: T, features: Pick<PlanFeatures, "minutas"> | undefined): T {
  const d = run.deliverable as { kind?: string; peticao?: Record<string, unknown>; textoCopiavel?: string } | null | undefined;
  if (!d || d.kind !== "PETICAO_ADMINISTRATIVA" || !features || features.minutas) return run;
  return {
    ...run,
    deliverable: { ...d, textoCopiavel: "", bloqueadoPlano: { recurso: "minutas", mensagem: mensagemRecurso("minutas") },
      peticao: { ...d.peticao, dosFatos: "", doDireito: [], dosPedidos: [], qualificacao: "", enderecamento: "" } },
  };
}

/** Catálogo do código, para quando o banco ainda não tem a tabela (e para a landing estática). */
const FALLBACK_CATALOG = PLAN_DEFAULTS.map((p) => toPlanView({ ...p }));

function addMonth(d: Date): Date {
  const n = new Date(d);
  n.setUTCMonth(n.getUTCMonth() + 1);
  return n;
}

/** Checkout simulado: em produção só com BILLING_MODE=mock (sem provedor de pagamento, não se cobra nada de verdade). */
const mockBillingAllowed = () => process.env.BILLING_MODE?.trim() === "mock" || process.env.NODE_ENV !== "production";

interface Resolved { plan: PlanRow | null; subscription: SubscriptionRow | null; features: PlanFeatures; legacy: boolean }

export class PlanService {
  constructor(private readonly repos: Repositories, private readonly clock: () => Date = () => new Date()) {}

  /** Lê com tolerância à falta das tabelas (Neon antes da migração 0008): nada é limitado pelo plano. */
  private async guarded<T>(fn: () => Promise<T>, fallback: () => T): Promise<T> {
    try { return await fn(); } catch (err) {
      if (!isMissingTable(err, "plans") && !isMissingTable(err, "subscriptions") && !isMissingTable(err, "uso_mensal")) throw err;
      console.warn("planos: tabelas ausentes (rode a migração 0008); sem limites de plano.");
      return fallback();
    }
  }

  async catalog(): Promise<PlanView[]> {
    return this.guarded(async () => {
      const rows = await this.repos.plans.list();
      return rows.length ? rows.map(toPlanView) : FALLBACK_CATALOG;
    }, () => FALLBACK_CATALOG);
  }

  private async resolve(userId: string): Promise<Resolved> {
    return this.guarded<Resolved>(async () => {
      let sub = await this.repos.subscriptions.active(userId);
      // Mock: sem cobrança, o período pago se renova sozinho ao vencer.
      if (sub?.currentPeriodEnd && sub.currentPeriodEnd <= this.clock()) {
        let end = sub.currentPeriodEnd;
        while (end <= this.clock()) end = addMonth(end);
        await this.repos.subscriptions.setPeriodEnd(sub.id, end);
        sub = { ...sub, currentPeriodEnd: end };
      }
      const plan = (sub && (await this.repos.plans.get(sub.planId))) || (await this.repos.plans.get(FREE_PLAN_ID)) || null;
      const features = plan?.features ?? PLAN_DEFAULTS[0].features;
      return { plan, subscription: sub ?? null, features, legacy: false };
    }, () => ({ plan: null, subscription: null, features: LEGACY_FEATURES, legacy: true }));
  }

  async features(userId: string): Promise<PlanFeatures> { return (await this.resolve(userId)).features; }

  /** Plano atual, assinatura e uso de hoje e do mês. */
  async summary(userId: string) {
    const r = await this.resolve(userId);
    const dia = todaySP();
    const mes = dia.slice(0, 7);
    const plano = r.plan ? toPlanView(r.plan) : FALLBACK_CATALOG[0];
    const arquivos = await this.guarded(() => this.repos.monthlyUsage.get(userId, mes, "arquivos"), () => 0);
    return {
      plano,
      assinatura: r.subscription && {
        id: r.subscription.id, status: r.subscription.status, provider: r.subscription.provider,
        iniciadaEm: r.subscription.startedAt, renovaEm: r.subscription.currentPeriodEnd,
      },
      uso: {
        dia, mensagensHoje: await this.repos.usage.get(userId, dia), mensagensPorDia: finite(r.features.mensagensPorDia),
        mes, arquivosNoMes: arquivos, arquivosPorMes: finite(r.features.arquivosPorMes),
      },
      ...(r.legacy ? { semLimites: true } : {}),
    };
  }

  /** Checkout simulado: troca o plano na hora. O anterior fica no histórico como CANCELED. */
  async subscribe(userId: string, planId: string) {
    const plan = await this.repos.plans.get(planId);
    if (!plan || !plan.active) throw notFound(`Plano não encontrado: ${planId}`);
    if (plan.priceCents > 0 && !mockBillingAllowed()) {
      throw new HttpError(501, "BILLING_UNAVAILABLE", "A cobrança de planos pagos ainda não está disponível.");
    }
    const atual = await this.repos.subscriptions.active(userId);
    if (atual?.planId === planId) return this.summary(userId);
    const now = this.clock();
    try {
      await this.repos.subscriptions.cancelActive(userId, now);
      await this.repos.subscriptions.insert({
        id: "sub_" + randomBytes(8).toString("hex"), userId, planId, status: "ACTIVE", startedAt: now,
        currentPeriodEnd: plan.interval === "month" ? addMonth(now) : null, provider: "mock",
      });
    } catch (err) {
      // Duas assinaturas ao mesmo tempo: a outra venceu o índice único. Idempotente: devolve a assinatura atual.
      if (!isUniqueViolation(err)) throw err;
    }
    return this.summary(userId);
  }

  /** Concede um plano sem checkout (uso interno: seed da conta de demonstração). Não passa pela trava de cobrança. */
  async grant(userId: string, planId: string) {
    const plan = await this.repos.plans.get(planId);
    if (!plan) throw notFound(`Plano não encontrado: ${planId}`);
    const atual = await this.repos.subscriptions.active(userId);
    if (atual?.planId === planId) return;
    const now = this.clock();
    await this.repos.subscriptions.cancelActive(userId, now);
    await this.repos.subscriptions.insert({
      id: "sub_" + randomBytes(8).toString("hex"), userId, planId, status: "ACTIVE", startedAt: now,
      currentPeriodEnd: plan.interval === "month" ? addMonth(now) : null, provider: "grant",
    });
  }

  /** Cancela na hora e volta ao Grátis (sem cobrança, não há período pago a respeitar). */
  async cancel(userId: string) {
    const atual = await this.repos.subscriptions.active(userId);
    if (!atual || atual.planId === FREE_PLAN_ID) throw new HttpError(409, "NO_PAID_PLAN", "Você já está no plano Grátis.");
    return this.subscribe(userId, FREE_PLAN_ID);
  }

  /** Conta nova ou do seed: começa no Grátis, com registro explícito. Idempotente. */
  async ensureFree(userId: string): Promise<void> {
    if (await this.repos.subscriptions.active(userId)) return;
    await this.repos.subscriptions.insert({ id: "sub_" + randomBytes(8).toString("hex"), userId, planId: FREE_PLAN_ID, status: "ACTIVE", startedAt: this.clock(), provider: "mock" });
  }

  /** 402 PLAN_REQUIRED se o plano da conta não tem o recurso. */
  async require(userId: string, recurso: RecursoPlano): Promise<void> {
    if ((await this.features(userId))[recurso]) return;
    throw new HttpError(402, "PLAN_REQUIRED", mensagemRecurso(recurso), { recurso, plano: "pro" });
  }

  /** Limite diário de mensagens do plano (usado pelo hook de segurança). */
  async dailyLimit(userId: string): Promise<{ limite: number; planoId: string; maiorPlano: boolean }> {
    const r = await this.resolve(userId);
    const catalog = await this.catalog();
    const maior = Math.max(...catalog.map((p) => p.limits.mensagensPorDia ?? Number.POSITIVE_INFINITY));
    return { limite: r.features.mensagensPorDia, planoId: r.plan?.id ?? FREE_PLAN_ID, maiorPlano: r.legacy || r.features.mensagensPorDia >= maior };
  }

  /**
   * Arquivo lido no chat: reserva a unidade da cota do mês ANTES da chamada ao modelo (soma e confere numa operação,
   * sem corrida entre pedidos). Passou do limite: devolve a unidade e responde 402 PLAN_LIMIT. Devolve o mês reservado,
   * para quem chamou poder desfazer com releaseFile se a leitura falhar.
   */
  async reserveFile(userId: string): Promise<string> {
    const f = await this.features(userId);
    const mes = todaySP().slice(0, 7);
    const usados = await this.guarded(() => this.repos.monthlyUsage.hit(userId, mes, "arquivos"), () => 0);
    if (f.arquivosPorMes !== null && usados > f.arquivosPorMes) {
      await this.releaseFile(userId, mes);
      throw new HttpError(402, "PLAN_LIMIT", `Você já leu ${f.arquivosPorMes} arquivos este mês, o limite do plano Grátis. No Pro, a leitura de arquivos não tem limite. ${UPSELL}`,
        { recurso: "arquivos", limite: f.arquivosPorMes, usados: usados - 1, plano: "pro" });
    }
    return mes;
  }
  async releaseFile(userId: string, mes: string): Promise<void> {
    await this.guarded(() => this.repos.monthlyUsage.release(userId, mes, "arquivos"), () => undefined);
  }
}
