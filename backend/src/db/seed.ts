// Seed idempotente: insere o que falta (não sobrescreve edições). Roda no boot e no `npm run db:seed`.
import { configDefaults, cnaeDefaults, legalBasisDefaults, termDefaults } from "../defaults/index.js";
import { DEMO_DAS_PAGOS, DEMO_PROFILE, DEMO_USER, buildDemoLedger } from "../defaults/demo.js";

export { DEMO_USER };
import type { Repositories } from "../repositories/index.js";
import { AuthService } from "../services/auth.service.js";


export async function seedDefaults(repos: Repositories): Promise<void> {
  await repos.config.insertMissing(configDefaults().map((r) => ({ ...r, description: r.description })));
  await repos.cnaes.insertMissing(cnaeDefaults.map((c) => ({ ...c, active: true })));
  await repos.terms.insertMissing(termDefaults.map((term) => ({ term, active: true })));
  await repos.legal.insertMissing(legalBasisDefaults.map((l) => ({ ...l, active: true })));
  // Conta da demonstração e o MEI dela. Dados de antes das contas (sem dono) passam a ser dela.
  const auth = new AuthService(repos);
  await auth.ensureUser(DEMO_USER.email, DEMO_USER.nome, DEMO_USER.password);
  const demo = (await auth.demoUser())!;
  await repos.profile.adoptLegacy(demo.id);
  await repos.ledger.adoptOrphans(demo.id);
  await repos.runs.adoptOrphans(demo.id);
  if (!(await repos.profile.get(demo.id))) await repos.profile.upsert(demo.id, DEMO_PROFILE);
  if ((await repos.ledger.notas(demo.id)).length === 0) await repos.ledger.insertNotas(demo.id, buildDemoLedger().notas);
  if ((await repos.das.all(demo.id)).length === 0) for (const d of DEMO_DAS_PAGOS) await repos.das.mark(demo.id, d.competencia, d.pagoEm, null);
}
