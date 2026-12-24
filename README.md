# Bamboozled

One samurai. One pogo stick. 108 steps to the temple bell.

**[Play it in the browser](https://vkhrystych.dev/ideas/bamboozled/)** on a computer or a phone

![Bamboozled](docs/title.jpg)

A very hard browser game. He never stops hopping: you steer him over 107 bamboo poles above a field of sharp stakes. Miss one and you start from the very beginning, with a haiku for comfort. There is a timer and a leaderboard: a world one on the site, one stored in your browser everywhere else.

A bot that plays far better than most people rings the bell about 13 times out of 300.

![The death screen](docs/death.jpg)

## Run

```bash
npm install
npm run dev
```

Then open http://localhost:5246.

## Controls

| | |
|---|---|
| Mouse | turn the camera |
| WASD | steer |
| Space, held on landing | big hop |
| Click, Shift or J | blade dash, cuts bamboo |
| R / Esc / M | restart / pause / mute |

On a phone: a stick under the left thumb, 跳 (big hop) and 斬 (dash) under the right one, a drag on the right half turns the camera. Upright or sideways.

A gamepad should work too: left stick steers, right stick turns the camera.

## Built with

Three.js and Vite, plain JavaScript. Every model, texture and sound is generated in code; the only asset files are two fonts and the two how-to loops, which are shot from the game itself (`tools/howto.mjs`).

- `src/core`: physics, course and bots, no rendering. The whole course is the table `P` in `level.js`.
- `src/gfx`: samurai, poles, grove, sky, effects.
- `src/touch.js`: the thumb controls. `node tools/touch.mjs` checks them with real touches, `tools/safari.mjs` in WebKit.
- `src/board.js`: the leaderboard of this browser. `src/online.js`: the world one, active only on vkhrystych.dev; your copy never calls it.
- `src/core/replay.js`: a run recorded as key presses. The server plays it again with the same `level.js` and `sim.js` and counts the poles itself. After changing the course or the physics, raise `REV`.
- `npm test`: checks the course, makes every single jump, then lets three human-like bots play 300 runs each.
- `?from=66` starts at a pole, `?bot=1` plays perfectly, `?bot=player` plays like a person. None of these are recorded.
- `node tools/live.mjs [port]` plays through all screens with real keys; the other scripts in `tools/` take pictures.

The game started out as a health inspector hopping over giant food. That version is the git tag `food`.

## License

[MIT](LICENSE). Take the code, take the idea, change it, sell it, make money on it. Do whatever you want.
