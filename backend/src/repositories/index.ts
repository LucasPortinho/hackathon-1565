import type { AppDb } from "../db/client.js";
import { ConfigRepo } from "./config.repo.js";
import { CnaeRepo, LegalRepo, TermRepo } from "./rules.repo.js";
import { AlertaRepo, DasRepo, LedgerRepo, ProfileRepo, RunRepo } from "./data.repo.js";
import { ConversationRepo, SessionRepo, UsageRepo, UserRepo } from "./account.repo.js";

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
    users: new UserRepo(db),
    sessions: new SessionRepo(db),
    conversations: new ConversationRepo(db),
    usage: new UsageRepo(db),
  };
}
export type Repositories = ReturnType<typeof createRepositories>;
