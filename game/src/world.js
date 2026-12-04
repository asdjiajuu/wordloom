// WordloomWorld — the loom's rules. Pure logic, no DOM: every function
// takes the world object and is testable in Node.
//
// The twist: each clue is a definition, and the answer word is woven into
// the 6x6 letter grid as one connected path. The player traces adjacent
// tiles to spell it. A solved word is woven away and the loom re-weaves a
// fresh grid for the next clue. 90 seconds, as many words as you can weave.
(function (root) {
  'use strict';

  function loadDeps() {
    if (typeof module !== 'undefined' && module.exports) {
      return {
        CFG: require('./config.js'),
        Rng: require('./rng.js'),
        Words: require('./words.js')
      };
    }
    return { CFG: root.WordloomConfig, Rng: root.WordloomRng, Words: root.WordloomWords };
  }
  var deps = loadDeps();
  var CFG = deps.CFG;
  var Rng = deps.Rng;
  var DECK = deps.Words.DECK;

  // Letters weighted toward common English, so filler tiles read naturally.
  var FILLER_BAG = 'EEEEAAAAOOOIIINNNRRRTTLLSSUUUDDGGGBCCMMPPFFHHVVWWYYKJXQZ';

  function idx(row, col) { return row * CFG.GRID_COLS + col; }
  function rowOf(i) { return Math.floor(i / CFG.GRID_COLS); }
  function colOf(i) { return i % CFG.GRID_COLS; }

  function adjacent(a, b) {
    var dr = Math.abs(rowOf(a) - rowOf(b));
    var dc = Math.abs(colOf(a) - colOf(b));
    return dr <= 1 && dc <= 1 && !(dr === 0 && dc === 0);
  }

  function neighbours(i) {
    var out = [];
    var r = rowOf(i), c = colOf(i);
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        var nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < CFG.GRID_ROWS && nc >= 0 && nc < CFG.GRID_COLS) {
          out.push(idx(nr, nc));
        }
      }
    }
    return out;
  }

  // Walk the answer onto the grid as one connected path of adjacent cells.
  // Retries from a fresh start cell until the whole word fits.
  function placePath(rng, word) {
    for (var attempt = 0; attempt < 300; attempt++) {
      var path = [rng.int(0, CFG.GRID_ROWS * CFG.GRID_COLS - 1)];
      var used = {};
      used[path[0]] = true;
      var ok = true;
      for (var k = 1; k < word.length; k++) {
        var options = neighbours(path[path.length - 1]).filter(function (n) { return !used[n]; });
        if (options.length === 0) { ok = false; break; }
        var next = rng.pick(options);
        path.push(next);
        used[next] = true;
      }
      if (ok) return path;
    }
    return null;
  }

  function fillGrid(rng, word, path) {
    var grid = new Array(CFG.GRID_ROWS * CFG.GRID_COLS);
    for (var i = 0; i < grid.length; i++) {
      grid[i] = FILLER_BAG[rng.int(0, FILLER_BAG.length - 1)];
    }
    for (var k = 0; k < word.length; k++) grid[path[k]] = word[k];
    return grid;
  }

  function create(seed) {
    var rng = Rng.create(seed);
    var w = {
      state: 'title', // title | play | paused | over
      seed: seed,
      rng: rng,
      deck: rng.shuffle(DECK),
      deckIndex: 0,
      grid: [],
      path: [],
      clue: null,
      trace: [],
      score: 0,
      streak: 0,
      bestStreak: 0,
      wordsFound: [],
      attempts: 0,
      correctSubmits: 0,
      hintsLeft: CFG.HINTS_PER_GAME,
      shufflesLeft: CFG.SHUFFLES_PER_GAME,
      hintRevealed: {}, // path position -> true
      timeLeft: CFG.GAME_SECONDS,
      clueElapsed: 0,
      weaving: false,
      weaveT: 0,
      feedback: null, // { kind: 'good'|'bad'|'info', text, t }
      lastTickSecond: -1,
      tick: false, // set by step() when a new whole second ticks in the last 10s
      best: 0,
      newBest: false,
      solvedFlash: 0, // seconds left of the green solve flash
      shakeT: 0 // seconds left of the red shake
    };
    // A demo grid behind the title screen, so the title is never bare.
    dealClue(w);
    return w;
  }

  // Deal the next clue: next deck entry, woven into a fresh grid.
  function dealClue(w) {
    if (w.deckIndex >= w.deck.length) {
      w.deck = w.rng.shuffle(DECK);
      w.deckIndex = 0;
    }
    w.clue = w.deck[w.deckIndex++];
    var path = placePath(w.rng, w.clue.answer);
    // placePath is effectively total for words up to 8 letters on 6x6;
    // the loop above retries 300 times, so a null here means a bug.
    if (!path) throw new Error('could not place answer ' + w.clue.answer);
    w.path = path;
    w.grid = fillGrid(w.rng, w.clue.answer, path);
    w.trace = [];
    w.hintRevealed = {};
    w.clueElapsed = 0;
    w.weaving = false;
    w.weaveT = 0;
  }

  function tracedWord(w) {
    return w.trace.map(function (i) { return w.grid[i]; }).join('');
  }

  function multiplier(w) {
    return Math.min(CFG.STREAK_MAX, 1 + CFG.STREAK_STEP * Math.max(0, w.streak - 1));
  }

  function scoreFor(w) {
    var len = w.clue.answer.length;
    var base = len * CFG.POINTS_PER_LETTER;
    var bonus = Math.max(0, CFG.SPEED_BONUS_SECONDS - Math.ceil(w.clueElapsed)) * CFG.SPEED_BONUS_PER_SECOND;
    return Math.round((base + bonus) * multiplier(w));
  }

  function startGame(w) {
    w.score = 0;
    w.streak = 0;
    w.bestStreak = 0;
    w.wordsFound = [];
    w.attempts = 0;
    w.correctSubmits = 0;
    w.hintsLeft = CFG.HINTS_PER_GAME;
    w.shufflesLeft = CFG.SHUFFLES_PER_GAME;
    w.timeLeft = CFG.GAME_SECONDS;
    w.newBest = false;
    w.feedback = null;
    w.deck = w.rng.shuffle(DECK);
    w.deckIndex = 0;
    dealClue(w);
    w.state = 'play';
  }

  function canPlay(w) {
    return w.state === 'play' && !w.weaving;
  }

  // Trace one tile by index. Clicking the last traced tile removes it.
  // Returns 'added' | 'removed' | 'ignored'.
  function traceCell(w, cell) {
    if (!canPlay(w)) return 'ignored';
    if (cell < 0 || cell >= w.grid.length) return 'ignored';
    var last = w.trace[w.trace.length - 1];
    if (last === cell) {
      w.trace.pop();
      return 'removed';
    }
    if (w.trace.indexOf(cell) !== -1) return 'ignored';
    if (w.trace.length === 0) {
      w.trace.push(cell);
      return 'added';
    }
    if (adjacent(last, cell)) {
      w.trace.push(cell);
      return 'added';
    }
    return 'ignored';
  }

  // Keyboard play: a letter key extends the trace with an adjacent tile
  // holding that letter. When the trace so far follows the answer's path,
  // the next path tile wins the tie: typing the answer's letters in order
  // must always trace the answer, never a stray look-alike tile.
  function typeLetter(w, ch) {
    if (!canPlay(w)) return 'ignored';
    ch = ch.toUpperCase();
    var last = w.trace.length ? w.trace[w.trace.length - 1] : null;
    if (last === null) {
      // Fresh trace: the answer's first tile wins, else the first match.
      if (w.grid[w.path[0]] === ch) {
        w.trace.push(w.path[0]);
        return 'added';
      }
    } else {
      var onPath = true;
      for (var k = 0; k < w.trace.length; k++) {
        if (w.trace[k] !== w.path[k]) { onPath = false; break; }
      }
      if (onPath && w.trace.length < w.path.length) {
        var nextPath = w.path[w.trace.length];
        if (w.grid[nextPath] === ch) {
          w.trace.push(nextPath);
          return 'added';
        }
      }
    }
    var candidates = [];
    for (var i = 0; i < w.grid.length; i++) {
      if (w.grid[i] !== ch) continue;
      if (w.trace.indexOf(i) !== -1) continue;
      if (last === null || adjacent(last, i)) candidates.push(i);
    }
    if (!candidates.length) return 'ignored';
    w.trace.push(candidates[0]);
    return 'added';
  }

  function undoTrace(w) {
    if (!canPlay(w)) return false;
    if (!w.trace.length) return false;
    w.trace.pop();
    return true;
  }

  function clearTrace(w) {
    if (!canPlay(w)) return false;
    if (!w.trace.length) return false;
    w.trace = [];
    return true;
  }

  function submit(w) {
    if (!canPlay(w)) return { result: 'ignored' };
    var word = tracedWord(w);
    if (word.length < 2) {
      w.feedback = { kind: 'info', text: 'Trace at least 2 letters, then submit.', t: 1.6 };
      return { result: 'short' };
    }
    w.attempts++;
    if (word === w.clue.answer) {
      var points = scoreFor(w);
      w.score += points;
      w.streak++;
      if (w.streak > w.bestStreak) w.bestStreak = w.streak;
      w.correctSubmits++;
      w.wordsFound.push({ word: word, points: points });
      w.feedback = {
        kind: 'good',
        text: word + '  +' + points + (w.streak > 1 ? '  ·  streak x' + multiplier(w).toFixed(1) : ''),
        t: 1.4
      };
      w.solvedFlash = 0.6;
      w.weaving = true;
      w.weaveT = CFG.WEAVE_MS / 1000;
      w.trace = [];
      return { result: 'correct', points: points, word: word };
    }
    w.streak = 0;
    w.feedback = { kind: 'bad', text: word + ' is not the word — try again.', t: 1.6 };
    w.shakeT = 0.45;
    w.trace = [];
    return { result: 'wrong', word: word };
  }

  // Reveal the next unrevealed letter of the answer, on its tile.
  // Returns the tile index, or null when nothing is left to reveal.
  function hint(w) {
    if (!canPlay(w)) return null;
    if (w.hintsLeft <= 0) {
      w.feedback = { kind: 'info', text: 'No hints left.', t: 1.4 };
      return null;
    }
    for (var k = 0; k < w.path.length; k++) {
      if (!w.hintRevealed[k]) {
        w.hintRevealed[k] = true;
        w.hintsLeft--;
        w.score = Math.max(0, w.score - CFG.HINT_COST);
        w.feedback = {
          kind: 'info',
          text: 'Hint: letter ' + (k + 1) + ' of ' + w.clue.answer.length +
            ' is ' + w.clue.answer[k] + '  (−' + CFG.HINT_COST + ' pts)',
          t: 2.0
        };
        return w.path[k];
      }
    }
    return null;
  }

  // Re-randomize every tile that is not part of the answer's path.
  function shuffle(w) {
    if (!canPlay(w)) return false;
    if (w.shufflesLeft <= 0) {
      w.feedback = { kind: 'info', text: 'No shuffles left.', t: 1.4 };
      return false;
    }
    var onPath = {};
    w.path.forEach(function (c) { onPath[c] = true; });
    for (var i = 0; i < w.grid.length; i++) {
      if (!onPath[i]) w.grid[i] = FILLER_BAG[w.rng.int(0, FILLER_BAG.length - 1)];
    }
    w.shufflesLeft--;
    w.trace = [];
    w.feedback = { kind: 'info', text: 'Loom shuffled — the answer path stays put.', t: 1.4 };
    return true;
  }

  function pause(w) {
    if (w.state === 'play') { w.state = 'paused'; return true; }
    if (w.state === 'paused') { w.state = 'play'; return true; }
    return false;
  }

  function gameOver(w) {
    w.state = 'over';
    w.newBest = w.score > w.best;
    if (w.newBest) w.best = w.score;
  }

  function step(w, dt) {
    w.tick = false;
    if (w.feedback) {
      w.feedback.t -= dt;
      if (w.feedback.t <= 0) w.feedback = null;
    }
    if (w.solvedFlash > 0) w.solvedFlash -= dt;
    if (w.shakeT > 0) w.shakeT -= dt;
    if (w.state !== 'play') return;
    w.clueElapsed += dt;
    w.timeLeft -= dt;
    var whole = Math.ceil(w.timeLeft);
    if (whole !== w.lastTickSecond) {
      w.lastTickSecond = whole;
      if (whole <= 10 && whole > 0) w.tick = true;
    }
    if (w.weaving) {
      w.weaveT -= dt;
      if (w.weaveT <= 0) dealClue(w);
    }
    if (w.timeLeft <= 0) {
      w.timeLeft = 0;
      gameOver(w);
    }
  }

  var api = {
    create: create,
    dealClue: dealClue,
    startGame: startGame,
    traceCell: traceCell,
    typeLetter: typeLetter,
    undoTrace: undoTrace,
    clearTrace: clearTrace,
    submit: submit,
    hint: hint,
    shuffle: shuffle,
    pause: pause,
    gameOver: gameOver,
    step: step,
    tracedWord: tracedWord,
    scoreFor: scoreFor,
    multiplier: multiplier,
    adjacent: adjacent,
    neighbours: neighbours,
    placePath: placePath,
    idx: idx,
    rowOf: rowOf,
    colOf: colOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordloomWorld = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
