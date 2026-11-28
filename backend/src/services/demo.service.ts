// "Resetar Demo": volta os dados e o perfil desta conta, e as configurações de demonstração, ao seed. Não mexe nas regras.
import { DEMO_DAS_PAGOS, DEMO_PROFILE, buildDemoLedger } from "../defaults/demo.js";
import type { Repositories } from "../repositories/index.js";
import type { SettingsService } from "./settings.service.js";

export class DemoService {
  constructor(private readonly deps: { repos: Repositories; settings: SettingsService }) {}

  async reset(userId: string) {
    const { repos, settings } = this.deps;
    await repos.runs.clear(userId);
    await repos.ledger.clear(userId);
    await repos.clientes.clear(userId);
    const demo = buildDemoLedger();
    await repos.ledger.insertNotas(userId, demo.notas);
    await repos.profile.upsert(userId, DEMO_PROFILE);
    await repos.das.clear(userId);
    for (const d of DEMO_DAS_PAGOS) await repos.das.mark(userId, d.competencia, d.pagoEm, null);
    await repos.alertas.clear(userId);
    await settings.resetToDefaults();
    await repos.config.deleteUser(userId);
    return { ok: true, notas: demo.notas.length };
  }
}
