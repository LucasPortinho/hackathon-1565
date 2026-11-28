// Composição das dependências (sem framework de DI): repositórios → serviços.
import type { AppDb } from "./db/client.js";
import { createRepositories } from "./repositories/index.js";
import { ConfigService } from "./services/config.service.js";
import { SettingsService } from "./services/settings.service.js";
import { ProfileService } from "./services/profile.service.js";
import { LedgerService } from "./services/ledger.service.js";
import { TreasuryService } from "./services/treasury.service.js";
import { CrmService } from "./services/crm.service.js";
import { RunService } from "./services/run.service.js";
import { DemoService } from "./services/demo.service.js";
import { ChatService } from "./chat/service.js";
import type { ModelClient } from "./agent/model.js";

export function createContainer(db: AppDb, overrides: { chatModel?: () => ModelClient } = {}) {
  const repos = createRepositories(db);
  const config = new ConfigService(repos);
  const settings = new SettingsService(repos);
  const profile = new ProfileService(repos);
  const ledger = new LedgerService(repos);
  const treasury = new TreasuryService({ profile, ledger, config, settings, repos });
  const crm = new CrmService({ ledger, profile });
  const runs = new RunService({ repos, config, ledger, profile, settings, treasury });
  const demo = new DemoService({ repos, settings });
  const chat = new ChatService({ config, ledger, profile, settings, runs, chatModel: overrides.chatModel });
  return { repos, services: { config, settings, profile, ledger, treasury, crm, runs, demo, chat } };
}
export type Container = ReturnType<typeof createContainer>;
export type Services = Container["services"];
