import { describe, expect, it } from "vitest";
import { CHAT_TOOLS } from "../src/chat/tools/index.js";
import { countOptional, fitStrictBudget, STRICT_OPTIONAL_LIMIT, toStrictInputSchema } from "../src/chat/schema.js";

describe("orçamento do modo estrito", () => {
  it("as ferramentas reais ficam dentro do limite de opcionais da API", () => {
    const tools = fitStrictBudget(CHAT_TOOLS.map((t) => ({ name: t.name, input_schema: toStrictInputSchema(t.schema), strict: true as boolean })));
    const strictOptional = tools.filter((t) => t.strict).reduce((n, t) => n + countOptional(t.input_schema), 0);
    expect(strictOptional).toBeLessThanOrEqual(STRICT_OPTIONAL_LIMIT);
    expect(tools.some((t) => t.strict)).toBe(true);
  });
  it("desliga primeiro as que têm mais opcionais", () => {
    const mk = (n: number) => ({ input_schema: { type: "object", properties: Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, { type: "string" }])), required: [] }, strict: true });
    const out = fitStrictBudget([mk(20), mk(10), mk(3)], 24);
    expect(out.map((t) => t.strict)).toEqual([false, true, true]);
  });
});
