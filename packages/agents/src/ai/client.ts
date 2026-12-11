// Talking to the AI model through OpenRouter's chat API (the common
// "OpenAI-style" format, so plain fetch is enough: no SDK needed).

import { MODEL_SETTINGS } from "../config/model";
import type { Prompt } from "../prompt/build-prompt";

/** Anything that can turn a prompt into reply text. Tests use a fake one. */
export interface ChatClient {
  complete(prompt: Prompt): Promise<string>;
}

/** The parts of OpenRouter's response we read. */
interface ChatResponse {
  readonly choices?: readonly { readonly message?: { readonly content?: string | null } }[];
}

export function createOpenRouterClient(apiKey: string, fetchFn: typeof fetch = fetch): ChatClient {
  return {
    async complete(prompt: Prompt): Promise<string> {
      const response = await fetchFn(`${MODEL_SETTINGS.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODEL_SETTINGS.model,
          messages: [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.user },
          ],
          response_format: { type: "json_object" },
          reasoning: { effort: MODEL_SETTINGS.reasoningEffort },
          provider: MODEL_SETTINGS.provider,
        }),
      });

      // The error message includes the response body (useful for debugging)
      // but never the request, so the key can't leak into logs.
      const text = await response.text();
      if (!response.ok) throw new Error(`AI request failed: ${response.status} ${text.slice(0, 200)}`);

      const content = (JSON.parse(text) as ChatResponse).choices?.[0]?.message?.content;
      if (!content) throw new Error(`AI request failed: ${response.status} no reply text`);
      return content;
    },
  };
}
