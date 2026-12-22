# Bamboozled

A samurai on a pogo stick, 107 bamboo poles over a field of stakes, one temple bell. One mistake and it is a haiku. three.js, everything procedural.

- `npm run dev` on 5246, `npm run build && npx vite preview --port 5247`
- `npm test`: the course, every single jump, three human-like bots (`fast` skips the bots, `jumps` ranks the hardest jumps)
- `node tools/live.mjs [port]`: real keys, real time, all screens. `tools/tour.mjs`, `act.mjs`, `hero.mjs`, `shot.mjs`: pictures into `shots/`

Controls: mouse turns the camera (right stick on a gamepad), WASD steer, hold Space on landing for a big hop, click / Shift / J blade dash, R restart, Esc pause, M mute, gamepad works.

`?from=66` starts at a pole for practice or filming (not recorded), `?bot=1` plays perfectly, `?bot=player` plays like a person.

- `src/core`: physics, course, bots, no rendering. The course is the table `P` in `level.js`.
- `src/gfx`: samurai, poles, grove, sky, effects. `src/board.js`: the leaderboard, on this computer only for now.
- The first version of the game (food, a health inspector) is git tag `food`.
