// @kimi-mando/sim: the simulation. Pure functions on the world state, no AI.
export { checkAction, actionMinutes } from "./actions/check-action";
export { ACTION_PLACES, lengthRange } from "./actions/catalogue";
export { finishAction, type StepResult } from "./actions/finish-action";
export { startAction, type StartResult } from "./actions/start-action";
export { nextRentDue, toSydneyTime, type SydneyTime } from "./clock/sydney-time";
export { DIALS } from "./config/dials";
export { applyNeedRates } from "./needs/apply-need-rates";
export { createWorld } from "./world/create-world";
export { isAsleep } from "./world/status";
export { runTicks, tick } from "./world/tick";
