// src/agent/tools.ts — definição das tools enviadas ao Haiku. Gerado a partir dos zod schemas do Harness (mesma fonte).
import { z } from "zod";
import type { ToolName } from "../contracts/index.js";
import { TOOL_DESCRIPTIONS, TOOL_SCHEMAS } from "../harness/schemas.js";

export interface AnthropicTool {
  name: ToolName;
  description: string;
  input_schema: { type: "object"; properties: Record<string, unknown>; required?: string[] };
}

export const TOOLS: AnthropicTool[] = (Object.keys(TOOL_SCHEMAS) as ToolName[]).map((name) => {
  const json = z.toJSONSchema(TOOL_SCHEMAS[name], { io: "input" }) as Record<string, unknown>;
  const { $schema: _ignored, ...rest } = json;
  void _ignored;
  return { name, description: TOOL_DESCRIPTIONS[name], input_schema: rest as AnthropicTool["input_schema"] };
});
