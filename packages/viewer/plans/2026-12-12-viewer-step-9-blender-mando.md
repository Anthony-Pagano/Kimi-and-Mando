# Viewer step 9: the real Mando, from Blender

**Goal:** a Blender-made Mando (`packages/viewer/public/models/mando.glb`) with:
- a skeleton named like Mixamo's;
- the eight clips;
- the four mood faces.

The viewer loads it in place of the placeholder. Built only with free tools (Blender), with no Mixamo upload needed (the author asked to try without one first).

**Branch:** `viewer-step-9-blender-mando`, from `main`.

## Decisions (made with the reviewer overnight; recorded in `docs/decisions.md`)

- **Made by a script kept in the repo:** `packages/viewer/blender/build_mando.py`.
  - Run headless: `blender --background --factory-startup --python build_mando.py -- <out.glb>`.
  - It builds the model, skeleton, clips and faces from scratch, so the GLB can be rebuilt and changed by editing code, not by hand-editing a .blend.
  - The measurements and colours come from the same numbers as the placeholder (written into the script, with a comment pointing at visuals.ts), so the viewer's seat and bed heights fit both.
- **Shape:** soft, rounded pieces (smooth-shaded spheres, capsules and rounded boxes) like a vinyl toy, each pinned whole to one bone. That means no stretchy skin weights to get wrong, and the joints are round ball joints, which suits the toy style.
  - Upper and lower arms and legs are separate pieces, so elbows and knees bend.
- **Skeleton:** Mixamo's bone names (`mixamorig:Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`, `LeftShoulder`, `LeftArm`, `LeftForeArm`, `LeftHand`, `LeftUpLeg`, `LeftLeg`, `LeftFoot`, `LeftToeBase`, and the same on the right).
  - Modelled in a T-pose, Mixamo's rest pose, so clips from Mixamo or Quaternius could be used later.
  - Kimi hovers by `mixamorig:LeftArm`, the shoulder joint.
- **Clips:** the eight, hand-keyed in the script, looping, in place.
  - The hips never travel forward, since the director moves him; any hip movement is part of the pose itself.
  - Sitting bends the knees, so his shins hang over the seat; the hips rise 4 cm so his thighs rest at `sitBottom`.
  - Lying tips him back about his feet, exactly like the placeholder, with his chin tucked so his round head rests on the bed; the viewer's lift heights fit.
- **Faces:** the design's "swappable face textures". Each mood's face is painted by the script into an image and shown on a thin shell over the front of his head (over the fur or the mask, whichever sticks out more).
  - There are four decals (`faceBored`, `faceSmug`, `faceGuilty`, `faceExcited`) on the head bone, each with its own picture inside the GLB.
  - The viewer's existing `show(mood)` shows one and hides the rest, the same as the placeholder. The loader finds them by name.
- **The phone:** a mesh named `Phone` in his right hand.

## Files

- `packages/viewer/blender/build_mando.py`: the build script. `packages/viewer/blender/README.md` says how to run it.
- `packages/viewer/public/models/mando.glb`: the result (committed; it's an asset).
- `src/characters/load-mando.ts`: also finds the mood faces by name.
- `src/config/visuals.ts`: the GLB's face node names (`characters.mando.glb.faces`).
- `src/characters/mando-glb.test.ts`: the committed GLB loads, with its height, pieces, clips and faces as expected.

## Tasks

- [x] Script: body, skeleton, binding, faces, phone, clips, export.
- [x] Loader: faces as pieces.
- [x] Test of the real file: height, feet on the floor, every piece and clip found, four faces, sitting puts the seat of his shorts at `sitBottom`, lying puts his back at `lieLift`.
- [x] Screenshots: every clip and every face in the viewer.
- [ ] Hook up: checks, review, merge.
