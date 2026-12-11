// World events as short past-tense lines, for Mando's memory and the run log.

import type { WorldEvent } from "@kimi-mando/shared";

export function describeEvent(event: WorldEvent): string {
  switch (event.type) {
    case "actionStarted":
      return `started ${event.action} (${event.minutes} min)`;
    case "actionFinished":
      return `finished ${event.action}`;
    case "contentPosted":
      return `posted a video: ${event.outcome}, +${event.coins} coins, +${event.followers} followers`;
    case "statsChecked":
      return `checked stats: ${event.followers} followers, +${event.gained} since the last check`;
  }
}
