# Viewer step 3: apartment

**Goal:** the living area, bedroom, bathroom and kitchen, with rounded toy-style furniture: couch, TV, bed, fridge, and a desk with a camera and ring light (plus what the actions need: stove, sink, shower, toilet, basin, front door).

**Branch:** `viewer-step-3-apartment`, from `main`.

## Layout

A dollhouse seen from the front right. 11 m wide (x from −5.5 to 5.5) and 8 m deep (z from −4 at the back to 4 at the front):

| Room | x | z | Holds |
| --- | --- | --- | --- |
| Bedroom | −5.5 to −1 | −4 to 1 | bed, nightstand, desk with camera and ring light against the low wall (so Mando films facing the viewer), stool |
| Bathroom | −5.5 to −1 | 1 to 4 | shower in the back corner, basin on the back wall, toilet against the left wall (door into the bedroom) |
| Kitchen | −1 to 5.5 | −4 to −1.5 | counter with stove and sink, fridge (open to the living area) |
| Living area | −1 to 5.5 | −1.5 to 4 | couch, TV on a stand, coffee table, rug, front door |

- **Walls:** the back and left walls are full height. The walls between rooms are low (1 m), so the camera sees over them into every room. The front and right walls are a low rim, cut away like a dollhouse, and the front door stands in the right one.
- **Doors:** bedroom to living area, bathroom to bedroom, and the front door. Doorways are gaps in the walls.
- **Toy style:** every shape is rounded (rounded boxes, rounded cylinders, spheres, capsules, tori). No plain boxes or cylinders, which have sharp edges. Matte everywhere; only the TV screen, the ring light and the bedside lamp glow.

## Approach

- The whole apartment is data in `VISUALS.apartment`: room bounds and floor colours, wall segments with door gaps, and each piece of furniture as a list of rounded parts (shape, size, position, colour). The code only assembles it, so moving or recolouring anything is a config edit.
- `src/scene/shapes.ts`: `makePart(part, visuals)` turns one part into a mesh. Rounded cylinders are drawn by spinning a rounded outline (a lathe), since three.js cylinders have sharp rims.
- `src/scene/apartment.ts`: `createApartment(visuals)` returns `{ group, rooms, furniture, walls }`: one group per room (floor and furniture) and the walls.
- The rounded test block from step 1 is removed.

## Tasks

- [x] **Shapes:** `shapes.ts` with `makePart`. Tests: each shape is built at its position with its colour, matte, casting and catching shadows; glowing parts glow; nothing uses sharp-edged three.js geometry.
- [x] **Config:** `VISUALS.apartment`: `rooms`, `walls`, `furniture`. Tests (`apartment-config.test.ts`): rooms don't overlap and tile the apartment; each door lies within its wall.
- [x] **Apartment:** `apartment.ts` with `createApartment`. Tests: a floor per room inside its bounds; every piece of furniture sits fully inside its room (measured from the built meshes); the brief's furniture is all there; doorways are open (no wall where a door is); walls are the configured heights.
- [x] **Stage:** remove the test block; `main.ts` adds the apartment; camera and shadows framed for the apartment (the shadow test covers the apartment).
- [x] Screenshot, checks, review, merge.
