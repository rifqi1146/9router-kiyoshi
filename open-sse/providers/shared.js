import { setClaudeCliFallback } from "../utils/claudeCliVersion.js";
import { platform, arch } from "os";

// === OS/Arch helpers (Stainless fingerprint) ===
export function mapStainlessOs() {
  switch (platform()) {
    case "darwin": return "MacOS";
    case "win32": return "Windows";
    case "linux": return "Linux";
    case "freebsd": return "FreeBSD";
    default: return `Other::${platform()}`;
  }
}

export function mapStainlessArch() {
  switch (arch()) {
    case "x64": return "x64";
    case "arm64": return "arm64";
    case "ia32": return "x86";
    default: return `other::${arch()}`;
  }
}

// Anthropic API version (single source — reused across claude-format providers/executors)
export const ANTHROPIC_API_VERSION = "2023-06-01";
// Floor version only; the live value comes from npm (utils/claudeCliVersion.js)
// and outbound claude-cli/x.y.z headers are rewritten in proxyAwareFetch.
export const CLAUDE_CLI_VERSION = "2.1.322";
setClaudeCliFallback(CLAUDE_CLI_VERSION);

// Shared Claude-compatible API headers (reused across claude-format providers)
export const CLAUDE_API_HEADERS = {
  "Anthropic-Version": ANTHROPIC_API_VERSION,
  "Anthropic-Beta": "claude-code-20250219,interleaved-thinking-2025-05-14"
};

// Full Claude CLI fingerprint — required by providers that gate on client identity (e.g. agentrouter)
export const CLAUDE_CLI_SPOOF_HEADERS = {
  "Anthropic-Version": ANTHROPIC_API_VERSION,
  "Anthropic-Beta": "claude-code-20250219,oauth-2025-04-20,interleaved-thinking-2025-05-14,context-management-2025-06-27,prompt-caching-scope-2026-01-05,advanced-tool-use-2025-11-20,effort-2025-11-24,structured-outputs-2025-12-15,fast-mode-2026-02-01,redact-thinking-2026-02-12,token-efficient-tools-2026-03-28",
  "Anthropic-Dangerous-Direct-Browser-Access": "true",
  "User-Agent": `claude-cli/${CLAUDE_CLI_VERSION} (external, sdk-cli)`,
  "X-App": "cli",
  "X-Stainless-Helper-Method": "stream",
  "X-Stainless-Retry-Count": "0",
  "X-Stainless-Runtime-Version": "v24.14.0",
  "X-Stainless-Package-Version": "0.80.0",
  "X-Stainless-Runtime": "node",
  "X-Stainless-Lang": "js",
  "X-Stainless-Arch": mapStainlessArch(),
  "X-Stainless-Os": mapStainlessOs(),
  "X-Stainless-Timeout": "600"
};

const ANTHROPIC_BETA_BASE = [
  "claude-code-20250219",
  "oauth-2025-04-20",
  "interleaved-thinking-2025-05-14",
  "context-management-2025-06-27",
  "prompt-caching-scope-2026-01-05",
  "structured-outputs-2025-12-15",
  "fast-mode-2026-02-01",
  "redact-thinking-2026-02-12",
  "token-efficient-tools-2026-03-28",
];
const ANTHROPIC_BETA_HEAVY_AGENT = ["advanced-tool-use-2025-11-20", "effort-2025-11-24"];

// Heavy-agent beta flags are gated to opus/sonnet — cheaper models don't need them.
// `redact-thinking` asks Anthropic to return signature-only thinking blocks, which
// is right for clients that never render thinking but blanks the summaries a
// client explicitly requested with `thinking.display: "summarized"`.
const ANTHROPIC_BETA_REDACT_THINKING = "redact-thinking-2026-02-12";

export function wantsThinkingSummaries(body) {
  return body?.thinking?.display === "summarized";
}

export function selectAnthropicBeta(model = "", body = null) {
  const flags = ANTHROPIC_BETA_BASE.filter((flag) => flag !== ANTHROPIC_BETA_REDACT_THINKING || !wantsThinkingSummaries(body));
  if (/^claude-(opus|sonnet)/.test(model)) flags.push(...ANTHROPIC_BETA_HEAVY_AGENT);
  return flags.join(",");
}

export function mergeAnthropicBeta(...values) {
  const flags = values.flatMap((v) => (typeof v === "string" ? v.split(",") : [])).map((f) => f.trim()).filter(Boolean);
  return [...new Set(flags)].join(",");
}

// Shared baseUrls
export const KIMI_CODING_BASE_URL = "https://api.kimi.com/coding/v1/messages";

// Default base for dynamic compat providers (openai-compatible-* / anthropic-compatible-*) when user gives no baseUrl
export const OPENAI_COMPAT_BASE = "https://api.openai.com/v1";
export const ANTHROPIC_COMPAT_BASE = "https://api.anthropic.com/v1";

// Official Antigravity CLI 1.5.15 fingerprint, captured live from the Go client
// (`agy`, /root/.local/bin/agy) through a TLS-intercepting proxy on 2026-11-23.
//
// The real client sends, verbatim:
//   antigravity/cli/1.5.15 (aidev_client; os_type=linux; arch=amd64; cl=1027820220; auth_method=consumer)
//
// `cl` is the depot build number baked into that release, not a per-install id.
// os_type/arch follow the host the client runs on, so we derive them from the
// process instead of freezing darwin/arm64 on a Linux server.
//
// Why the CLI profile and not "hub": the previous constant claimed to be the
// desktop Hub (2.24.0 darwin/arm64) while every other signal (OAuth client,
// project id, request bodies) came from the CLI path. A chimera is a stronger
// abuse signal than any single coherent client, and the Hub version could not
// be verified against a live binary.
// Fallbacks only: live requests use the captured fingerprint
// (open-sse/services/antigravityFingerprint.js), which reads these from the
// installed `agy` binary and refreshes itself when the binary updates.
export const ANTIGRAVITY_CLI_VERSION = "1.5.15";
export const ANTIGRAVITY_CLI_BUILD = "1027820220";
export const ANTIGRAVITY_IDE_VERSION = ANTIGRAVITY_CLI_VERSION;
export const ANTIGRAVITY_IDE_BASE_URL = "https://daily-cloudcode-pa.googleapis.com";

const ANTIGRAVITY_OS_TYPE =
  process.platform === "darwin" ? "darwin"
  : process.platform === "win32" ? "windows"
  : process.platform === "freebsd" ? "freebsd"
  : "linux";

const ANTIGRAVITY_ARCH =
  process.arch === "arm64" ? "arm64"
  : process.arch === "ia32" ? "386"
  : "amd64";

// Env override is operator input, but it still feeds a request header: never
// let a CR/LF through, or the header block could be split.
const headerSafe = value => String(value).replace(/[\r\n]+/g, " ").trim();

export const ANTIGRAVITY_IDE_USER_AGENT = headerSafe(
  process.env.ANTIGRAVITY_USER_AGENT
  || `antigravity/cli/${ANTIGRAVITY_CLI_VERSION} (aidev_client; os_type=${ANTIGRAVITY_OS_TYPE}; arch=${ANTIGRAVITY_ARCH}; cl=${ANTIGRAVITY_CLI_BUILD}; auth_method=consumer)`
);

// Antigravity OAuth client credentials (public CLI client — duplicated in usage.js + src/lib/oauth)
export const ANTIGRAVITY_OAUTH_CLIENT = {
  clientId: "1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com",
  clientSecret: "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"
};

// Gemini (Google) OAuth client credentials (public CLI client — shared by gemini, gemini-cli, src/lib/oauth)
export const GOOGLE_OAUTH_CLIENT = {
  clientId: "681255809395-oo8ft2oprdrnp9e3aqf6av3hmdib135j.apps.googleusercontent.com",
  clientSecret: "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"
};

// OpenCode Console device sign-in — the account behind both OpenCode Go and Zen billing.
// Public device-flow client id shared by the official CLI and desktop app.
export const OPENCODE_CONSOLE_OAUTH = {
  clientId: "opencode-cli",
  server: "https://opencode.ai/console",
  deviceCodeUrl: "https://opencode.ai/console/auth/device/code",
  tokenUrl: "https://opencode.ai/console/auth/device/token",
  refreshUrl: "https://opencode.ai/console/auth/device/token",
  refresh: { encoding: "json" },
  refreshLeadMs: 5 * 60 * 1000,
  userAgent: "opencode/1.18.31"
};
