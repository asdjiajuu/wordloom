// shots.js — staged scenes for the 4 screenshots (?shot=start|action|
// solve|finish). Each stages a deterministic world state, renders one
// frame, then sets window.__shotReady so the capture script can shoot it.
(function (root) {
  'use strict';

  function loadDeps() {
    if (typeof module !== 'undefined' && module.exports) {
      return {
        World: require('./world.js'),
        Render: require('./render.js')
      };
    }
    return { World: root.WordloomWorld, Render: root.WordloomRender };
  }
  var deps = loadDeps();
  var World = deps.World;
  var Render = deps.Render;

  // Trace the whole answer path, cell by cell, as a player would.
  function traceAnswer(w) {
    w.path.forEach(function (cell) { World.traceCell(w, cell); });
  }

  function stage(name, w, render) {
    var view = { t: 0.5, muted: false, touch: false };
    if (name === 'start') {
      // Title / how-to screen over the live demo grid.
      render(w, view);
    } else if (name === 'action') {
      // Mid-game: three letters of the answer traced, clue on show.
      World.startGame(w);
      World.step(w, 0.05);
      w.path.slice(0, 3).forEach(function (cell) { World.traceCell(w, cell); });
      render(w, view);
    } else if (name === 'solve') {
      // The moment a word is woven: full path traced and submitted.
      World.startGame(w);
      World.step(w, 2.0); // a couple of seconds in, for a speed bonus
      traceAnswer(w);
      World.submit(w);
      render(w, view);
    } else if (name === 'finish') {
      // Game over: two words woven, then the clock runs out.
      World.startGame(w);
      traceAnswer(w);
      World.submit(w);
      World.step(w, 0.6); // the loom re-weaves
      traceAnswer(w);
      World.submit(w);
      World.step(w, 0.6);
      w.timeLeft = 0.05;
      World.step(w, 0.1); // clock hits zero -> game over
      render(w, view);
    }
    if (typeof window !== 'undefined') window.__shotReady = true;
  }

  var api = { stage: stage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordloomShots = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
