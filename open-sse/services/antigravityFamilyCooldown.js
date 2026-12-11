/**
 * Antigravity Family Cooldown — isolate quota lockout per model family.
 *
 * Antigravity quota is divided into three distinct families upstream:
 *   - gemini (flash, pro, image)
 *   - claude (sonnet, opus)
 *   - argon  (gemini-4-argon variants)
 *
 * When an account runs out of Gemini quota, Cloud Code only locks Gemini models.
 * The account remains fully capable of serving Claude and Argon.
 *
 * In stock 9router, one 429 locks the entire connection or applies a broad
 * cache block. This module classifies model names to families and records
 * family-level rate limits so sibling families keep serving instantly.
 *
 * Ported from OmniRoute open-sse/services/antigravityFamilyCooldown.ts.
 */

/**
 * Classify a model name into an Antigravity family.
 * @param {string} model
 * @returns {"gemini"|"claude"|"argon"|"other"}
 */
export function getAntigravityQuotaFamily(model) {
  if (typeof model !== "string" || !model.trim()) return "other";
  const lower = (model.includes("/") ? model.slice(model.indexOf("/") + 1) : model).toLowerCase();

  if (lower.includes("argon") || lower.startsWith("4-argon")) {
    return "argon";
  }
  if (lower.startsWith("claude-") || lower === "claude") {
    return "claude";
  }
  if (lower.startsWith("gemini-") || lower === "gemini") {
    return "gemini";
  }
  return "other";
}

/** Models belonging to each family (for broad locking). */
const FAMILY_MEMBERS = {
  argon: [
    "gemini-4-argon-high",
    "gemini-4-argon-medium",
    "gemini-4-argon-low",
    "gemini-4-argon",
    "4-argon",
  ],
  claude: [
    "claude-sonnet-5-5-max",
    "claude-sonnet-5-5-high",
    "claude-sonnet-5-5-medium",
    "claude-sonnet-5-5-low",
    "claude-sonnet-5-5",
    "claude-opus-5-5-max",
    "claude-opus-5-5-high",
    "claude-opus-5-5-medium",
    "claude-opus-5-5-low",
    "claude-opus-5-5",
    "claude-sonnet-4-6",
    "claude-sonnet-4-5",
    "claude-opus-4-6",
    "claude-opus-4-5",
  ],
  gemini: [
    "gemini-4-hydrogen-xhigh",
    "gemini-4-hydrogen-high",
    "gemini-4-hydrogen-medium",
    "gemini-4-hydrogen-low",
    "gemini-4-hydrogen",
    "gemini-4-hydrogen-sonar",
    "gemini-4-carbon-high",
    "gemini-4-carbon-medium",
    "gemini-4-carbon-low",
    "gemini-4-carbon",
    "gemini-4-neon-xhigh",
    "gemini-4-neon-high",
    "gemini-4-neon-medium",
    "gemini-4-neon-low",
    "gemini-4-neon",
    "gemini-3-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
  ],
};

/**
 * Expand a model lock to all members of its family.
 * Returns an array of model names to lock together.
 * @param {string} model
 * @returns {string[]}
 */
export function getFamilyLockCandidates(model) {
  const family = getAntigravityQuotaFamily(model);
  if (family === "other" || !FAMILY_MEMBERS[family]) {
    return [model];
  }
  return FAMILY_MEMBERS[family];
}

/**
 * Check whether a family is currently blocked on a connection row.
 * Reads the `antigravityFamilyRateLimitedUntil` map from providerSpecificData.
 * @param {object} connection
 * @param {string} model
 * @returns {boolean}
 */
export function isFamilyLocked(connection, model) {
  if (!connection) return false;
  const family = getAntigravityQuotaFamily(model);
  if (family === "other") return false;

  let psd = connection.providerSpecificData;
  if (typeof psd === "string") {
    try { psd = JSON.parse(psd); } catch { return false; }
  }
  if (!psd || typeof psd !== "object") return false;

  const familyLocks = psd.antigravityFamilyRateLimitedUntil;
  if (!familyLocks || typeof familyLocks !== "object") return false;

  const untilStr = familyLocks[family];
  if (!untilStr) return false;

  const until = new Date(untilStr).getTime();
  return Number.isFinite(until) && until > Date.now();
}
