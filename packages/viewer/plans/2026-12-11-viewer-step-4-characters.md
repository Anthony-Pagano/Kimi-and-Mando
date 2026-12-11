# Viewer step 4: placeholder characters

**Goal:** Mando and Kimi built from simple rounded shapes in their palette colours, at the right relative sizes, moving to the right spot for each action.

**Branch:** `viewer-step-4-characters`, from `main`.

## Decisions (made with the reviewer, overnight; recorded in `docs/decisions.md`)

- **Sizes:** Mando is about 1.5 m tall with a head about a third of his height (the art style's head to body roughly 1:2). Kimi is about 0.4 m tall, three quarters of his head's height.
- **Spots:** a table in the config says where Mando goes for each action: a place on the floor plan, which way he faces, how high the surface is, and a pose (stand, sit or lie). Actions the design allows in several rooms pick the spot for the room he's in; "anywhere" actions with the phone use each room's phone spot (the bed in the bedroom, the couch in the living area, the stool in the kitchen). Talking to Kimi keeps him where he is. Anything else falls back to the room's idle spot.
- **Poses** are only moved and turned models for now (sitting lowers him onto the seat, lying lays him on his back). Proper bent-knee poses come with step 6.
- **Walking:** the floor is cut into 10 cm squares; squares near furniture or walls are blocked, and an A* search finds the shortest way through free squares (doorways included), pulled tight into a few straight legs. Spots inside furniture (a seat, the bed) have a `from` point where he stands before settling in. He walks slowly (a sloth), and re-routes from wherever he is if the world changes mid-walk. The front door swings open as he passes.
- **Away:** he walks out through the front door to a point outside and disappears; he comes back in the same way.
- **Kimi:** hovers at his shoulder (an offset for each pose) and glides after him. While he's away she wanders like a pet: she picks a random spot in a random room, flies there at head height, pauses, and picks another. The randomness is only for looks.
- **First update:** both are placed straight at their spots, without walking.

## Files

- `src/config/visuals.ts`: `characters` (Mando's and Kimi's parts, sizes, speeds), `spots`, `actionSpots`, `roomSpots`, `doorways`.
- `src/characters/spots.ts`: `spotFor(mando, visuals)`: the spot name for his state, or "away".
- `src/characters/nav-grid.ts`: `createNavGrid(apartment, visuals)`: `isFree(point)`, `route(from, to)`.
- `src/characters/walker.ts`: `Walker`: follows a route at a speed, turning to face where it goes.
- `src/characters/models.ts`: `createMando(visuals)`, `createKimi(visuals)` (wings, tail and head as named groups for step 5), `poseMando(model, spot, visuals)`.
- `src/characters/director.ts`: `createDirector(...)`: takes each `WorldUpdate`, sets targets, and moves both characters every frame.

## Tasks

- [x] **Spots:** config tables and `spotFor`. Tests: every action, in every room the design allows it, gets a spot in that room (away actions: away); every spot lies inside its room and on a free patch of floor (not inside furniture, except the furniture it's for).
- [x] **Routes:** `createNavGrid` (`isFree`, `route`). Tests: furniture and walls are blocked, doorways and the rug free; every spot's way in is free; a route between every pair of spots starts and ends where asked and every leg is clear; routes are smoothed; starting inside furniture steps straight out.
- [x] **Walker:** tests: moves at the configured speed, arrives, faces the way it walks then turns to the spot's facing, and takes a new route from where it is.
- [x] **Models:** tests: Mando's height and head share; Kimi's height is three quarters of his head; palette colours from the art style; Kimi's wings, tail and head are named groups.
- [x] **Director:** tests (fake time): the first update places both at once; a new action walks him there and poses him on arrival; away walks him out and hides him, then brings him back; Kimi follows his shoulder at home and wanders inside the apartment while he's away.
- [ ] **Hook up** in `main.ts`; screenshot; checks; review; merge.
