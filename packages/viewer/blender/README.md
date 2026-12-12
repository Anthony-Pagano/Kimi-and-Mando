# Mando's and Kimi's models

`build_mando.py` makes Mando's model from scratch in Blender and writes it to
`public/models/mando.glb`, which the viewer loads in place of the placeholder.
It builds:

- his rounded pieces, each pinned whole to one bone;
- a skeleton with Mixamo's bone names, in a T-pose;
- his clips (standing, sitting, walking, one for each thing he does, and his gags in the cloud: `CLIPS` in the script), in place;
- a painted face for each mood (bored, smug, guilty, excited), and one for when he's asleep.

## Rebuilding it

You need Blender (free, 4.4 or later; made with 5.3). From this folder:

```
blender --background --factory-startup --python build_mando.py -- ../public/models/mando.glb
```

From WSL with Blender installed on Windows:

```
"/mnt/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" --background --factory-startup \
  --python "$(wslpath -w build_mando.py)" -- "$(wslpath -w ../public/models/mando.glb)"
```

Then run `npm test`: `src/characters/mando-glb.test.ts` checks the new file
still fits the viewer (pieces, clips, faces, sitting and lying heights).

## Changing him

Edit the script, not the file: sizes and colours are at the top and match
the placeholder in `src/config/visuals.ts`. If you change his size, sitting or
lying shape, keep `SIT_BOTTOM` here equal to `sitBottom` there, or the test
will say so. The node names the viewer looks for (bones,
`faceBored`…) are listed in the config under `characters.mando.glb`.

## Kimi

`build_kimi.py` makes Kimi and writes `public/models/kimi.glb`. She has no
skeleton and no clips: the viewer moves her in code. The file is a tree of
joints (`body`, holding `head`, `wingLeft`, `wingRight` and `tail`), each at
the point it turns about and holding its rounded parts. Her face (eyes and
cheeks) is painted on one thin shell, `face`. Run it the same way:

```
blender --background --factory-startup --python build_kimi.py -- ../public/models/kimi.glb
```

`src/characters/kimi-glb.test.ts` checks the result. Her pivots, resting
angles and size match the placeholder (`KIMI_MODEL` in `src/config/visuals.ts`);
keep them matching, and keep `body` and `head` unturned and at full size,
since her motion sets those outright.

## The little pictures

`build_icons.py` makes the pictures for the display along the top of the
window (the coin, the drumstick, the soap and so on) and writes them to
`public/icons`. Each is a little toy, photographed with the same light and
camera. Give it the folder:

```
blender --background --factory-startup --python build_icons.py -- ../public/icons
```

Git shows the files as changed after every run, even with nothing to see:
Blender writes how long the picture took into them.

## Shared parts

`toy_shapes.py` holds what both scripts use: the rounded shapes, the colours
and finish, painting a face picture onto a thin shell, and the export.
