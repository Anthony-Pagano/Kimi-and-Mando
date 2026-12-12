// The world a shot is filmed in: the apartment as it was when he filmed, with
// him in the shot's pose. It only sets the picture; nothing here is a rule.

import type { FilmJob, WorldState } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { MINUTE_MS, mockStartState } from "../data/mock-script";

export function filmState(job: FilmJob, visuals: Visuals): WorldState {
  const { action, room } = visuals.film.poses[job.shot.pose];
  const start = mockStartState(Date.parse(visuals.mock.firstMidnight));
  const half = (visuals.studio.actionMinutes * MINUTE_MS) / 2;
  return {
    ...start,
    time: job.time,
    mando: { ...start.mando, location: room, activity: { action, startedAt: job.time - half, endsAt: job.time + half } },
    kimi: { ...start.kimi, activity: null },
    items: { phone: "withMando", controller: "livingArea" },
    help: { note: null, plan: null, contentIdea: null, cameraSetUp: false, workStuffLaidOut: false },
    apartment: { ...start.apartment, mess: job.mess },
  };
}

/** The face he makes, given the way the apartment takes it: as the mood of a turn where he says nothing. */
export function filmLog(job: FilmJob): LogEntry[] {
  return [
    {
      kind: "mind",
      mind: {
        who: "mando",
        at: job.time,
        trigger: "heartbeat",
        response: { thought: "…", speech: "", action: "filmContent", mood: job.shot.face },
        outcome: "started",
        reason: null,
        words: null,
      },
    },
  ];
}
