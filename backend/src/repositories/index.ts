import type { AppDb } from "../db/client.js";
import { ConfigRepo } from "./config.repo.js";
import { CnaeRepo, LegalRepo, TermRepo } from "./rules.repo.js";
import { AlertaRepo, ClienteRepo, DasRepo, LedgerRepo, ProfileRepo, RunRepo } from "./data.repo.js";
import { MonthlyUsageRepo, PlanRepo, SubscriptionRepo } from "./plan.repo.js";
import { PacoteRepo, UsoIaRepo } from "./uso-ia.repo.js";
import { AnexoRepo, ConversationRepo, PasswordResetRepo, SessionRepo, UsageRepo, UserRepo } from "./account.repo.js";

export function createRepositories(db: AppDb) {
  return {
    config: new ConfigRepo(db),
    cnaes: new CnaeRepo(db),
    terms: new TermRepo(db),
    legal: new LegalRepo(db),
    profile: new ProfileRepo(db),
    ledger: new LedgerRepo(db),
    runs: new RunRepo(db),
    das: new DasRepo(db),
    alertas: new AlertaRepo(db),
    clientes: new ClienteRepo(db),
    users: new UserRepo(db),
    sessions: new SessionRepo(db),
    conversations: new ConversationRepo(db),
    anexos: new AnexoRepo(db),
    usage: new UsageRepo(db),
    passwordResets: new PasswordResetRepo(db),
    plans: new PlanRepo(db),
    subscriptions: new SubscriptionRepo(db),
    monthlyUsage: new MonthlyUsageRepo(db),
    usoIa: new UsoIaRepo(db),
    pacotes: new PacoteRepo(db),
  };
}
export type Repositories = ReturnType<typeof createRepositories>;
