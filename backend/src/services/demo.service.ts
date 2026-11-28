// "Resetar Demo": volta dados, perfil e configurações de demonstração ao seed. Não mexe nas regras.
import { DEMO_PROFILE, buildDemoLedger } from "../defaults/demo.js";
import type { Repositories } from "../repositories/index.js";
import type { SettingsService } from "./settings.service.js";

export class DemoService {
  constructor(private readonly deps: { repos: Repositories; settings: SettingsService }) {}

  async reset() {
    const { repos, settings } = this.deps;
    await repos.runs.clear();
    await repos.ledger.clear();
    const demo = buildDemoLedger();
    await repos.ledger.insertNotas(demo.notas);
    await repos.profile.upsert(DEMO_PROFILE);
    await settings.resetToDefaults();
    return { ok: true, notas: demo.notas.length };
  }
}
