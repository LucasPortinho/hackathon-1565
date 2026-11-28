// Contexto de uma execução do Harness: estado + regras (snapshot do banco).
import type { HarnessContext } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";

export interface RunContext extends HarnessContext {
  rules: Rules;
}
