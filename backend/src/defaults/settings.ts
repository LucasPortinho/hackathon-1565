// Configurações de tesouraria. Viram linhas `config` (key "setting.<nome>").
export interface SettingsValues {
  pctPoupanca: number;          // 0..1
  /** Selic escolhida pela pessoa (decimal). null = taxa do dia (Banco Central). */
  selicAnual: number | null;
  /** Data de referência fixa, só para scripts e testes (muda com o token de administração). null = data real (America/Sao_Paulo). */
  demoNow: string | null;
}
export const SETTINGS_DEFAULTS: SettingsValues = { pctPoupanca: 0.1, selicAnual: null, demoNow: null };
