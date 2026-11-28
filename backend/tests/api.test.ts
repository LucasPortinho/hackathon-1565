import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { SEED_PROFILE, buildSeedLedger } from "../src/demo/seed.js";
import { SCENARIOS } from "../src/demo/scenarios.js";

const app = buildApp();
const savedKey = process.env.ANTHROPIC_API_KEY;
beforeAll(async () => { delete process.env.ANTHROPIC_API_KEY; await app.ready(); });
afterAll(async () => { await app.close(); if (savedKey) process.env.ANTHROPIC_API_KEY = savedKey; });

const base = () => ({ profile: SEED_PROFILE, ledger: buildSeedLedger(), now: "2026-11-28" });

describe("POST /api/agent (TEST-PLAN §8)", () => {
  it("T-R-002: body vazio → 400", async () => {
    const res = await app.inject({ method: "POST", url: "/api/agent", payload: {} });
    expect(res.statusCode).toBe(400);
  });
  it("T-R-004: replay sem scenarioId → 400", async () => {
    const res = await app.inject({ method: "POST", url: "/api/agent", payload: { ...base(), input: { kind: "text", text: "x" }, mode: "replay" } });
    expect(res.statusCode).toBe(400);
  });
  it("T-R-003: live sem chave com scenarioId → replay com fallbackReason", async () => {
    const res = await app.inject({ method: "POST", url: "/api/agent", payload: { ...base(), input: { kind: "text", text: SCENARIOS.CASO_2_DEFESA_ISS.text }, mode: "live", scenarioId: "CASO_2_DEFESA_ISS" } });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.mode).toBe("replay");
    expect(body.fallbackReason).toMatch(/ANTHROPIC_API_KEY/);
    expect(body.status).toBe("COMPLETED");
  });
  it("T-D-001 via HTTP: Caso 1 em replay", async () => {
    const res = await app.inject({ method: "POST", url: "/api/agent", payload: { ...base(), input: { kind: "text", text: SCENARIOS.CASO_1_SOMA_AUTOCORRECAO.text }, mode: "replay", scenarioId: "CASO_1_SOMA_AUTOCORRECAO" } });
    const body = res.json();
    expect(body.status).toBe("COMPLETED");
    expect(body.deliverable.kind).toBe("ESPELHO_NFSE");
    expect(body.ledgerDelta.limitAfter.pctBps).toBe(8043);
  });
  it("live sem chave e sem cenário → 503", async () => {
    const res = await app.inject({ method: "POST", url: "/api/agent", payload: { ...base(), input: { kind: "text", text: "algo" }, mode: "live" } });
    expect(res.statusCode).toBe(503);
  });
  it("GET /api/scenarios lista os 3 casos", async () => {
    const res = await app.inject({ method: "GET", url: "/api/scenarios" });
    expect(res.json()).toHaveLength(3);
  });
});
