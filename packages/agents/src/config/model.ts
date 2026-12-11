// The AI provider and model: one setting, so switching is a one-line change.
// See docs/design/brain-loop.md, "Model".
//
// OpenRouter passes requests on to a hosting provider. `provider` tells it
// which ones are allowed: only hosts with zero data retention (zdr), none
// that store or train on prompts, and not DeepSeek's own API.

export const MODEL_SETTINGS = {
  baseUrl: "https://openrouter.ai/api/v1",
  model: "deepseek/deepseek-v4.1-flash",
  /** The environment variable (or .env line) holding the API key. Never put the key in code. */
  apiKeyEnv: "OPENROUTER_API_KEY",
  /** Start low; reasoning is billed as output (brain-loop.md). */
  reasoningEffort: "low",
  provider: { zdr: true, data_collection: "deny", ignore: ["deepseek"] },
} as const;
