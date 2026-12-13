// The gags at home: which of them fit what he or she is doing right now, and
// how each goes over the action it's in. Read from the tables in the config
// (`GAGS.mandoHome` and `GAGS.kimiHome`). Whose turn it is and which one comes
// is worked out in gag-turns.ts.

import type { ItemName, KimiActionName, MandoActionName, WorldState } from "@kimi-mando/shared";
import type { ClipName, KimiActionGag, KimiSpotName, KimiStage, MandoFaceName, MandoGag, Pose, PropHold, Visuals } from "../config/visuals";
import type { MandoNow } from "./look-now";

/** What he holds during a gag, instead of what he had: its own list, or what he had, but for anything that's one of its things now. */
export const gagHolds = ({ holds, things = {} }: MandoGag, had: readonly PropHold[]): readonly PropHold[] => holds ?? had.filter(({ prop }) => !(prop in things));

/**
 * Whether a gag shows one of the two things of his that can go missing: in his
 * claws (his phone has a few shapes, all called "phone…") or as a thing of its
 * own, which has to be called by that name too.
 */
const shows = ({ holds = [], things = {} }: MandoGag, item: ItemName): boolean => [...holds.map(({ prop }) => prop), ...Object.keys(things)].some((name) => name.startsWith(item));

/** What he's at, for choosing a gag. */
export interface HisMoment {
  readonly action: MandoActionName | undefined;
  /** How he looks, with the place he's at as its target. */
  readonly look: MandoNow;
  /** He's only stopping there on his way: just the gags that name that place. */
  readonly stopping?: boolean;
  readonly items: WorldState["items"];
  /** The clips his model has: without its clip, a gag would have him stand up in the middle of the couch. */
  readonly clips: ReadonlySet<string>;
}

/** What he plays for a gag, in the pose he's in. */
export const gagClip = ({ clip, seatedClip }: MandoGag, pose: Pose): ClipName => (pose === "sit" && seatedClip ? seatedClip : clip);

/** The face a gag gives him, `seconds` into it, or undefined: the one he had. */
export const gagFace = ({ face, faces = [] }: MandoGag, seconds: number): MandoFaceName | undefined => faces.findLast(({ at }) => at <= seconds)?.face ?? face;

/**
 * The names of his gags that fit what he's doing, as he looks now: for this
 * action, this part of it, this place and this pose. One that shows his phone
 * or the controller needs him to have it, or it would give away (or get
 * wrong) where it is.
 */
export function hisGagsFor({ action, look, stopping = false, items, clips }: HisMoment, visuals: Visuals): string[] {
  const { spots: places, mando } = visuals.characters;
  const { target } = look;
  if (target === "away") return [];
  const { pose } = places[target];
  const likeAction = action && (mando.looks[action].gagsOf ?? action);
  return Object.entries(visuals.gags.mandoHome)
    .filter(([, gag]) => {
      const { during, spots, within } = gag;
      const clip = gagClip(gag, pose);
      if (during !== likeAction || !clips.has(clip) || mando.clips.poses[clip] !== pose) return false;
      if ((spots ? !spots.includes(target) : stopping) || (within && within !== look.clip)) return false;
      // Lying by him, it would be there twice.
      if (shows(gag, "phone") && (items.phone !== "withMando" || look.phone === "rest")) return false;
      return !shows(gag, "controller") || look.controller === "hands";
    })
    .map(([name]) => name);
}

/** The names of her gags for this part of this action, with him at what he's doing. Where she is, and who's in the way, is seen to in kimi-flight.ts (`gagsThatFit`). */
export function herGagsFor({ action, part, his }: { readonly action: KimiActionName | undefined; readonly part: number; readonly his: MandoActionName | undefined }, visuals: Visuals): string[] {
  return Object.entries(visuals.gags.kimiHome)
    .filter(([, gag]) => gag.during === action && (gag.part === undefined || gag.part === part) && (!gag.whileHe || (his !== undefined && gag.whileHe.includes(his))))
    .map(([name]) => name);
}

/** The part of her action with her gag laid over it: the same place, with the gag's own gesture and (if it has any) things, turned its way. */
export function withGag(stage: KimiStage, gag: KimiActionGag): KimiStage {
  return { ...stage, gesture: gag.gesture, holds: gag.holds === undefined ? stage.holds : (gag.holds ?? undefined), turned: gag.turned ?? stage.turned };
}

/** Whether a gag of hers has this thing of his in her paws at any moment of it. */
export const showsHis = (item: ItemName, { holds, steps = [] }: KimiActionGag): boolean => holds === item || steps.some((step) => step.holds === item || step.takes === item);

/** On her way to the gag's own place: she still has what the action has her hold, and leaves what it left. */
export const offToGagAt = (stage: KimiStage, at: KimiSpotName): KimiStage => ({ ...stage, at, turned: undefined, hops: undefined });

/**
 * What the gag's step has changed, `seconds` into it, laid over the rest:
 * what a step leaves out is as it was without it. Once the gag is over, or
 * broken off, nothing of this is left: it's worked out afresh each frame.
 */
export function withStep(stage: KimiStage, { steps = [] }: Pick<KimiActionGag, "steps">, seconds: number): KimiStage {
  const step = steps.findLast(({ after }) => after <= seconds);
  if (!step) return stage;
  const { holds, shows, effects = stage.effects, ringLight, takes = stage.takes } = step;
  return {
    ...stage,
    effects,
    takes,
    holds: holds === undefined ? stage.holds : (holds ?? undefined),
    // Instead of all that the action has lying there: what it left, too.
    ...(shows ? { shows, leaves: undefined } : {}),
    ...(ringLight === undefined ? {} : { ringLight: ringLight ? "on" : undefined }),
  };
}
