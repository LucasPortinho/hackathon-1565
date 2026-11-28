// Mapa de rotas. Cada arquivo registra os caminhos e delega aos controllers.
import type { FastifyInstance } from "fastify";
import type { Services } from "../container.js";
import { agentController } from "../controllers/agent.controller.js";
import { runsController } from "../controllers/runs.controller.js";
import { ledgerController } from "../controllers/ledger.controller.js";
import { treasuryController } from "../controllers/treasury.controller.js";
import { crmController } from "../controllers/crm.controller.js";
import { configController } from "../controllers/config.controller.js";
import { anexosController } from "../controllers/anexos.controller.js";
import { documentosController } from "../controllers/documentos.controller.js";
import { chatController } from "../controllers/chat.controller.js";
import { pendenciasController } from "../controllers/pendencias.controller.js";
import { planController } from "../controllers/plan.controller.js";
import { onboardingController } from "../controllers/onboarding.controller.js";
import { profileController, settingsController, demoController } from "../controllers/profile.controller.js";
import { accountController, authController, conversationsController } from "../controllers/account.controller.js";

export function registerRoutes(app: FastifyInstance, s: Services) {
  app.get("/health", async () => ({ ok: true }));

  const agent = agentController(s);
  app.post("/api/agent", agent.run);

  const auth = authController(s);
  app.post("/api/auth/login", auth.login);
  app.post("/api/auth/logout", auth.logout);
  app.get("/api/auth/me", auth.me);
  app.post("/api/auth/signup", auth.signup);
  app.post("/api/auth/forgot", auth.forgot);
  app.post("/api/auth/reset", auth.reset);

  const onboarding = onboardingController(s);
  app.get("/api/onboarding/cnpj/:cnpj", onboarding.cnpj);
  app.post("/api/onboarding", onboarding.complete);
  app.post("/api/onboarding/pular", onboarding.skip);

  const account = accountController(s);
  app.get("/api/privacy", account.privacy);
  app.post("/api/account/privacy", account.acceptPrivacy);
  app.get("/api/account/export", account.export);
  app.delete("/api/account", account.remove);
  app.post("/api/admin/retencao", account.purge);

  const conv = conversationsController(s);
  app.get("/api/conversations", conv.list);
  app.delete("/api/conversations", conv.removeAll);
  app.get("/api/conversations/:id", conv.get);
  app.delete("/api/conversations/:id", conv.remove);
  app.post("/api/conversations/:id/messages/:messageId/decision", conv.decide);

  app.post("/api/chat", chatController(s).send);
  app.get("/api/anexos/:id", anexosController(s).get);

  const docs = documentosController(s);
  app.get("/api/documentos", docs.list);
  app.post("/api/documentos", docs.upload);
  app.patch("/api/documentos/:id", docs.patch);
  app.delete("/api/documentos/:id", docs.remove);

  const runs = runsController(s);
  app.get("/api/runs", runs.list);
  app.get("/api/runs/:id", runs.get);
  app.post("/api/runs/:id/confirm", runs.confirm);
  app.post("/api/runs/:id/desfazer", runs.undo);
  app.get("/api/audit/summary", runs.audit);

  const ledger = ledgerController(s);
  app.get("/api/ledger", ledger.list);
  app.post("/api/ledger/notas", ledger.createNota);
  app.post("/api/ledger/despesas", ledger.createDespesa);
  app.post("/api/ledger/notas/:id/pagar", ledger.markPaid);
  app.patch("/api/ledger/notas/:id", ledger.updateNota);
  app.delete("/api/ledger/notas/:id", ledger.removeNota);
  app.patch("/api/ledger/despesas/:id", ledger.updateDespesa);
  app.delete("/api/ledger/despesas/:id", ledger.removeDespesa);

  const pend = pendenciasController(s);
  app.get("/api/das", pend.das);
  app.post("/api/das/:competencia/pago", pend.marcarDas);
  app.delete("/api/das/:competencia/pago", pend.desmarcarDas);
  app.get("/api/alertas", pend.alertas);
  app.post("/api/alertas/:chave/dispensar", pend.dispensar);

  const plan = planController(s);
  app.get("/api/plans", plan.list);
  app.get("/api/subscription", plan.current);
  app.post("/api/subscription", plan.subscribe);
  app.post("/api/subscription/cancel", plan.cancel);
  app.get("/api/uso", plan.uso);
  app.post("/api/pacotes", plan.buyPack);

  const treasury = treasuryController(s);
  app.get("/api/treasury/limit", treasury.limit);
  app.get("/api/treasury/das", treasury.das);
  app.get("/api/treasury/aporte", treasury.aporte);
  app.get("/api/treasury/selic", treasury.selic);

  const crm = crmController(s);
  app.get("/api/crm/clients", crm.clients);
  app.get("/api/crm/clients/:key/cobranca", crm.cobranca);
  app.post("/api/crm/clients", crm.create);
  app.patch("/api/crm/clients/:id", crm.update);
  app.delete("/api/crm/clients/:id", crm.remove);

  const profile = profileController(s);
  app.get("/api/profile", profile.get);
  app.put("/api/profile", profile.update);

  const settings = settingsController(s);
  app.get("/api/settings", settings.get);
  app.put("/api/settings", settings.update);

  const demo = demoController(s);
  app.post("/api/demo/reset", demo.reset);

  const config = configController(s);
  app.get("/api/config", config.get);
  app.put("/api/config/parameters/:name", config.setParameter);
  app.put("/api/config/prompts/system", config.setSystemPrompt);
  app.put("/api/config/prompts/tools/:tool", config.setToolPrompt);
  app.put("/api/config/cnaes/:cnae", config.upsertCnae);
  app.delete("/api/config/cnaes/:cnae", config.deleteCnae);
  app.put("/api/config/restricted-terms/:term", config.setTerm);
  app.put("/api/config/legal-basis/:id", config.setLegal);
  app.put("/api/config/peticao-iss-fundamentos", config.setFundamentos);
}
