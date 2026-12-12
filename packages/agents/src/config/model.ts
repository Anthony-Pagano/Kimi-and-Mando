// The AI provider and model: one setting, so switching is a one-line change.
// See docs/design/brain-loop.md, "Model".
//
// OpenRouter passes requests on to a hosting provider. `provider` tells it
// which ones are allowed: only hosts with zero data retention (zdr), none
// that store or train on prompts, not DeepSeek's own API, and only hosts that
// support every request option we send (so JSON mode is never ignored).

export const MODEL_SETTINGS = {
  baseUrl: "https://openrouter.ai/api/v1",
  model: "deepseek/deepseek-v4.1-flash",
  /** The environment variable (or .env line) holding the API key. Never put the key in code. */
  apiKeyEnv: "OPENROUTER_API_KEY",
  /** Start low; reasoning is billed as output (brain-loop.md). */
  reasoningEffort: "low",
  /** The longest a reply may take, in milliseconds. A video takes up to about a minute; a call that hangs would stop the world. */
  longestReplyMs: 180_000,
  provider: { zdr: true, data_collection: "deny", ignore: ["deepseek"], require_parameters: true },
} as const;
