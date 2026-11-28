import { describe, expect, it } from "vitest";
import { createDb } from "../src/db/client.js";
import { createRepositories } from "../src/repositories/index.js";
import { seedDefaults, syncPrompts } from "../src/db/seed.js";
import { SYSTEM_PROMPT_DEFAULT } from "../src/defaults/prompts.js";

async function fresh() {
  const h = await createDb("pglite:memory"); await h.migrate();
  const repos = createRepositories(h.db); await seedDefaults(repos);
  return repos;
}

describe("prompts seguem o código", () => {
  it("prompt antigo no banco é atualizado para o padrão atual", async () => {
    const repos = await fresh();
    await repos.config.upsert("prompt.system", "prompt velho");
    await repos.config.upsert("prompt.versao", "antiga");
    await syncPrompts(repos);
    expect(await repos.config.get("prompt.system")).toBe(SYSTEM_PROMPT_DEFAULT);
  });
  it("prompt editado pelo admin não é sobrescrito", async () => {
    const repos = await fresh();
    await repos.config.upsert("prompt.system", "editado pelo admin");
    await repos.config.upsert("prompt.personalizado", true);
    await repos.config.upsert("prompt.versao", "antiga");
    await syncPrompts(repos);
    expect(await repos.config.get("prompt.system")).toBe("editado pelo admin");
  });
});
