// @kimi-mando/agents: the AI agents. Perception, memory, prompts, AI client, brain loop.
export { createOpenRouterClient, type ChatClient } from "./ai/client";
export { eventForKimi, eventForLog, eventForMando } from "./brain/describe-event";
export { kimiTurn, NEW_KIMI_MIND, type KimiMind } from "./brain/kimi-turn";
export { mandoTurn, NEW_MIND, QUIET, type Hearing, type MandoMind, type TurnRecord, type TurnResult } from "./brain/mando-turn";
export { runBoth, type Agent, type RunOptions, type RunResult } from "./brain/run-both";
export { kimiTrigger, thinkingTrigger } from "./brain/triggers";
export { MODEL_SETTINGS } from "./config/model";
export { AGENT_SETTINGS, type NeedsDisplay } from "./config/settings";
export { EMPTY_MEMORY, type ShortTermMemory } from "./memory/short-term";
export { describeConfidence, describeMess, describeNeeds, isGroggy } from "./perception/feelings";
export { kimiOptions, kimiPromptValues } from "./perception/kimi-view";
export { availableOptions, mandoPromptValues } from "./perception/mando-view";
export type { Situation } from "./perception/situation";
export { buildMandoPrompt, buildPrompt, type Prompt } from "./prompt/build-prompt";
export { loadPrompt } from "./prompt/load-prompt";
export { fillTemplate, KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, parsePromptFile, type KimiPlaceholder, type MandoPlaceholder, type PromptFile } from "./prompt/prompt-file";
export { parseKimiResponse, parseMandoResponse } from "./response/parse-response";
