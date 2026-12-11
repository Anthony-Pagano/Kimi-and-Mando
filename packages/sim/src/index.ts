// @kimi-mando/sim: the simulation. Pure functions on the world state, no AI.
export { nextRentDue, toSydneyTime, type SydneyTime } from "./clock/sydney-time";
export { DIALS } from "./config/dials";
export { applyNeedRates } from "./needs/apply-need-rates";
export { createWorld } from "./world/create-world";
export { runTicks, tick } from "./world/tick";
