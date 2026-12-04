// WORDLOOM logic tests — run with: node --test tests/logic.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CFG = require('../game/src/config.js');
const Rng = require('../game/src/rng.js');
const Words = require('../game/src/words.js');
const World = require('../game/src/world.js');

test('deck: 50 entries, unique A-Z answers of 4-8 letters', () => {
  assert.equal(Words.DECK.length, CFG.DECK_SIZE);
  const seen = new Set();
  for (const entry of Words.DECK) {
    assert.match(entry.answer, /^[A-Z]{4,8}$/, entry.answer);
    assert.ok(!seen.has(entry.answer), 'duplicate answer ' + entry.answer);
    seen.add(entry.answer);
    assert.ok(entry.clue.length > 10, 'clue too short for ' + entry.answer);
    assert.ok(entry.category.length >= 4, 'category missing for ' + entry.answer);
  }
});

test('rng: same seed replays the same sequence', () => {
  const a = Rng.create(42);
  const b = Rng.create(42);
  for (let i = 0; i < 50; i++) assert.equal(a.next(), b.next());
  assert.notEqual(Rng.create(1).next(), Rng.create(2).next());
});

test('world: same seed deals the same first clue and grid', () => {
  const a = World.create(7);
  const b = World.create(7);
  assert.equal(a.clue.answer, b.clue.answer);
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual(a.path, b.path);
  assert.notDeepEqual(World.create(7).grid, World.create(8).grid);
});

test('world: the answer path is adjacent, unrepeated and spells the word', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const w = World.create(seed);
    const spelled = w.path.map((c) => w.grid[c]).join('');
    assert.equal(spelled, w.clue.answer, 'seed ' + seed);
    const seen = new Set();
    for (let k = 0; k < w.path.length; k++) {
      assert.ok(!seen.has(w.path[k]), 'repeated cell, seed ' + seed);
      seen.add(w.path[k]);
      if (k > 0) assert.ok(World.adjacent(w.path[k - 1], w.path[k]), 'gap, seed ' + seed);
    }
    assert.equal(w.grid.length, CFG.GRID_ROWS * CFG.GRID_COLS);
    for (const ch of w.grid) assert.match(ch, /^[A-Z]$/);
  }
});

test('trace: add adjacent, reject far and revisited tiles, toggle last off', () => {
  const w = World.create(11);
  World.startGame(w);
  const first = w.path[0];
  assert.equal(World.traceCell(w, first), 'added');
  assert.equal(World.traceCell(w, first), 'removed'); // toggle the last off
  assert.equal(World.traceCell(w, first), 'added');
  const second = w.path[1];
  assert.equal(World.traceCell(w, second), 'added');
  assert.equal(World.traceCell(w, first), 'ignored'); // traced, but not last
  // A far tile is not adjacent to the last traced tile.
  const far = w.grid.findIndex((_, i) => !World.adjacent(second, i) && w.trace.indexOf(i) === -1);
  assert.notEqual(far, -1);
  assert.equal(World.traceCell(w, far), 'ignored');
  assert.equal(World.traceCell(w, -1), 'ignored');
  assert.equal(World.traceCell(w, 36), 'ignored');
  assert.equal(World.tracedWord(w), w.clue.answer.slice(0, 2));
});

test('typeLetter: extends the trace with an adjacent matching tile', () => {
  const w = World.create(13);
  World.startGame(w);
  assert.equal(World.typeLetter(w, w.clue.answer[0]), 'added');
  assert.equal(World.typeLetter(w, w.clue.answer[1]), 'added');
  assert.equal(World.tracedWord(w), w.clue.answer.slice(0, 2));
  // Lowercase keys work too, and the third answer letter extends the trace.
  assert.equal(World.typeLetter(w, w.clue.answer[2].toLowerCase()), 'added');
  assert.equal(World.tracedWord(w), w.clue.answer.slice(0, 3));
  // With the trace full of the answer's first letters, a letter that is
  // not on any adjacent free tile is ignored.
  const before = w.trace.length;
  const last = w.trace[w.trace.length - 1];
  const freeLetters = new Set();
  World.neighbours(last).forEach((n) => {
    if (w.trace.indexOf(n) === -1) freeLetters.add(w.grid[n]);
  });
  const missing = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((ch) => !freeLetters.has(ch));
  if (missing) {
    assert.equal(World.typeLetter(w, missing), 'ignored');
    assert.equal(w.trace.length, before);
  }
});

test('submit: correct word scores, streaks and re-weaves a fresh clue', () => {
  const w = World.create(17);
  World.startGame(w);
  const firstAnswer = w.clue.answer;
  w.path.forEach((cell) => World.traceCell(w, cell));
  const expected = World.scoreFor(w);
  const res = World.submit(w);
  assert.equal(res.result, 'correct');
  assert.equal(res.points, expected);
  assert.ok(res.points >= firstAnswer.length * CFG.POINTS_PER_LETTER);
  assert.equal(w.score, expected);
  assert.equal(w.streak, 1);
  assert.equal(w.wordsFound.length, 1);
  assert.equal(w.wordsFound[0].word, firstAnswer);
  assert.equal(w.weaving, true);
  World.step(w, CFG.WEAVE_MS / 1000 + 0.05);
  assert.equal(w.weaving, false);
  assert.notEqual(w.clue.answer, firstAnswer);
  assert.equal(w.trace.length, 0);
});

test('submit: wrong word breaks the streak and clears the trace', () => {
  const w = World.create(19);
  World.startGame(w);
  w.streak = 3;
  // Trace two adjacent tiles that cannot be the answer (wrong by design:
  // trace the first two path letters, then a wrong neighbour).
  World.traceCell(w, w.path[0]);
  World.traceCell(w, w.path[1]);
  const res = World.submit(w);
  assert.equal(res.result, 'wrong');
  assert.equal(w.streak, 0);
  assert.equal(w.attempts, 1);
  assert.equal(w.trace.length, 0);
  assert.equal(w.feedback.kind, 'bad');
});

test('submit: a one-letter trace is too short', () => {
  const w = World.create(23);
  World.startGame(w);
  World.traceCell(w, w.path[0]);
  assert.equal(World.submit(w).result, 'short');
  assert.equal(w.attempts, 0);
});

test('score: speed bonus shrinks with time, streak multiplier caps at 2x', () => {
  const w = World.create(29);
  World.startGame(w);
  w.clueElapsed = 0;
  const fast = World.scoreFor(w);
  w.clueElapsed = 20;
  const slow = World.scoreFor(w);
  assert.ok(fast > slow, 'fast ' + fast + ' slow ' + slow);
  w.streak = 1;
  const m1 = World.multiplier(w);
  w.streak = 11;
  assert.equal(World.multiplier(w), CFG.STREAK_MAX);
  assert.ok(m1 < CFG.STREAK_MAX);
});

test('hint: reveals the next letter, costs points, then runs out', () => {
  const w = World.create(31);
  World.startGame(w);
  w.score = 100;
  const cell = World.hint(w);
  assert.equal(cell, w.path[0]);
  assert.equal(w.hintsLeft, CFG.HINTS_PER_GAME - 1);
  assert.equal(w.score, 100 - CFG.HINT_COST);
  assert.equal(w.hintRevealed[0], true);
  assert.equal(World.hint(w), w.path[1]);
  World.hint(w);
  assert.equal(World.hint(w), null); // out of hints
});

test('shuffle: keeps the answer path, spends a shuffle, then runs out', () => {
  const w = World.create(37);
  World.startGame(w);
  const pathLetters = w.path.map((c) => w.grid[c]).join('');
  const ok = World.shuffle(w);
  assert.equal(ok, true);
  assert.equal(w.path.map((c) => w.grid[c]).join(''), pathLetters);
  assert.equal(w.shufflesLeft, CFG.SHUFFLES_PER_GAME - 1);
  World.shuffle(w);
  assert.equal(World.shuffle(w), false);
});

test('timer: counts down, ticks in the last 10s, ends the game', () => {
  const w = World.create(41);
  World.startGame(w);
  World.step(w, 1);
  assert.ok(Math.abs(w.timeLeft - (CFG.GAME_SECONDS - 1)) < 1e-9);
  World.step(w, CFG.GAME_SECONDS - 12);
  assert.equal(w.tick, false); // 11s left: no tick yet
  World.step(w, 1); // 10s left: the first last-seconds tick fires
  assert.equal(w.tick, true);
  World.step(w, 1.5); // crosses into 9s: ticks again
  assert.equal(w.tick, true);
  w.timeLeft = 0.05;
  World.step(w, 0.1);
  assert.equal(w.state, 'over');
  assert.equal(w.timeLeft, 0);
});

test('pause: freezes the clock until resumed', () => {
  const w = World.create(43);
  World.startGame(w);
  World.step(w, 2);
  const left = w.timeLeft;
  assert.equal(World.pause(w), true);
  assert.equal(w.state, 'paused');
  World.step(w, 5);
  assert.equal(w.timeLeft, left);
  assert.equal(World.pause(w), true);
  assert.equal(w.state, 'play');
  World.step(w, 1);
  assert.ok(w.timeLeft < left);
});

test('startGame: resets score, streak, hints, shuffles and the clock', () => {
  const w = World.create(47);
  World.startGame(w);
  w.score = 500; w.streak = 5; w.hintsLeft = 0; w.shufflesLeft = 0;
  w.wordsFound.push({ word: 'TEST', points: 10 });
  World.startGame(w);
  assert.equal(w.score, 0);
  assert.equal(w.streak, 0);
  assert.equal(w.hintsLeft, CFG.HINTS_PER_GAME);
  assert.equal(w.shufflesLeft, CFG.SHUFFLES_PER_GAME);
  assert.equal(w.wordsFound.length, 0);
  assert.equal(w.timeLeft, CFG.GAME_SECONDS);
  assert.equal(w.state, 'play');
});

test('full game: an autopilot weaves words until the clock ends', () => {
  const w = World.create(53);
  w.best = 0;
  World.startGame(w);
  let guard = 0;
  while (w.state === 'play' && guard++ < 600) {
    w.path.forEach((cell) => World.traceCell(w, cell));
    const res = World.submit(w);
    assert.equal(res.result, 'correct');
    World.step(w, CFG.WEAVE_MS / 1000 + 0.05);
  }
  assert.equal(w.state, 'over');
  assert.ok(w.wordsFound.length >= 5, 'wove ' + w.wordsFound.length);
  assert.ok(w.score > 0);
  assert.equal(w.newBest, true);
  assert.equal(w.best, w.score);
});
