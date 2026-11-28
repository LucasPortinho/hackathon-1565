import type { AgentInput } from "../../src/contracts/index.js";

const squash = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();

/** A resposta gravada só vale para o texto do próprio cenário (tolerando espaços e quebras de linha). */
export function isScenarioInput(input: AgentInput, scenarioText: string): boolean {
  return input.kind === "text" && squash(input.text) === squash(scenarioText);
}
