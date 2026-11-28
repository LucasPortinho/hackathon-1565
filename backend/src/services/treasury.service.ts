// Tesouraria: teto MEI, DAS e cofre Selic. Usa o ledger e as regras do banco.
import { computeAnnualRevenue, computeLimitStatus, dasMensal, aporteSugerido, simulateSelic } from "../engines/treasury.js";
import type { Repositories } from "../repositories/index.js";
import type { ProfileService } from "./profile.service.js";
import type { LedgerService } from "./ledger.service.js";
import type { ConfigService } from "./config.service.js";
import type { SettingsService } from "./settings.service.js";
import type { HttpClient } from "../integrations/http.js";
import { obterSelic } from "../chat/tools/common.js";
import type { ChatToolContext } from "../chat/types.js";

/** Taxa Selic usada nas telas: a do dia (mesma consulta do chat) ou a que a pessoa escolheu. */
export interface SelicTaxa {
  /** Decimal ao ano (0.1375 = 13,75%). */
  anual: number;
  /** Data da taxa (AAAA-MM-DD), quando a fonte informa. */
  data: string | null;
  /** "Banco Central", "BrasilAPI", "valor de reserva do Emprio" ou "escolhida por você". */
  fonte: string;
  /** true = nenhuma fonte ao vivo respondeu e vale o parâmetro de reserva. */
  reserva: boolean;
  /** true = a pessoa fixou a taxa em Conta. */
  escolhida: boolean;
}

const OK_TTL_MS = 6 * 3600_000;
const FAIL_TTL_MS = 10 * 60_000;

export class TreasuryService {
  constructor(
    private readonly deps: { profile: ProfileService; ledger: LedgerService; config: ConfigService; settings: SettingsService; repos: Repositories; http: HttpClient },
  ) {}

  private live: { dia: string; until: number; taxa: SelicTaxa } | null = null;

  /** Meta Selic ao vivo (BCB SGS 432 → BrasilAPI → parâmetro), com cache: 6 h quando respondeu, 10 min quando não. */
  async selicHoje(now: string): Promise<SelicTaxa> {
    if (this.live && this.live.dia === now && this.live.until > Date.now()) return this.live.taxa;
    const rules = await this.deps.config.loadRules();
    const s = await obterSelic({ now, http: this.deps.http, rules } as ChatToolContext);
    const fonte = s.reserva ? "valor de reserva do Emprio" : s.source.id === "BCB_SGS432" ? "Banco Central" : "BrasilAPI";
    const taxa: SelicTaxa = { anual: s.bps / 10000, data: s.data, fonte, reserva: s.reserva, escolhida: false };
    this.live = { dia: now, until: Date.now() + (s.reserva ? FAIL_TTL_MS : OK_TTL_MS), taxa };
    return taxa;
  }

  /** A taxa das telas: a escolhida pela pessoa em Conta, senão a do dia. */
  async selicDaConta(userId: string, now: string): Promise<SelicTaxa> {
    const settings = await this.deps.settings.get(userId);
    if (settings.selicAnual !== null && settings.selicAnual !== undefined) {
      return { anual: settings.selicAnual, data: null, fonte: "escolhida por você", reserva: false, escolhida: true };
    }
    return this.selicHoje(now);
  }

  async limit(userId: string, now: string) {
    const ano = Number(now.slice(0, 4));
    const [profile, rules, snap] = await Promise.all([
      this.deps.profile.get(userId), this.deps.config.loadRules(), this.deps.ledger.snapshot(userId, ano),
    ]);
    const acumulado = computeAnnualRevenue(snap, ano);
    return computeLimitStatus({ acumulado, ano, dataAbertura: profile.dataAbertura, now, params: rules.params });
  }

  async das(userId: string) {
    const [profile, rules] = await Promise.all([this.deps.profile.get(userId), this.deps.config.loadRules()]);
    return { valor: dasMensal(profile.tipoAtividade, rules.params), tipoAtividade: profile.tipoAtividade };
  }

  async aporte(userId: string, now: string) {
    const ano = Number(now.slice(0, 4));
    const [profile, rules, settings, snap] = await Promise.all([
      this.deps.profile.get(userId), this.deps.config.loadRules(), this.deps.settings.get(userId), this.deps.ledger.snapshot(userId, ano),
    ]);
    const acumulado = computeAnnualRevenue(snap, ano);
    return aporteSugerido({ acumulado, now, pctPoupanca: settings.pctPoupanca, tipo: profile.tipoAtividade, params: rules.params });
  }

  async selic(userId: string, input: { meses?: number; selicAnual?: number; aporteMensal?: number; now: string }) {
    const aporteMensal = input.aporteMensal ?? (await this.aporte(userId, input.now));
    const taxa = input.selicAnual !== undefined
      ? { anual: input.selicAnual, data: null, fonte: "informada no pedido", reserva: false, escolhida: true }
      : await this.selicDaConta(userId, input.now);
    return { ...simulateSelic({ aporteMensal, meses: input.meses ?? 12, selicAnual: taxa.anual }), taxa };
  }
}
