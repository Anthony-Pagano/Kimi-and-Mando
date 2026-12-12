// @kimi-mando/sim: the simulation. Pure functions on the world state, no AI.
export { checkAction, actionMinutes } from "./actions/check-action";
export { noShiftsLeftToday, shiftsToday } from "./actions/shifts";
export { ACTION_PLACES, FORCED_ACTIONS, isBig, isForced, lengthRange } from "./actions/catalogue";
export { finishAction, type StepResult } from "./actions/finish-action";
export { startAction, type StartResult } from "./actions/start-action";
export { nextRentDue, sydneyDate, toSydneyTime, type SydneyTime } from "./clock/sydney-time";
export { DIALS } from "./config/dials";
export { applyNeedRates } from "./needs/apply-need-rates";
export { createWorld } from "./world/create-world";
export { isAsleep } from "./world/status";
export { runTicks, tick } from "./world/tick";
export { checkKimiAction, finishKimiAction, mandoCanHear, startKimiAction, whyMandoCantHear, type KimiStartResult } from "./kimi/kimi-actions";
export { isTalking, isWriting, kimiCost, kimiMinutes, TALKING_ACTIONS, weeklyPoints, WRITING_ACTIONS } from "./kimi/kimi-catalogue";
export { planFor, readNote } from "./kimi/help";
export { findItems, hiddenItems } from "./items/hidden-items";
export { seededDice, seededRandom, type Dice } from "./util/seeded-random";
export { ruleBreaks, type RuleBreak } from "./world/rules";
export { checkShotList } from "./video/check-shot-list";
