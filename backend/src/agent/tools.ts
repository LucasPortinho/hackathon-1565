// src/agent/tools.ts — tools enviadas ao modelo. Estrutura = zod do Harness; descrições = regras do banco.
import { z } from "zod";
import type { ToolName } from "../contracts/index.js";
import type { Rules } from "../rules/types.js";
import { TOOL_SCHEMAS, exigirCamposDeNota } from "../harness/schemas.js";

export interface AnthropicTool {
  name: ToolName;
  description: string;
  input_schema: { type: "object"; properties: Record<string, unknown>; required?: string[] };
}

export function buildTools(rules: Rules): AnthropicTool[] {
  return (Object.keys(TOOL_SCHEMAS) as ToolName[]).map((name) => {
    const json = z.toJSONSchema(TOOL_SCHEMAS[name], { io: "input" }) as Record<string, unknown>;
    delete json.$schema;
    if (name === "classify_and_extract_document") exigirCamposDeNota(json);
    return { name, description: rules.prompts.tools[name], input_schema: json as AnthropicTool["input_schema"] };
  });
}
