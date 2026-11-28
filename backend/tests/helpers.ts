import type { AgentRunRequest } from "../src/contracts/index.js";
import { SEED_PROFILE, buildSeedLedger } from "../src/demo/seed.js";
import { SCENARIOS } from "../src/demo/scenarios.js";
import { ReplayModelClient } from "../src/agent/model.js";
import { buildReplays } from "../src/demo/replays.js";
import { runAgent } from "../src/agent/graph.js";
import type { ScenarioId } from "../src/contracts/index.js";

export const NOW = "2026-11-28";

export function requestFor(id: ScenarioId, overrides: Partial<AgentRunRequest> = {}): AgentRunRequest {
  const s = SCENARIOS[id];
  return {
    input: { kind: "text", text: s.text },
    profile: SEED_PROFILE,
    ledger: buildSeedLedger(),
    scenarioId: id,
    mode: "replay",
    faultInjection: s.faultInjection,
    now: NOW,
    ...overrides,
  };
}

let counter = 0;
export function runReplayScenario(id: ScenarioId, responsesOverride?: Parameters<typeof ReplayModelClient["prototype"]["createMessage"]> extends never ? never : unknown[]) {
  const responses = (responsesOverride as never) ?? buildReplays()[id];
  const model = new ReplayModelClient(responses as never);
  return runAgent(requestFor(id), { model, now: NOW, runId: `r_test${++counter}`, clock: fakeClock() });
}

export function fakeClock() {
  let t = 0;
  return () => (t += 10);
}
