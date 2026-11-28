// Seed idempotente: insere o que falta (não sobrescreve edições). Roda no boot e no `npm run db:seed`.
import { configDefaults, cnaeDefaults, legalBasisDefaults, termDefaults } from "../defaults/index.js";
import { DEMO_DAS_PAGOS, DEMO_PROFILE, DEMO_USER, buildDemoLedger, demoPassword } from "../defaults/demo.js";

export { DEMO_USER };
import type { Repositories } from "../repositories/index.js";
import { createHash } from "node:crypto";
import { AuthService } from "../services/auth.service.js";


import { PLAN_DEFAULTS } from "../defaults/plans.js";
import { PlanService } from "../services/plan.service.js";

export async function seedDefaults(repos: Repositories): Promise<void> {
  await repos.config.insertMissing(configDefaults().map((r) => ({ ...r, description: r.description })));
  await syncPrompts(repos);
  await repos.cnaes.insertMissing(cnaeDefaults.map((c) => ({ ...c, active: true })));
  await repos.terms.insertMissing(termDefaults.map((term) => ({ term, active: true })));
  await repos.legal.insertMissing(legalBasisDefaults.map((l) => ({ ...l, active: true })));
  // Conta da demonstração e o MEI dela. Dados de antes das contas (sem dono) passam a ser dela.
  // Planos (o catálogo segue o código): vale para qualquer ambiente.
  await repos.plans.upsert(PLAN_DEFAULTS.map((p) => ({ ...p, active: true })));
  const auth = new AuthService(repos);
  const senha = demoPassword();
  if (senha) await auth.ensureUser(DEMO_USER.email, DEMO_USER.nome, senha);
  else if (!(await auth.demoUser())) {
    // Produção sem DEMO_USER_PASSWORD: nada de conta pública com a senha padrão.
    console.warn("seed: DEMO_USER_PASSWORD ausente em produção; conta da demonstração não criada.");
    return;
  }
  const demo = (await auth.demoUser())!;
  await repos.profile.adoptLegacy(demo.id);
  await repos.ledger.adoptOrphans(demo.id);
  await repos.runs.adoptOrphans(demo.id);
  if (!(await repos.profile.get(demo.id))) await repos.profile.upsert(demo.id, DEMO_PROFILE);
  if ((await repos.ledger.notas(demo.id)).length === 0) await repos.ledger.insertNotas(demo.id, buildDemoLedger().notas);
  // A conta da demonstração mostra o produto inteiro: fica no Pro (concedido, sem checkout).
  await new PlanService(repos).grant(demo.id, "pro");
  if ((await repos.das.all(demo.id)).length === 0) for (const d of DEMO_DAS_PAGOS) await repos.das.mark(demo.id, d.competencia, d.pagoEm, null);
}

/**
 * Prompts seguem o código: quando os textos padrão mudam (hash diferente), o seed atualiza prompt.* no banco.
 * Exceção: se um admin editou os prompts pela API (prompt.personalizado), nada é sobrescrito.
 */
export async function syncPrompts(repos: Repositories): Promise<void> {
  const rows = configDefaults().filter((r) => r.key === "prompt.system" || r.key.startsWith("prompt.tool."));
  const versao = createHash("sha256").update(JSON.stringify(rows.map((r) => [r.key, r.value]))).digest("hex").slice(0, 16);
  if ((await repos.config.get("prompt.personalizado")) === true) return;
  if ((await repos.config.get("prompt.versao")) === versao) return;
  for (const r of rows) await repos.config.upsert(r.key, r.value, r.description);
  await repos.config.upsert("prompt.versao", versao, "Hash dos prompts padrão aplicados pelo seed");
}
