// Mapa de rotas. Cada arquivo registra os caminhos e delega aos controllers.
import type { FastifyInstance } from "fastify";
import type { Services } from "../container.js";
import { agentController } from "../controllers/agent.controller.js";
import { runsController } from "../controllers/runs.controller.js";
import { ledgerController } from "../controllers/ledger.controller.js";
import { treasuryController } from "../controllers/treasury.controller.js";
import { crmController } from "../controllers/crm.controller.js";
import { configController } from "../controllers/config.controller.js";
import { chatController } from "../controllers/chat.controller.js";
import { profileController, settingsController, demoController } from "../controllers/profile.controller.js";

export function registerRoutes(app: FastifyInstance, s: Services) {
  app.get("/health", async () => ({ ok: true }));

  const agent = agentController(s);
  app.get("/api/scenarios", agent.scenarios);
  app.post("/api/agent", agent.run);

  app.post("/api/chat", chatController(s).send);

  const runs = runsController(s);
  app.get("/api/runs", runs.list);
  app.get("/api/runs/:id", runs.get);
  app.post("/api/runs/:id/confirm", runs.confirm);
  app.get("/api/audit/summary", runs.audit);

  const ledger = ledgerController(s);
  app.get("/api/ledger", ledger.list);
  app.post("/api/ledger/notas/:id/pagar", ledger.markPaid);

  const treasury = treasuryController(s);
  app.get("/api/treasury/limit", treasury.limit);
  app.get("/api/treasury/das", treasury.das);
  app.get("/api/treasury/aporte", treasury.aporte);
  app.get("/api/treasury/selic", treasury.selic);

  const crm = crmController(s);
  app.get("/api/crm/clients", crm.clients);
  app.get("/api/crm/clients/:key/cobranca", crm.cobranca);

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
