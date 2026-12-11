import { ANTIGRAVITY_IDE_BASE_URL, ANTIGRAVITY_IDE_USER_AGENT, ANTIGRAVITY_OAUTH_CLIENT } from "../shared.js";

export default {
  id: "antigravity",
  priority: 20,
  alias: "ag",
  uiAlias: "ag",
  display: {
    name: "Antigravity",
    icon: "rocket_launch",
    color: "#F59E0B",
    website: "https://antigravity.google",
    notice: {
      signupUrl: "https://antigravity.google",
    },
    deprecated: true,
    deprecationNotice: "RISK_NOTICE",
  },
  category: "oauth",
  serviceKinds: ["llm", "image", "webSearch"],
  transport: {
    baseUrls: [ANTIGRAVITY_IDE_BASE_URL],
    format: "antigravity",
    headers: {
      "User-Agent": ANTIGRAVITY_IDE_USER_AGENT,
    },
    // Antigravity can accept the turn (HTTP 200) and then send nothing for
    // 56-127 s on ~60 K-token agent prompts under load (measured 2026-11-18),
    // while the same account answers a small prompt in 5 s. This is the whole
    // budget from request start, not from the upstream response headers —
    // Google can hold the headers for 80 s, which a header-relative deadline
    // would never catch. Past it the turn rotates instead of pinning the client.
    firstTokenTimeoutMs: 120000,
    retry: {
      // One retry only. Every 429 retry is another rejected request against the
      // same account; with a single active account the old 3-attempt ladder
      // (2s/4s/8s) turned one capacity blip into a minute of hammering.
      "429": {
        attempts: 1,
      },
      "500": {
        attempts: 3,
      },
      "503": {
        attempts: 3,
      },
    },
    usage: {
      quotaApiUrl: `${ANTIGRAVITY_IDE_BASE_URL}/v1internal:fetchAvailableModels`,
      quotaSummaryApiUrl: `${ANTIGRAVITY_IDE_BASE_URL}/v1internal:retrieveUserQuotaSummary`,
      loadProjectApiUrl: `${ANTIGRAVITY_IDE_BASE_URL}/v1internal:loadCodeAssist`,
      tokenUrl: "https://oauth2.googleapis.com/token",
    },
    clientId: "1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com",
    clientSecret: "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",
  },
  models: [
    // Every id below was verified against a live `v1internal:fetchAvailableModels`
    // on 2026-12-11 (two accounts, Google AI Pro). Anything absent from that
    // response answers 404 NOT_FOUND, so it must not be advertised by /v1/models.
    // The public ids stay stable so existing combos keep resolving; the upstream
    // id is what the REST surface actually accepts.
    //
    // Gemini 4 Hydrogen — the only family with an xhigh tier.
    { id: "gemini-4-hydrogen-xhigh", name: "Gemini 4 Hydrogen (XHigh)", upstreamModelId: "gemini-4-hydrogen-xhigh(xhigh)" },
    { id: "gemini-4-hydrogen-high", name: "Gemini 4 Hydrogen (High)", upstreamModelId: "gemini-4-hydrogen-high(high)" },
    { id: "gemini-4-hydrogen-medium", name: "Gemini 4 Hydrogen (Medium)", upstreamModelId: "gemini-4-hydrogen-medium(medium)" },
    { id: "gemini-4-hydrogen-low", name: "Gemini 4 Hydrogen (Low)", upstreamModelId: "gemini-4-hydrogen-low(low)" },
    { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", upstreamModelId: "gemini-4-hydrogen-high(high)" },
    { id: "gemini-4-hydrogen-sonar", name: "Gemini 4 Hydrogen (Sonar)", upstreamModelId: "gemini-4-hydrogen-sonar" },
    // Gemini 4 Carbon — low/medium/high, no xhigh.
    { id: "gemini-4-carbon-high", name: "Gemini 4 Carbon (High)", upstreamModelId: "gemini-4-carbon-high(high)" },
    { id: "gemini-4-carbon-medium", name: "Gemini 4 Carbon (Medium)", upstreamModelId: "gemini-4-carbon-medium(medium)" },
    { id: "gemini-4-carbon-low", name: "Gemini 4 Carbon (Low)", upstreamModelId: "gemini-4-carbon-low(low)" },
    { id: "gemini-4-carbon", name: "Gemini 4 Carbon", upstreamModelId: "gemini-4-carbon-high(high)" },
    // Gemini 4 Neon — low/medium/high/xhigh.
    { id: "gemini-4-neon-xhigh", name: "Gemini 4 Neon (XHigh)", upstreamModelId: "gemini-4-neon-xhigh(xhigh)" },
    { id: "gemini-4-neon-high", name: "Gemini 4 Neon (High)", upstreamModelId: "gemini-4-neon-high(high)" },
    { id: "gemini-4-neon-medium", name: "Gemini 4 Neon (Medium)", upstreamModelId: "gemini-4-neon-medium(medium)" },
    { id: "gemini-4-neon-low", name: "Gemini 4 Neon (Low)", upstreamModelId: "gemini-4-neon-low(low)" },
    { id: "gemini-4-neon", name: "Gemini 4 Neon", upstreamModelId: "gemini-4-neon-high(high)" },
    // Gemini 3.8/3.7/3.6 Flash and Gemini 4 Argon were deactivated upstream
    // (verified 2026-12-11): fetchAvailableModels no longer lists them and
    // generation 404s. Only the lanes below still serve this plan.
    { id: "gemini-3-flash", name: "Gemini 3 Flash", upstreamModelId: "gemini-3-flash" },
    { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite", upstreamModelId: "gemini-3.5-flash-lite" },
    { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash Lite", upstreamModelId: "gemini-3.1-flash-lite" },
    // Orchestrator lanes.
    { id: "gemini-pro-orchestrator", name: "Orchestrator (Carbon)", upstreamModelId: "gemini-pro-orchestrator" },
    { id: "gemini-pro-orchestrator-argon", name: "Orchestrator (Argon)", upstreamModelId: "gemini-pro-orchestrator-argon" },
    { id: "gemini-pro-orchestrator-neon", name: "Orchestrator (Neon)", upstreamModelId: "gemini-pro-orchestrator-neon" },
    // Claude 5.5 — low/medium/high/max (no xhigh).
    // Upstream serves no `-max` id: the tier rides in thinkingConfig, so the
    // base id stays `-high` and only the parenthesised level says max.
    { id: "claude-opus-5-5-max", name: "Claude Opus 5.5 (Max)", upstreamModelId: "claude-opus-5-5-high(max)" },
    { id: "claude-opus-5-5-high", name: "Claude Opus 5.5 (High)", upstreamModelId: "claude-opus-5-5-high(high)" },
    { id: "claude-opus-5-5-medium", name: "Claude Opus 5.5 (Medium)", upstreamModelId: "claude-opus-5-5-medium(medium)" },
    { id: "claude-opus-5-5-low", name: "Claude Opus 5.5 (Low)", upstreamModelId: "claude-opus-5-5-low(low)" },
    { id: "claude-opus-5-5", name: "Claude Opus 5.5 (Thinking)", upstreamModelId: "claude-opus-5-5-medium(medium)" },
    { id: "claude-sonnet-5-5-max", name: "Claude Sonnet 5.5 (Max)", upstreamModelId: "claude-sonnet-5-5-high(max)" },
    { id: "claude-sonnet-5-5-high", name: "Claude Sonnet 5.5 (High)", upstreamModelId: "claude-sonnet-5-5-high(high)" },
    { id: "claude-sonnet-5-5-medium", name: "Claude Sonnet 5.5 (Medium)", upstreamModelId: "claude-sonnet-5-5-medium(medium)" },
    { id: "claude-sonnet-5-5-low", name: "Claude Sonnet 5.5 (Low)", upstreamModelId: "claude-sonnet-5-5-low(low)" },
    { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5 (Thinking)", upstreamModelId: "claude-sonnet-5-5-medium(medium)" },
    { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6 (Thinking)" },
    { id: "claude-opus-4-6-thinking", name: "Claude Opus 4.6 (Thinking)" },
    { id: "gpt-oss-120b-medium", name: "GPT-OSS 120B (Medium)" },
    // Image generation models
    { id: "gemini-3.1-flash-image", name: "Gemini 3.1 Flash (Image)", kind: "image", imageGen: true, capabilities: ["textToImage"] },
    { id: "gemini-nano-banana-3", name: "Nano Banana 3", kind: "image", imageGen: true, capabilities: ["textToImage"] },
  ],

  oauth: {
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    userInfoUrl: "https://www.googleapis.com/oauth2/v1/userinfo",
    scopes: [
      "https://www.googleapis.com/auth/cloud-platform",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/cclog",
      "https://www.googleapis.com/auth/experimentsandconfigs",
      // The native Go CLI (agy) requests this on the same client id; without it
      // the minted token carries a narrower grant than the client the requests
      // claim to come from. Verified live 2026-11-18 via tokeninfo.
      "https://www.googleapis.com/auth/aicode",
    ],
    apiVersion: "v1internal",
    loadCodeAssistEndpoint: "https://daily-cloudcode-pa.googleapis.com/v1internal:loadCodeAssist",
    onboardUserEndpoint: "https://cloudcode-pa.googleapis.com/v1internal:onboardUser",
    loadCodeAssistUserAgent: ANTIGRAVITY_IDE_USER_AGENT,
    refreshLeadMs: 300000,
  },
  searchViaChat: {
    defaultModel: "gemini-2.5-flash",
    endpoint: `${ANTIGRAVITY_IDE_BASE_URL}/v1internal:generateContent`,
    freeTier: "Free — Google Search grounding through an Antigravity OAuth account.",
  },
  features: {
    usage: true,
  },
};
