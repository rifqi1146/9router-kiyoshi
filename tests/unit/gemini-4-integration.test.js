import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

import { getModelUpstreamId } from "../../open-sse/config/providerModels.js";
import { AntigravityExecutor } from "../../open-sse/executors/antigravity.js";
import { applyThinking, stripThinkingSuffix } from "../../open-sse/translator/concerns/thinkingUnified.js";
import antigravity from "../../open-sse/providers/registry/antigravity.js";
import { getPricingForModel } from "../../open-sse/providers/pricing.js";
import { MITM_TOOLS } from "../../src/shared/constants/cliTools.js";

const require = createRequire(import.meta.url);
const mitmConfig = require("../../src/mitm/config.js");

// Live `v1internal:fetchAvailableModels` on 2026-12-11 serves only these
// Gemini 4 wire models. The public ids below resolve through them.
const WIRE_MODELS = [
  "gemini-4-hydrogen-high",
  "gemini-4-hydrogen-medium",
  "gemini-4-hydrogen-low",
  "gemini-4-hydrogen-xhigh",
  "gemini-4-hydrogen-sonar",
  "gemini-4-carbon-high",
  "gemini-4-carbon-medium",
  "gemini-4-carbon-low",
  "gemini-4-neon-high",
  "gemini-4-neon-medium",
  "gemini-4-neon-low",
  "gemini-4-neon-xhigh",
  "gemini-4-hydrogen-tiered-high",
  "gemini-4-hydrogen-tiered-xhigh",
];

function transform(publicModel, upstreamModel) {
  const body = {
    model: stripThinkingSuffix(upstreamModel),
    request: {
      contents: [{ role: "user", parts: [{ text: "hello" }] }],
      generationConfig: {},
    },
  };
  applyThinking("antigravity", upstreamModel, body, "antigravity");
  return new AntigravityExecutor().transformRequest(
    publicModel,
    body,
    true,
    { projectId: "project", connectionId: "connection" }
  );
}

describe("Gemini 4 Antigravity tiers", () => {
  it.each(["high", "medium", "low"])(
    "maps the Hydrogen %s tier to the wire model with a matching thinking level",
    (tier) => {
      const publicModel = `gemini-4-hydrogen-${tier}`;
      const upstreamModel = getModelUpstreamId("ag", publicModel);
      expect(upstreamModel).toBe(`gemini-4-hydrogen-${tier}(${tier})`);

      const finalBody = transform(publicModel, upstreamModel);
      expect(finalBody.model).toBe(`gemini-4-hydrogen-${tier}`);
      expect(WIRE_MODELS).toContain(finalBody.model);
      // No reasoning text was requested, so includeThoughts stays off.
      expect(finalBody.request.generationConfig.thinkingConfig).toEqual({ thinkingLevel: tier });
    }
  );

  it("maps Hydrogen xhigh to the wire model with an xhigh thinking level", () => {
    const upstreamModel = getModelUpstreamId("ag", "gemini-4-hydrogen-xhigh");
    expect(upstreamModel).toBe("gemini-4-hydrogen-xhigh(xhigh)");
    const finalBody = transform("gemini-4-hydrogen-xhigh", upstreamModel);
    expect(finalBody.model).toBe("gemini-4-hydrogen-xhigh");
    expect(finalBody.request.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "xhigh" });
  });

  it("resolves unadorned gemini-4-hydrogen to the high tier", () => {
    expect(getModelUpstreamId("ag", "gemini-4-hydrogen")).toBe("gemini-4-hydrogen-high(high)");
  });

  it.each(["high", "medium", "low"])(
    "maps the Carbon %s tier to the wire model with a matching thinking level",
    (tier) => {
      const publicModel = `gemini-4-carbon-${tier}`;
      const upstreamModel = getModelUpstreamId("ag", publicModel);
      expect(upstreamModel).toBe(`gemini-4-carbon-${tier}(${tier})`);
      const finalBody = transform(publicModel, upstreamModel);
      expect(finalBody.model).toBe(`gemini-4-carbon-${tier}`);
      expect(WIRE_MODELS).toContain(finalBody.model);
      expect(finalBody.request.generationConfig.thinkingConfig).toEqual({ thinkingLevel: tier });
    }
  );

  it.each(["high", "medium", "low", "xhigh"])(
    "maps the Neon %s tier to the wire model with a matching thinking level",
    (tier) => {
      const publicModel = `gemini-4-neon-${tier}`;
      const upstreamModel = getModelUpstreamId("ag", publicModel);
      expect(upstreamModel).toBe(`gemini-4-neon-${tier}(${tier})`);
      const finalBody = transform(publicModel, upstreamModel);
      expect(finalBody.model).toBe(`gemini-4-neon-${tier}`);
      expect(WIRE_MODELS).toContain(finalBody.model);
      expect(finalBody.request.generationConfig.thinkingConfig).toEqual({ thinkingLevel: tier });
    }
  );

  it("preserves direct tiered model IDs", () => {
    expect(getModelUpstreamId("ag", "gemini-4-hydrogen-high")).toBe("gemini-4-hydrogen-high(high)");
    expect(getModelUpstreamId("ag", "gemini-4-hydrogen-low")).toBe("gemini-4-hydrogen-low(low)");
  });

  it("registers the Gemini 4 models in the Antigravity registry", () => {
    const ids = (antigravity.models || []).map((m) => m.id);
    for (const id of [
      "gemini-4-hydrogen",
      "gemini-4-hydrogen-high",
      "gemini-4-hydrogen-xhigh",
      "gemini-4-carbon",
      "gemini-4-carbon-high",
      "gemini-4-neon",
      "gemini-4-neon-xhigh",
    ]) {
      expect(ids).toContain(id);
    }
    // Deactivated lanes must not be advertised.
    for (const dead of ["gemini-3.8-flash", "gemini-3.7-flash-high", "gemini-3.6-flash-high", "gemini-4-argon-high", "gemini-pro-agent"]) {
      expect(ids).not.toContain(dead);
    }
  });

  it("prices Hydrogen flat and the other Gemini 4 families at their rate", () => {
    expect(getPricingForModel("ag", "gemini-4-hydrogen-high")).toMatchObject({ input: 1.5, output: 7.5 });
    expect(getPricingForModel("ag", "gemini-4-carbon-high")).toMatchObject({ input: 2.0, output: 10.0 });
  });
});

describe("Gemini 4 MITM model extraction", () => {
  it.each(["high", "medium", "low", "xhigh"])(
    "extracts the %s thinking tier from the tiered Carbon/Hydrogen wire id",
    (tier) => {
      const body = Buffer.from(JSON.stringify({
        request: { generationConfig: { thinkingConfig: { thinkingLevel: tier } } },
      }));
      expect(mitmConfig.extractModel("/v1internal/models/gemini-4-hydrogen-tiered-xhigh:streamGenerateContent", body))
        .toBe(`gemini-4-hydrogen-${tier}`);
    }
  );

  it("defaults an invalid or missing thinking level to medium", () => {
    const body = Buffer.from(JSON.stringify({
      request: { generationConfig: { thinkingConfig: { thinkingLevel: "ultra" } } },
    }));
    expect(mitmConfig.extractModel("/v1internal/models/gemini-4-carbon-tiered-high:streamGenerateContent", body))
      .toBe("gemini-4-carbon-medium");
    expect(mitmConfig.extractModel("/v1internal/models/gemini-4-neon-tiered-low:streamGenerateContent", Buffer.from("{}")))
      .toBe("gemini-4-neon-medium");
  });

  it("maps a legacy Flash request onto the Gemini 4 Hydrogen slot", () => {
    expect(mitmConfig.MODEL_SYNONYMS.antigravity["gemini-3.8-flash"]).toBe("gemini-4-hydrogen-high");
    expect(mitmConfig.MODEL_SYNONYMS.antigravity["gemini-default"]).toBe("gemini-4-hydrogen-high");
    const flashLow = mitmConfig.MODEL_PATTERNS.antigravity.find((p) => p.match.test("gemini-flash-low"));
    expect(flashLow.alias).toBe("gemini-4-hydrogen-low");
  });
});

describe("Gemini 4 MITM tools and catalog", () => {
  it("includes the Gemini 4 tiers in MITM_TOOLS defaultModels", () => {
    const defaultModelIds = MITM_TOOLS.antigravity.defaultModels.map((m) => m.id);
    for (const id of [
      "gemini-4-hydrogen-xhigh", "gemini-4-hydrogen-high", "gemini-4-hydrogen-medium", "gemini-4-hydrogen-low",
      "gemini-4-carbon-high", "gemini-4-neon-xhigh",
    ]) {
      expect(defaultModelIds).toContain(id);
    }
    for (const dead of ["gemini-3.8-flash-high", "gemini-3.7-flash-high", "gemini-pro-agent"]) {
      expect(defaultModelIds).not.toContain(dead);
    }
  });
});
