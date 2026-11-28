import type { AgentRunRequest } from "../src/contracts/index.js";
import type { ScenarioId } from "./fixtures/scenarios.js";
import { mathDriftHook } from "./fixtures/fault.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { SCENARIOS } from "./fixtures/scenarios.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { buildReplays } from "./fixtures/replays.js";
import { runAgent } from "../src/agent/graph.js";
import { defaultRules } from "../src/rules/from-defaults.js";

export const NOW = "2026-11-28";

/** Pedido do cenário. `faultInjection` (do roteiro) não vai no pedido: o chaos é um gancho de runAgent (chaosFor). */
export function requestFor(id: ScenarioId, overrides: Partial<AgentRunRequest> & { faultInjection?: null } = {}): AgentRunRequest {
  const { faultInjection: _f, ...rest } = overrides;
  return { input: { kind: "text", text: SCENARIOS[id].text }, profile: DEMO_PROFILE, ledger: buildDemoLedger(), now: NOW, ...rest };
}

/** O gancho de chaos do cenário (só o Caso 1 tem). */
export const chaosFor = (id: ScenarioId) => (SCENARIOS[id].faultInjection ? { firstExtraction: mathDriftHook } : {});

let counter = 0;
export function fakeClock() {
  let t = 0;
  return () => (t += 10);
}

/** Roda um cenário com roteiro (ou resposta customizada) sem banco. */
export function runReplayScenario(id: ScenarioId, responses?: unknown[]) {
  const model = new ReplayModelClient((responses ?? buildReplays()[id]) as never);
  return runAgent(requestFor(id), { rules: defaultRules(), model, now: NOW, runId: `r_test${++counter}`, clock: fakeClock(), ...chaosFor(id) });
}
