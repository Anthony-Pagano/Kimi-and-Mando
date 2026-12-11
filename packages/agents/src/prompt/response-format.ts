// The machine-readable part of the prompt: the exact JSON shape the code can
// read back. This isn't character writing (that's the author's, in prompts/);
// it's the contract the response validator checks (agent-response.ts).

export const RESPONSE_FORMAT = `## How to answer

Reply with one JSON object and nothing else:
{"thought": "...", "speech": "...", "action": {"action": "<name>", "minutes": <number>}}

- thought: what you privately think. Nobody else ever sees it.
- speech: what you say out loud, or "" to say nothing.
- action: one of the options under "What you can do now". Include "minutes" only for options where you choose the length, as a whole number in the range and steps shown. Use null instead of an object to do nothing for now.`;
