import type { AgentRunRequest, ScenarioId } from "../src/contracts/index.js";
import { DEMO_PROFILE, buildDemoLedger } from "../src/defaults/demo.js";
import { SCENARIOS } from "../src/demo/scenarios.js";
import { ReplayModelClient } from "../src/agent/model.js";
import { buildReplays } from "../src/demo/replays.js";
import { runAgent } from "../src/agent/graph.js";
import { defaultRules } from "../src/rules/from-defaults.js";

export const NOW = "2026-11-28";

export function requestFor(id: ScenarioId, overrides: Partial<AgentRunRequest> = {}): AgentRunRequest {
  const s = SCENARIOS[id];
  return {
    input: { kind: "text", text: s.text },
    profile: DEMO_PROFILE,
    ledger: buildDemoLedger(),
    scenarioId: id,
    mode: "replay",
    faultInjection: s.faultInjection,
    now: NOW,
    ...overrides,
  };
}

let counter = 0;
export function fakeClock() {
  let t = 0;
  return () => (t += 10);
}

/** Roda um cenário com roteiro (ou resposta customizada) sem banco. */
export function runReplayScenario(id: ScenarioId, responses?: unknown[]) {
  const model = new ReplayModelClient((responses ?? buildReplays()[id]) as never);
  return runAgent(requestFor(id), { rules: defaultRules(), model, now: NOW, runId: `r_test${++counter}`, clock: fakeClock() });
}
