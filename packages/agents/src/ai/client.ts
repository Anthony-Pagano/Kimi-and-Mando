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
  readonly choices?: readonly { readonly message?: { readonly content?: unknown } }[];
  /** What the reply cost, in dollars. OpenRouter sends it with every reply. */
  readonly usage?: { readonly cost?: unknown };
}

/** The parts of an error reply we read. OpenRouter can send these even with status 200. */
interface ErrorResponse {
  readonly error?: { readonly message?: string };
}

/** There was an answer without any text in it. It's charged all the same, so whoever asks again should count it. */
export class EmptyReply extends Error {}

/** `onPrice` is told what each reply cost, in dollars, or null if a reply came without a price. */
export function createOpenRouterClient(
  apiKey: string,
  fetchFn: typeof fetch = fetch,
  onPrice: (dollars: number | null) => void = () => {},
  longestReplyMs: number = MODEL_SETTINGS.longestReplyMs,
): ChatClient {
  /** Every failure goes through here: one prefix, and the key replaced if it ever appears. */
  const failure = (detail: string) => new Error(`AI request failed: ${detail.split(apiKey).join("[key]")}`);

  return {
    async complete(prompt: Prompt): Promise<string> {
      let response: Response;
      let text: string;
      try {
        response = await fetchFn(`${MODEL_SETTINGS.baseUrl}/chat/completions`, {
          method: "POST",
          signal: AbortSignal.timeout(longestReplyMs), // covers reading the reply too
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: MODEL_SETTINGS.model,
            messages: [
              { role: "system", content: prompt.system },
              { role: "user", content: prompt.user },
            ],
            // Plain text is a script for a thing in his flat (items/write-script.ts). Thinking about a harder shape took every token it had, and no script came.
            ...(prompt.plainText === undefined
              ? { response_format: { type: "json_object" }, reasoning: { effort: MODEL_SETTINGS.reasoningEffort } }
              : { max_tokens: prompt.plainText.maxTokens, reasoning: { enabled: false } }),
            provider: MODEL_SETTINGS.provider,
          }),
        });
        text = await response.text();
      } catch (error) {
        // Network errors, a reply that took too long, or a key with a stray newline (fetch's error then quotes the key).
        throw failure(error instanceof Error ? error.message : String(error));
      }

      if (!response.ok) throw failure(`${response.status} ${text.slice(0, 200)}`);

      let body: ChatResponse & ErrorResponse;
      try {
        body = JSON.parse(text) as ChatResponse & ErrorResponse;
      } catch {
        throw failure(`${response.status} the reply wasn't JSON: ${text.slice(0, 200)}`);
      }
      // Before anything can go wrong with the reply itself: a useless one is charged too.
      const cost = body.usage?.cost;
      if (typeof cost === "number" && Number.isFinite(cost) && cost >= 0) onPrice(cost);
      else if (!body.error) onPrice(null);

      if (body.error?.message) throw failure(`${response.status} ${body.error.message}`);

      const content = body.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content === "") throw new EmptyReply(failure(`${response.status} no reply text`).message);
      return content;
    },
  };
}
