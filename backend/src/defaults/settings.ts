// Configurações de demonstração/tesouraria. Viram linhas `config` (key "setting.<nome>").
export interface SettingsValues {
  pctPoupanca: number;          // 0..1
  selicAnual: number;           // decimal
  chaosCaso1: boolean;          // liga o Chaos Mode no Caso 1
  demoNow: string | null;       // data de referência; null = data real (America/Sao_Paulo)
}
export const SETTINGS_DEFAULTS: SettingsValues = { pctPoupanca: 0.1, selicAnual: 0.1375, chaosCaso1: true, demoNow: "2026-11-28" };
