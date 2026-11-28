// Configurações de tesouraria (chaves "setting.*") e a data de referência dos testes.
import { z } from "zod";
import { SETTINGS_DEFAULTS, type SettingsValues } from "../defaults/settings.js";
import type { Repositories } from "../repositories/index.js";
import { HttpError } from "./errors.js";

const settingsPatch = z.object({
  pctPoupanca: z.number().min(0).max(1).optional(),
  /** null volta para a taxa do dia. */
  selicAnual: z.number().min(0).max(1).nullable().optional(),
  demoNow: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});
export type SettingsPatch = z.infer<typeof settingsPatch>;

/** Preferências de cada conta. demoNow vale para a aplicação toda e só muda com o token. */
export const USER_SETTINGS = ["pctPoupanca", "selicAnual"] as const;
const userKey = (userId: string, k: string) => `user.${userId}.setting.${k}`;

export class SettingsService {
  constructor(private readonly repos: Repositories) {}

  /** Com userId: as preferências da conta sobrepõem as globais. */
  async get(userId?: string): Promise<SettingsValues> {
    const out = { ...SETTINGS_DEFAULTS } as Record<string, unknown>;
    // Em paralelo: cada leitura é uma ida ao banco (~170 ms no Neon).
    const keys = Object.keys(SETTINGS_DEFAULTS);
    const [globals, own] = await Promise.all([
      Promise.all(keys.map((k) => this.repos.config.get(`setting.${k}`))),
      userId ? Promise.all(USER_SETTINGS.map((k) => this.repos.config.get(userKey(userId, k)))) : Promise.resolve([] as unknown[]),
    ]);
    keys.forEach((k, i) => {
      if (globals[i] === undefined) throw new HttpError(500, "CONFIG_MISSING", `setting.${k} ausente. Rode o seed.`);
      out[k] = globals[i];
    });
    USER_SETTINGS.forEach((k, i) => { if (own[i] !== undefined) out[k] = own[i]; });
    return out as unknown as SettingsValues;
  }

  /** Preferências da conta vão para ela; demoNow (só com o token, conferido no controller) é global. */
  async update(patch: unknown, userId?: string): Promise<SettingsValues> {
    const parsed = settingsPatch.safeParse(patch);
    if (!parsed.success) throw new HttpError(400, "BAD_REQUEST", parsed.error.message);
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v === undefined) continue;
      const own = userId && (USER_SETTINGS as readonly string[]).includes(k);
      await this.repos.config.upsert(own ? userKey(userId, k) : `setting.${k}`, v);
    }
    return this.get(userId);
  }

  /** Volta as configurações globais ao padrão. A data de referência (demoNow, dos scripts e testes) fica como está. */
  async resetToDefaults(): Promise<void> {
    for (const [k, v] of Object.entries(SETTINGS_DEFAULTS)) if (k !== "demoNow") await this.repos.config.upsert(`setting.${k}`, v);
  }
}
