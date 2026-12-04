// WordloomMain — wires the world, the renderer and the input together:
// keyboard, mouse and touch on one canvas, plus the ?shot= staging hook
// the capture script uses. No network, no assets: everything is local.
(function (root) {
  'use strict';

  var CFG = root.WordloomConfig;
  var World = root.WordloomWorld;
  var Render = root.WordloomRender;
  var Audio = root.WordloomAudio;
  var Shots = root.WordloomShots;

  function params() {
    var out = {};
    var q = (typeof location !== 'undefined') ? location.search.slice(1) : '';
    q.split('&').forEach(function (pair) {
      var kv = pair.split('=');
      if (kv[0]) out[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    });
    return out;
  }

  function loadBest() {
    try {
      return parseInt(localStorage.getItem(CFG.BEST_KEY) || '0', 10) || 0;
    } catch (e) { return 0; }
  }

  function saveBest(score) {
    try { localStorage.setItem(CFG.BEST_KEY, String(score)); } catch (e) { /* private mode */ }
  }

  function init() {
    var p = params();
    var seed = p.seed ? parseInt(p.seed, 10) : (Date.now() % 2147483647);
    var world = World.create(seed);
    world.best = loadBest();
    var audio = Audio.create();
    var canvas = document.getElementById('game');

    function canvasPos(ev) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - rect.left) * (CFG.WIDTH / rect.width),
        y: (ev.clientY - rect.top) * (CFG.HEIGHT / rect.height)
      };
    }

    function playResult(res) {
      if (!res) return;
      if (res.result === 'correct') audio.correct();
      else if (res.result === 'wrong') audio.wrong();
    }

    function buttonAt(pos) {
      var btns = Render.buttons;
      for (var key in btns) {
        var b = btns[key];
        if (pos.x >= b.x && pos.x < b.x + b.w && pos.y >= b.y && pos.y < b.y + b.h) return key;
      }
      return null;
    }

    function startOrRestart() {
      World.startGame(world);
      audio.weave();
    }

    // ---- pointer input: click / drag tiles, tap buttons ----
    var dragging = false;
    var downPos = null;
    var downCell = -1;
    var downState = null;

    canvas.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      var pos = canvasPos(ev);
      downPos = pos;
      downState = world.state;
      var cell = Render.tileAt(pos.x, pos.y);
      downCell = cell;
      if (world.state === 'title') { startOrRestart(); return; }
      if (world.state === 'over') { startOrRestart(); return; }
      if (world.state !== 'play') return;
      if (cell >= 0) {
        dragging = true;
        var res = World.traceCell(world, cell);
        if (res === 'added') audio.pick(world.trace.length);
        else if (res === 'removed') audio.unpick();
      }
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (!dragging || world.state !== 'play') return;
      var pos = canvasPos(ev);
      var cell = Render.tileAt(pos.x, pos.y);
      if (cell >= 0 && cell !== downCell) {
        downCell = cell;
        var res = World.traceCell(world, cell);
        if (res === 'added') audio.pick(world.trace.length);
      }
    });

    canvas.addEventListener('pointerup', function (ev) {
      var wasDragging = dragging;
      dragging = false;
      var pos = canvasPos(ev);
      // The click that started the game must not also fire a button.
      if (downState !== 'play' || world.state !== 'play') return;
      // A tap on a button fires it; a drag that ends on a full-length
      // trace weaves the word at once.
      if (!wasDragging || downCell < 0) {
        var key = buttonAt(pos);
        if (key === 'submit') playResult(World.submit(world));
        else if (key === 'hint') {
          var cell = World.hint(world);
          if (cell !== null) audio.hint();
        } else if (key === 'shuffle') {
          if (World.shuffle(world)) audio.weave();
        }
        return;
      }
      if (world.trace.length === world.clue.answer.length) {
        playResult(World.submit(world));
      }
    });

    canvas.addEventListener('pointercancel', function () { dragging = false; });

    // ---- keyboard input ----
    document.addEventListener('keydown', function (ev) {
      var k = ev.key;
      if (k === ' ' || k === 'Enter') {
        ev.preventDefault();
        if (world.state === 'title' || world.state === 'over') { startOrRestart(); return; }
        if (world.state === 'play' && k === 'Enter') playResult(World.submit(world));
        return;
      }
      if (world.state === 'play') {
        if (k >= 'a' && k <= 'z' || k >= 'A' && k <= 'Z') {
          // Letters always type: they are the game. Single-letter
          // shortcuts (H/S/P/M/R) only fire with an empty trace, so a
          // typed R never restarts the game mid-word.
          if (World.typeLetter(world, k) === 'added') audio.pick(world.trace.length);
          else if (world.trace.length === 0) doShortcut(k);
        } else if (k === 'Backspace') {
          if (World.undoTrace(world)) audio.unpick();
        } else if (k === 'Escape') {
          World.clearTrace(world);
        }
        return;
      }
      doShortcut(k);
    });

    function doShortcut(k) {
      if (k === 'h' || k === 'H') {
        if (World.hint(world) !== null) audio.hint();
      } else if (k === 's' || k === 'S') {
        if (World.shuffle(world)) audio.weave();
      } else if (k === 'p' || k === 'P') {
        World.pause(world);
      } else if (k === 'm' || k === 'M') {
        audio.toggleMute();
      } else if (k === 'r' || k === 'R') {
        if (world.state !== 'title') startOrRestart();
      }
    }

    // ---- staged screenshots (?shot=...) or the live game loop ----
    if (p.shot) {
      Shots.stage(p.shot, world, Render.render);
      return { world: world, audio: audio, staged: true };
    }

    var last = performance.now();
    var t0 = last;
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      var before = world.state;
      World.step(world, dt);
      if (world.tick) audio.tick();
      if (world.state === 'over' && before === 'play') {
        if (world.newBest) { saveBest(world.score); audio.fanfare(); }
        else audio.over();
      }
      Render.render(world, { t: (now - t0) / 1000, muted: audio.muted, touch: false });
      requestAnimationFrame(frame);
    }
    Render.render(world, { t: 0, muted: false, touch: false });
    requestAnimationFrame(frame);
    return { world: world, audio: audio, staged: false };
  }

  var api = null;
  if (typeof document !== 'undefined') {
    api = init();
    root.__wordloom = api;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { init: init };
})(typeof globalThis !== 'undefined' ? globalThis : this);
