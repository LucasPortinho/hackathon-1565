// Seed idempotente: insere o que falta (não sobrescreve edições). Roda no boot e no `npm run db:seed`.
import { configDefaults, cnaeDefaults, legalBasisDefaults, termDefaults } from "../defaults/index.js";
import { DEMO_PROFILE, buildDemoLedger } from "../defaults/demo.js";
import type { Repositories } from "../repositories/index.js";

export async function seedDefaults(repos: Repositories): Promise<void> {
  await repos.config.insertMissing(configDefaults().map((r) => ({ ...r, description: r.description })));
  await repos.cnaes.insertMissing(cnaeDefaults.map((c) => ({ ...c, active: true })));
  await repos.terms.insertMissing(termDefaults.map((term) => ({ term, active: true })));
  await repos.legal.insertMissing(legalBasisDefaults.map((l) => ({ ...l, active: true })));
  if (!(await repos.profile.get())) await repos.profile.upsert(DEMO_PROFILE);
  if ((await repos.ledger.notas()).length === 0) await repos.ledger.insertNotas(buildDemoLedger().notas);
}
