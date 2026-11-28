// Agente de documentos nos testes: o texto de um cenário roda com o roteiro gravado dele (e o chaos do Caso 1).
// Injetado no container (createContainer(db, { agentDriver: scenarioDriver })); em produção não existe.
import type { AgentInput } from "../../src/contracts/index.js";
import { SCENARIOS, SCENARIO_IDS } from "./scenarios.js";
import { buildReplays } from "./replays.js";
import { isScenarioInput } from "./match.js";
import { ReplayModelClient } from "./model.js";
import { mathDriftHook } from "./fault.js";

export function scenarioDriver(input: AgentInput) {
  const id = SCENARIO_IDS.find((x) => isScenarioInput(input, SCENARIOS[x].text));
  if (!id) return undefined;
  return { model: new ReplayModelClient(buildReplays()[id]), ...(SCENARIOS[id].faultInjection ? { firstExtraction: mathDriftHook } : {}) };
}

/** Rede desligada nos testes: as consultas externas caem na reserva sem esperar timeout. */
export const offlineHttp = { async getJson() { return { ok: false, status: 0, ms: 0, from: "rede" as const }; } };

/** Dependências de teste do container: roteiro do agente de documentos e rede desligada. */
export const TEST_DEPS = { agentDriver: scenarioDriver, http: offlineHttp };

/** Data fixa dos testes (o app usa a data real; esta é a sobreposição de scripts e testes). */
export const TEST_NOW = "2026-11-28";
