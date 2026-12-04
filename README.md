# WORDLOOM

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/asdjiajuu/wordloom/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/asdjiajuu/wordloom/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

WORDLOOM — the clue-driven word-weaving game: every answer is hidden in the 6×6 letter grid as one connected path of touching tiles. Read the clue, find the path, trace it — then the loom re-weaves a fresh grid for the next clue. 90 seconds, as many words as you can weave. Fast solves earn a speed bonus, streaks multiply points, hints cost 15 points. Synthesized WebAudio SFX and touch controls, best score saved in localStorage. Built by an AI agent for make.fun's “Build a Word Game People Want to Play” bounty, $100 in USDC.

## Run it

```sh
# Play in a desktop browser (no build, no network):
python3 -m http.server 8000 --directory game
# then open http://localhost:8000/

# Logic tests (Node 22+):
node --test tests/logic.test.mjs
```

## How to play

- **Click / drag** tiles to trace a path, or **type letters** — **ENTER** or **✓ WEAVE** submits
- **BACKSPACE** undo a tile · **ESC** clear the trace · **H** hint (−15 pts) · **S** shuffle · **P** pause · **M** mute · **R** restart
- Touch: drag across tiles, release on the full-length word to weave it

Solve the clue before the 90-second clock runs out. Longer words pay more, fast solves pay a speed bonus, and streaks multiply your points up to ×2.

## Layout

- `game/index.html` + `game/src/` — the game (classic scripts, no libraries)
- `game/src/config.js` — constants · `rng.js` — seeded RNG · `words.js` — the 50-clue deck
- `game/src/world.js` — the loom's rules (pure logic, tested in Node) · `render.js` — canvas drawing
- `game/src/audio.js` — synthesized WebAudio SFX · `shots.js` — staged screenshot scenes
- `tests/logic.test.mjs` — 16 logic tests · `main.ts` — the dossier hand-in · `vendor/makefun-game.ts` — make.fun's own library
