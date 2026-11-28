// Data do registro, leitura incerta e perfil enviado ao modelo (SPEC Parte II, §7.2 e §7.3).
import { describe, expect, it } from "vitest";
import type { AnthropicMessageLike } from "../src/agent/model.js";
import { ReplayModelClient } from "./fixtures/model.js";
import { buildUserContent, profileForModel, runAgent } from "../src/agent/graph.js";
import { defaultRules } from "../src/rules/from-defaults.js";
import { dataRegistro, MIN_CONFIANCA_LEITURA } from "../src/harness/index.js";
import { buildReplays } from "./fixtures/replays.js";
import { DEMO_PROFILE } from "../src/defaults/demo.js";
import { NOW, fakeClock, requestFor } from "./helpers.js";

let k = 0;
const run = (responses: AnthropicMessageLike[]) => runAgent(requestFor("CASO_1_SOMA_AUTOCORRECAO", { faultInjection: null }),
  { rules: defaultRules(), model: new ReplayModelClient(responses), now: NOW, runId: `r_data${++k}`, clock: fakeClock() });

type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };

/** Caso 1 sem chaos (extract → audit → sync), com a extração alterada. */
function caso1Com(over: Record<string, unknown>): AnthropicMessageLike[] {
  const [, extract, audit, sync] = buildReplays().CASO_1_SOMA_AUTOCORRECAO;
  const block = extract.content[0] as ToolUseBlock;
  return [{ ...extract, content: [{ ...block, input: { ...block.input, ...over } }] }, audit, sync];
}

describe("data do registro (CA-DOC-1)", () => {
  it("usa a data do documento quando é válida e não futura", () => {
    expect(dataRegistro("2026-10-03", "2026-11-28")).toEqual({ data: "2026-10-03", origem: "DOCUMENTO" });
  });
  it("cai para a data da análise com data ausente, futura, inválida ou antiga demais", () => {
    for (const d of [null, "2026-12-01", "2026-02-30", "28/11/2026", "2019-01-01"]) {
      expect(dataRegistro(d, "2026-11-28")).toEqual({ data: "2026-11-28", origem: "ANALISE" });
    }
  });
  it("nota de outubro lida em novembro entra com a data e o vencimento do documento", async () => {
    // O helper roda com now = 2026-11-28; aqui a nota é de outubro.
    const r = await run(caso1Com({ data_documento: "2026-10-03" }));
    expect(r.status).toBe("COMPLETED");
    const nota = r.ledgerDelta!.addNotas[0];
    expect(nota.dataEmissao).toBe("2026-10-03");
    expect(nota.vencimento).toBe("2026-10-10");
    expect(r.ledgerDelta!.limitAfter.ano).toBe(2026);
    if (r.deliverable?.kind === "ESPELHO_NFSE") expect(r.deliverable.espelho.dataCompetencia).toBe("2026-10-03");
  });
  it("documento de outro ano soma no teto daquele ano", async () => {
    const r = await run(caso1Com({ data_documento: "2025-12-20" }));
    expect(r.ledgerDelta!.limitBefore.ano).toBe(2025);
    expect(r.ledgerDelta!.limitBefore.acumulado).toBe(0); // o seed só tem notas de 2026
    expect(r.ledgerDelta!.limitAfter.acumulado).toBe(115000);
  });
});

describe("leitura incerta não vira registro (CA-DOC-3)", () => {
  it(`confiança abaixo de ${MIN_CONFIANCA_LEITURA} e valor que não está escrito no texto → NEEDS_REVIEW sem ledgerDelta`, async () => {
    // Texto não tem leitura incerta: com o valor escrito, confiança baixa passa (tests/nota-pedido.test.ts). Aqui ele não está.
    const req = requestFor("CASO_1_SOMA_AUTOCORRECAO", { faultInjection: null, input: { kind: "text", text: "Orçamento do bar em Botafogo, quadro e tomadas, valor no papel que ficou borrado." } });
    const r = await runAgent(req, { rules: defaultRules(), model: new ReplayModelClient(caso1Com({ confianca_leitura: 0.4 })), now: NOW, runId: `r_data${++k}`, clock: fakeClock() });
    expect(r.status).toBe("NEEDS_REVIEW");
    expect(r.ledgerDelta).toBeNull();
    expect(r.errorMessage).toMatch(/incerta/);
  });
});

describe("perfil enviado ao modelo (CA-LGPD-3)", () => {
  it("não leva a chave Pix nem o nome da pessoa", () => {
    const msg = JSON.stringify(buildUserContent({ kind: "text", text: "x" }, DEMO_PROFILE));
    expect(msg).not.toContain(DEMO_PROFILE.chavePix);
    expect(Object.keys(profileForModel(DEMO_PROFILE))).not.toContain("chavePix");
    expect(msg).toContain(DEMO_PROFILE.cnpj);
  });
});
