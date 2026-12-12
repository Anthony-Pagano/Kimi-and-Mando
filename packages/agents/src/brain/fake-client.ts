// Test helper: a ChatClient that returns queued replies and records every prompt.
// Nothing here calls the network.

import type { ChatClient } from "../ai/client";
import { loadVideoPrompts, type VideoTools } from "../content/write-video";
import type { Prompt } from "../prompt/build-prompt";

export interface FakeClient extends ChatClient {
  readonly prompts: Prompt[];
}

/** Replies are used in order; the last one repeats. A reply that's an Error is thrown. */
export function fakeClient(...replies: (string | Error)[]): FakeClient {
  const prompts: Prompt[] = [];
  return {
    prompts,
    async complete(prompt) {
      prompts.push(prompt);
      const reply = replies.length > 1 ? replies.shift() : replies[0];
      if (reply === undefined) throw new Error("fakeClient has no replies");
      if (reply instanceof Error) throw reply;
      return reply;
    },
  };
}

/** A valid reply as JSON text, in the shape prompts/mando.md asks for. */
export function reply(action: string, minutes?: number, thought = "Hmm.", speech = ""): string {
  return JSON.stringify({ thought, speech, action, ...(minutes === undefined ? {} : { minutes }) });
}

/** A valid reply from Kimi as JSON text, in the shape prompts/kimi.md asks for. */
export function kimiReply(action: string, speech = "", thought = "Hmm."): string {
  return JSON.stringify({ thought, speech, action });
}

/** A ChatClient whose reply is worked out from the call number (0, 1, 2...). Records every prompt. */
export function scriptedClient(replyFor: (call: number) => string): FakeClient {
  const prompts: Prompt[] = [];
  return {
    prompts,
    async complete(prompt) {
      prompts.push(prompt);
      return replyFor(prompts.length - 1);
    },
  };
}

/** A reply that does for all of his video work: the idea, the shot list and the check. */
export function videoReply(title: string, change: object = {}): string {
  return JSON.stringify({ idea: `A video called ${title}.`, lessons: [], title, caption: "", shots: [{ pose: "cooking", angle: "closeUp", line: `The whole story of ${title}, from the very start to the sad and sorry end.` }], ok: true, reason: "", ...change });
}

/** What his videos need, with the real prompts, no lessons, and these replies. */
export function fakeVideoTools(...replies: (string | Error)[]): VideoTools & { readonly client: FakeClient } {
  return { client: fakeClient(...replies), prompts: loadVideoPrompts(), lessons: [] };
}
