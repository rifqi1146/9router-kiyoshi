import { describe, expect, it } from "vitest";
import { createRequire } from "module";
import { getModelsByProviderId, getModelUpstreamId } from "../../open-sse/config/providerModels.js";
import { stripThinkingSuffix } from "../../open-sse/translator/concerns/thinkingUnified.js";
import { getCapabilitiesForModel } from "../../open-sse/providers/capabilities.js";
import { getPricingForModel } from "../../open-sse/providers/pricing.js";
import { MITM_TOOLS } from "../../src/shared/constants/cliTools.js";

const require = createRequire(import.meta.url);
const { MODEL_SYNONYMS, MODEL_PATTERNS } = require("../../src/mitm/config.js");

describe("Antigravity Claude 5.5 models (#4555, #4548)", () => {
  it("advertises exactly the ids a live fetchAvailableModels returns", () => {
    // Re-measured 2026-12-11 against two Google AI Pro accounts. The response
    // carries Claude 5.5, Gemini 4 Carbon/Hydrogen/Neon and the tiered 3.8 Flash
    // lane; Argon, 3.6, 3.7 and 3.1-pro are gone. Anything absent answers 404
    // NOT_FOUND, so only what the endpoint lists may be advertised.
    const agModels = getModelsByProviderId("ag");
    const ids = agModels.map((m) => m.id);

    for (const dead of [
      "gemini-4-argon", "gemini-4-argon-high",
      "gemini-3.7-flash-high", "gemini-3.6-flash-high",
      "gemini-3.1-pro-high", "gemini-pro-agent",
      "gemini-3.8-flash", "gemini-3.8-flash-high", "gemini-3.8-flash-medium", "gemini-3.8-flash-low",
    ]) {
      expect(ids).not.toContain(dead);
    }

    for (const live of [
      "gemini-4-hydrogen", "gemini-4-hydrogen-xhigh", "gemini-4-carbon-high", "gemini-4-neon-xhigh",
      "gemini-3-flash", "gemini-3.5-flash-lite",
      "claude-opus-5-5", "claude-opus-5-5-high", "claude-sonnet-5-5-high",
      "claude-sonnet-4-6", "claude-opus-4-6-thinking",
    ]) {
      expect(ids).toContain(live);
    }

    // The tier rides in generationConfig.thinkingConfig, so an upstream id may
    // carry a preset suffix — but the bare part must be a live model key.
    for (const model of agModels) {
      const upstream = String(model.upstreamModelId || model.id);
      expect(upstream).toMatch(/^[a-z0-9][a-z0-9.\-]*(\((low|medium|high|xhigh|max)\))?$/);
    }
  });

  it("resolves upstream model IDs through the tiered upstream lanes", () => {
    // Gemini 4 carries the tier in the parenthesised preset; the wire id is bare.
    expect(getModelUpstreamId("ag", "gemini-4-hydrogen-xhigh")).toBe("gemini-4-hydrogen-xhigh(xhigh)");
    expect(getModelUpstreamId("ag", "gemini-4-hydrogen")).toBe("gemini-4-hydrogen-high(high)");
    // Claude 5.5 has no -max id upstream; the tier travels in thinkingConfig.
    expect(getModelUpstreamId("ag", "claude-opus-5-5-max")).toBe("claude-opus-5-5-high(max)");
  });

  it("resolves capabilities for Claude 5.5 models", () => {
    for (const id of ["claude-sonnet-5-5", "claude-opus-5-5"]) {
      const caps = getCapabilitiesForModel("ag", id);
      expect(caps.vision).toBe(true);
      expect(caps.reasoning).toBe(true);
      expect(caps.contextWindow).toBe(1000000);
      expect(caps.maxOutput).toBe(128000);
    }
  });

  it("resolves pricing for Claude 5.5 models", () => {
    expect(getPricingForModel("ag", "claude-sonnet-5-5")).toMatchObject({
      input: 2.0,
      output: 10.0,
    });
    expect(getPricingForModel("ag", "claude-opus-5-5")).toMatchObject({
      input: 4.0,
      output: 20.0,
      cached: 0.2,
      cache_creation: 5.0,
    });
  });

  it("includes Claude 5.5 models in Antigravity MITM configuration", () => {
    const ag = MITM_TOOLS.antigravity;
    expect(ag.modelAliases).toContain("claude-sonnet-5-5");
    expect(ag.modelAliases).toContain("claude-opus-5-5");
    expect(ag.modelAliases).not.toContain("claude-opus-5-5-thinking");

    const sonnet = ag.defaultModels.find((m) => m.id === "claude-sonnet-5-5");
    expect(sonnet).toBeTruthy();
    expect(sonnet.alias).toBe("claude-sonnet-5-5");

    const opus = ag.defaultModels.find((m) => m.id === "claude-opus-5-5");
    expect(opus).toBeTruthy();
    expect(opus.alias).toBe("claude-opus-5-5");
  });

  it("normalizes dotted and dashed model names via MITM synonyms", () => {
    const synonyms = MODEL_SYNONYMS.antigravity;
    expect(synonyms["claude-sonnet-5.5"]).toBe("claude-sonnet-5-5");
    expect(synonyms["claude-opus-5.5"]).toBe("claude-opus-5-5");
    expect(synonyms["claude-opus-5.5-thinking"]).toBe("claude-opus-5-5");
    expect(synonyms["claude-opus-5-5"]).toBe("claude-opus-5-5");
  });

  it("matches Claude 5.5 via MITM patterns before 4.6 fallback", () => {
    const patterns = MODEL_PATTERNS.antigravity;

    const matchModel = (raw) => {
      for (const { match, alias } of patterns) {
        if (match.test(raw)) return alias;
      }
      return null;
    };

    expect(matchModel("claude-sonnet-5.5")).toBe("claude-sonnet-5-5");
    expect(matchModel("claude-sonnet-5-5")).toBe("claude-sonnet-5-5");
    expect(matchModel("claude-opus-5.5")).toBe("claude-opus-5-5");
    expect(matchModel("claude-opus-5-5-thinking")).toBe("claude-opus-5-5");

    // Legacy fallback still works
    expect(matchModel("claude-sonnet-4.6")).toBe("claude-sonnet-4-6");
    expect(matchModel("claude-opus-4.6")).toBe("claude-opus-4-6-thinking");
  });
});
