// Composição das dependências (sem framework de DI): repositórios → serviços.
import type { AppDb } from "./db/client.js";
import { createRepositories } from "./repositories/index.js";
import { ConfigService } from "./services/config.service.js";
import { SettingsService } from "./services/settings.service.js";
import { ProfileService } from "./services/profile.service.js";
import { LedgerService } from "./services/ledger.service.js";
import { TreasuryService } from "./services/treasury.service.js";
import { CrmService } from "./services/crm.service.js";
import { RunService, type AgentDriver } from "./services/run.service.js";
import { createHttpClient, type HttpClient } from "./integrations/http.js";
import { DemoService } from "./services/demo.service.js";
import { ChatService } from "./chat/service.js";
import { AuthService } from "./services/auth.service.js";
import { ConversationService } from "./services/conversation.service.js";
import { AccountService } from "./services/account.service.js";
import { PendenciasService } from "./services/pendencias.service.js";
import { PlanService } from "./services/plan.service.js";
import { OnboardingService } from "./services/onboarding.service.js";
import type { ModelClient } from "./agent/model.js";

export function createContainer(db: AppDb, overrides: {
  chatModel?: () => ModelClient; titleModel?: () => ModelClient | null;
  /** Só testes: roteiro do agente de documentos no lugar da API. */
  agentDriver?: AgentDriver;
  /** Cliente HTTP das consultas externas (Selic, CNPJ, CNAE). Os testes passam um falso, sem rede. */
  http?: HttpClient;
} = {}) {
  const repos = createRepositories(db);
  const config = new ConfigService(repos);
  const settings = new SettingsService(repos);
  const profile = new ProfileService(repos);
  const ledger = new LedgerService(repos, { profile, config });
  const http = overrides.http ?? createHttpClient();
  const treasury = new TreasuryService({ profile, ledger, config, settings, repos, http });
  const crm = new CrmService({ ledger, profile, repos });
  const runs = new RunService({ repos, config, ledger, profile, settings, treasury, agentDriver: overrides.agentDriver });
  const demo = new DemoService({ repos, settings });
  const pendencias = new PendenciasService({ repos, config, profile, treasury, crm });
  const plans = new PlanService(repos);
  const chat = new ChatService({ config, ledger, profile, settings, runs, pendencias, crm, plans, http, chatModel: overrides.chatModel });
  const auth = new AuthService(repos);
  const onboarding = new OnboardingService({ repos, profile, plans, http });
  const conversations = new ConversationService(repos, { config, titleModel: overrides.titleModel });
  const account = new AccountService(repos);
  return { repos, services: { config, settings, profile, ledger, treasury, crm, runs, demo, chat, auth, conversations, account, pendencias, plans, onboarding } };
}
export type Container = ReturnType<typeof createContainer>;
export type Services = Container["services"];
