# Mando's model

`build_mando.py` makes Mando's model from scratch in Blender and writes it to
`public/models/mando.glb`, which the viewer loads in place of the placeholder.
It builds:

- his rounded pieces, each pinned whole to one bone;
- a skeleton with Mixamo's bone names, in a T-pose;
- his eight clips (idle, walk, sit, sitPhone, sitGaming, lieDown, eat, talk), looping and in place;
- a painted face for each mood (bored, smug, guilty, excited).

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
will say so. The node names the viewer looks for (bones, `Phone`,
`faceBored`…) are listed in the config under `characters.mando.glb`.
