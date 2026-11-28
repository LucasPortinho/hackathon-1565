import type { SettingsService } from "./settings.service.js";

/** Data de hoje em America/Sao_Paulo (YYYY-MM-DD). */
export function todaySP(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Data de referência: a explícita, senão `setting.demoNow`, senão hoje. */
export async function resolveNow(explicit: string | undefined, settings: SettingsService): Promise<string> {
  if (explicit) return explicit;
  const s = await settings.get();
  return s.demoNow ?? todaySP();
}
