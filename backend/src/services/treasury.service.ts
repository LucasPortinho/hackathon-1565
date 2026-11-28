// Tesouraria: teto MEI, DAS e cofre Selic. Usa o ledger e as regras do banco.
import { computeAnnualRevenue, computeLimitStatus, dasMensal, aporteSugerido, simulateSelic } from "../engines/treasury.js";
import type { Repositories } from "../repositories/index.js";
import type { ProfileService } from "./profile.service.js";
import type { LedgerService } from "./ledger.service.js";
import type { ConfigService } from "./config.service.js";
import type { SettingsService } from "./settings.service.js";

export class TreasuryService {
  constructor(
    private readonly deps: { profile: ProfileService; ledger: LedgerService; config: ConfigService; settings: SettingsService; repos: Repositories },
  ) {}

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
    const settings = await this.deps.settings.get(userId);
    const aporteMensal = input.aporteMensal ?? (await this.aporte(userId, input.now));
    return simulateSelic({
      aporteMensal,
      meses: input.meses ?? 12,
      selicAnual: input.selicAnual ?? settings.selicAnual,
    });
  }
}
