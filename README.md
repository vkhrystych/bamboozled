# Health Hazard

A deadpan health inspector climbs 100 metres of unsafe food on a pogo stick. Two minutes if you never fall. You will fall, and every fall goes all the way back to the table.

three.js + Vite. Every model, texture, sound and tune is generated in code, there are no downloaded assets (the two fonts, Lilita One and Special Elite, come from npm).

    npm install
    npm run dev      # http://localhost:5246
    npm run build && npm run stable   # http://localhost:5247

**Controls:** mouse looks, WASD leans, hold Space (or the mouse button) to load the spring, the dotted arc shows where you will land, let go to jump, R restarts, M mutes. A gamepad works too (left stick, right stick, A).

## Where things are

- `src/core/sim.js`: the pogo physics. All feel lives in `TUNE`.
- `src/core/kinds.js`: every food, its collision shape and how it treats a pogo stick (bounce, softness, slip, kick).
- `src/core/level.js`: the climb, one line per platform.
- `src/gfx/toon.js`: cel shading, ink outlines and the vertex shader that dents, squashes, ripples and shears the food.
- `src/gfx/food.js`: the models. `src/gfx/inspector.js`: the man himself.

## Checks

- `node test/human.mjs`, `node test/miss.mjs`: a clumsy keyboard player (late, off-aim) measures how hard the climb really is, jump by jump.
- `npm test`: bots play the level headlessly. Every single jump must be makeable, every fall must reach the table.
- `node tools/live.mjs`, `node tools/full.mjs`: real input and a full run in headless Chrome (needs `npm run dev`).
- `?bot=1&auto` lets a bot play, `?gallery` shows all the food.
