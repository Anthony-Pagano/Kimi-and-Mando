// What the server and its video worker say to each other (docs/hosting.md,
// "The video worker"). The worker is another computer, as making a video is far
// too much for the small one the world runs on. It asks for the video to make,
// makes it, and sends it back. Everything it asks needs the worker's key.

import { z } from "zod";
import { shotListSchema } from "./shot-list";

/** GET here for the video to make (nothing: 204). PUT the finished one to `/work/<id>`, or POST why it couldn't be made to `/work/<id>/failed`. */
export const WORK_PATH = "/work";

export const videoWorkSchema = z.object({
  /** Tells this video from any other. */
  id: z.string().regex(/^[0-9a-f]{32}$/),
  list: shotListSchema,
  /** When he filmed it, "15:30" in Sydney, and how messy it was. */
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  mess: z.number().min(0).max(100),
});
export type VideoWork = z.infer<typeof videoWorkSchema>;
