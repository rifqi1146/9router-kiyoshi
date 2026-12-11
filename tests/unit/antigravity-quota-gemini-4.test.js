import { describe, expect, it, vi, beforeEach } from "vitest";

const proxyAwareFetch = vi.fn(async (url) => ({
  ok: true,
  status: 200,
  json: async () => url.includes(":loadCodeAssist")
    ? { cloudaicompanionProject: "project-1", currentTier: { name: "Pro" }, paidTier: { id: "g1-pro-tier", name: "Google AI Pro" } }
    : {
        models: {
          "gemini-4-hydrogen-high": {
            displayName: "Gemini 4 Hydrogen (High)",
            quotaInfo: { remainingFraction: 0.85, resetTime: "2026-08-25T12:00:00Z" },
          },
          "gemini-4-carbon-medium": {
            displayName: "Gemini 4 Carbon (Medium)",
            quotaInfo: { remainingFraction: 0.6, resetTime: "2026-08-25T12:00:00Z" },
          },
          "gemini-4-neon-xhigh": {
            displayName: "Gemini 4 Neon (XHigh)",
            quotaInfo: { remainingFraction: 0.35, resetTime: "2026-08-25T12:00:00Z" },
          },
          "internal-model": {
            displayName: "Internal",
            isInternal: true,
            quotaInfo: { remainingFraction: 0.5 },
          },
        },
      },
  text: async () => "{}",
}));

vi.mock("../../open-sse/utils/proxyFetch.js", () => ({
  proxyAwareFetch,
}));

describe("Antigravity quota tracker: Gemini 4 usage bars", () => {
  beforeEach(() => proxyAwareFetch.mockClear());

  it("returns Gemini 4 tier quotas so the dashboard can render usage bars", async () => {
    const { getAntigravityUsage } = await import("../../open-sse/services/usage/google.js");

    const usage = await getAntigravityUsage("access-token", {});

    expect(usage.quotas["gemini-4-hydrogen-high"]).toMatchObject({
      used: 150,
      total: 1000,
      remainingPercentage: 85,
      displayName: "Gemini 4 Hydrogen (High)",
    });
    expect(usage.quotas["gemini-4-carbon-medium"]).toMatchObject({
      used: 400,
      total: 1000,
      remainingPercentage: 60,
    });
    expect(usage.quotas["gemini-4-neon-xhigh"]).toMatchObject({
      used: 650,
      total: 1000,
      remainingPercentage: 35,
    });
    // Internal models never surface.
    expect(usage.quotas["internal-model"]).toBeUndefined();
  });
});
