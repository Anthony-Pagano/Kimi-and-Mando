// Putting a prompt together. Stable parts go first, in the system message (the
// author's identity text, then the response format), so providers can cache
// them. The changing view goes in the user message (brain-loop.md, "Prompt order").

import { RESPONSE_FORMAT } from "./response-format";

export interface Prompt {
  readonly system: string;
  readonly user: string;
}

export function buildMandoPrompt(identity: string, view: string): Prompt {
  return { system: `${identity.trim()}\n\n${RESPONSE_FORMAT}`, user: view };
}
