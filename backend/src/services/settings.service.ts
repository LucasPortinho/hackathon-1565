// Configurações de tesouraria/demo (chaves "setting.*").
import { z } from "zod";
import { SETTINGS_DEFAULTS, type SettingsValues } from "../defaults/settings.js";
import type { Repositories } from "../repositories/index.js";
import { HttpError } from "./errors.js";

const settingsPatch = z.object({
  pctPoupanca: z.number().min(0).max(1).optional(),
  selicAnual: z.number().min(0).max(1).optional(),
  chaosCaso1: z.boolean().optional(),
  demoNow: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});
export type SettingsPatch = z.infer<typeof settingsPatch>;

export class SettingsService {
  constructor(private readonly repos: Repositories) {}

  async get(): Promise<SettingsValues> {
    const out = { ...SETTINGS_DEFAULTS } as Record<string, unknown>;
    for (const k of Object.keys(SETTINGS_DEFAULTS)) {
      const v = await this.repos.config.get(`setting.${k}`);
      if (v === undefined) throw new HttpError(500, "CONFIG_MISSING", `setting.${k} ausente. Rode o seed.`);
      out[k] = v;
    }
    return out as unknown as SettingsValues;
  }

  async update(patch: unknown): Promise<SettingsValues> {
    const parsed = settingsPatch.safeParse(patch);
    if (!parsed.success) throw new HttpError(400, "BAD_REQUEST", parsed.error.message);
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v !== undefined) await this.repos.config.upsert(`setting.${k}`, v);
    }
    return this.get();
  }

  async resetToDefaults(): Promise<void> {
    for (const [k, v] of Object.entries(SETTINGS_DEFAULTS)) await this.repos.config.upsert(`setting.${k}`, v);
  }
}
