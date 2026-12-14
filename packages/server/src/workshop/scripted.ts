// The workshop of a scripted run (`npm run server -- --scripted`), for trying
// out the game for free: no AI, no item maker and no author. Whatever Mando
// asks for is ready at once, and it's always the same small yellow box.

import { modelFile } from "../page";
import type { ItemsSide } from "./open";
import { smallModel } from "./small-files";

export function scriptedItems(): ItemsSide {
  const box = modelFile(smallModel());
  return {
    maker: { working: () => true, want: () => {}, outcome: () => "ready" },
    model: () => box,
    handle: () => false,
    start: () => {},
    stop: async () => {},
  };
}
