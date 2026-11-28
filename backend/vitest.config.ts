import { defineConfig } from "vitest/config";

// Testes que montam um banco do zero (migração + seed com ~360 CNAEs) passam de 5 s em máquina carregada.
export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 60_000 } });
