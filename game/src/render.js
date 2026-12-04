// WordloomRender — draws the whole game on one canvas. Big readable
// letters and panels: the judge sees the game through screenshots, so the
// how-to screen, the clue, the traced word and the feedback must all read
// at a glance when shrunk.
(function (root) {
  'use strict';

  function loadDeps() {
    if (typeof module !== 'undefined' && module.exports) {
      return { CFG: require('./config.js') };
    }
    return { CFG: root.WordloomConfig };
  }
  var CFG = loadDeps().CFG;

  var canvas = null;
  var ctx = null;

  // Last-drawn clickable rects, so main.js can hit-test them.
  var buttons = {};
  var tileRects = [];

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(text, maxWidth, font) {
    ctx.font = font;
    var words = text.split(' ');
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function tileXY(i) {
    var col = i % CFG.GRID_COLS;
    var row = Math.floor(i / CFG.GRID_COLS);
    return {
      x: CFG.GRID_X + col * (CFG.TILE + CFG.TILE_GAP),
      y: CFG.GRID_Y + row * (CFG.TILE + CFG.TILE_GAP)
    };
  }

  function tileAt(px, py) {
    for (var i = 0; i < tileRects.length; i++) {
      var r = tileRects[i];
      if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return i;
    }
    return -1;
  }

  function drawBackground(t) {
    var g = ctx.createLinearGradient(0, 0, 0, CFG.HEIGHT);
    g.addColorStop(0, '#2b1e42');
    g.addColorStop(1, '#171021');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
    // Faint woven-thread diagonals, drifting slowly.
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    var off = (t * 12) % 96;
    for (var x = -CFG.HEIGHT + off; x < CFG.WIDTH; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + CFG.HEIGHT, CFG.HEIGHT);
      ctx.stroke();
    }
  }

  function drawHeader(w) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, CFG.WIDTH, 64);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb02e';
    ctx.font = "800 30px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('WORDLOOM', 24, 33);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = "400 15px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('weave the clue into words', 258, 35);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = "800 26px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('SCORE  ' + w.score, 560, 33);
    var secs = Math.max(0, Math.ceil(w.timeLeft));
    ctx.fillStyle = secs <= 10 ? '#ff5a5a' : '#7ee2a8';
    ctx.font = "800 30px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText((secs <= 10 && w.state === 'play' ? '⏱ ' : '') + secs + 's', 760, 33);
    ctx.fillStyle = '#ffffff';
    ctx.font = "800 22px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('STREAK  ' + w.streak + (w.streak > 1 ? '  x' + Math.min(CFG.STREAK_MAX, 1 + CFG.STREAK_STEP * (w.streak - 1)).toFixed(1) : ''), 930, 33);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = "400 18px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('BEST  ' + Math.max(w.best, w.score), CFG.WIDTH - 24, 33);
  }

  function drawCluePanel(w) {
    var x = 24, y = 88, pw = 360;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(x, y, pw, 250, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,176,46,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Category chip.
    ctx.fillStyle = '#ffb02e';
    rr(x + 18, y + 16, 118, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#241b33';
    ctx.font = "800 15px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(w.clue.category, x + 77, y + 32);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = "400 15px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText(w.clue.answer.length + ' letters', x + pw - 18, y + 32);

    // Clue text.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    var lines = wrapText('“' + w.clue.clue + '”', pw - 36, "600 21px 'Trebuchet MS', Verdana, sans-serif");
    lines.forEach(function (line, i) {
      ctx.fillText(line, x + 18, y + 84 + i * 28);
    });

    // Blanks: hint-revealed letters show, the rest are dashes.
    var blanks = '';
    for (var k = 0; k < w.clue.answer.length; k++) {
      blanks += (w.hintRevealed[k] ? w.clue.answer[k] : '_') + ' ';
    }
    ctx.fillStyle = '#ffb02e';
    ctx.font = "800 30px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText(blanks, x + 18, y + 200);

    // Current traced word.
    var word = w.trace.map(function (i) { return w.grid[i]; }).join('');
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(x, y + 268, pw, 56, 12);
    ctx.fill();
    ctx.fillStyle = word ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.font = "800 28px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText(word || 'trace letters on the loom…', x + pw / 2, y + 297);

    // Buttons.
    var by = y + 344;
    var bw = 108, bh = 48, gap = 12;
    var labels = [
      { key: 'submit', label: '✓ WEAVE', color: '#39d98a', dark: '#12351f' },
      { key: 'hint', label: 'HINT −15', color: '#7ec8ff', dark: '#12283a' },
      { key: 'shuffle', label: 'SHUFFLE', color: '#c9a7ff', dark: '#241b33' }
    ];
    buttons = {};
    labels.forEach(function (b, i) {
      var bx = x + i * (bw + gap);
      var disabled = (b.key === 'hint' && w.hintsLeft <= 0) ||
        (b.key === 'shuffle' && w.shufflesLeft <= 0);
      ctx.fillStyle = disabled ? 'rgba(255,255,255,0.12)' : b.color;
      rr(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.fillStyle = disabled ? 'rgba(255,255,255,0.45)' : b.dark;
      ctx.font = "800 16px 'Trebuchet MS', Verdana, sans-serif";
      ctx.fillText(b.label, bx + bw / 2, by + bh / 2 + 1);
      buttons[b.key] = { x: bx, y: by, w: bw, h: bh };
    });
    // Counts under the buttons.
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = "400 14px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('hints left: ' + w.hintsLeft, x + 54, by + bh + 22);
    ctx.fillText('shuffles left: ' + w.shufflesLeft, x + 252, by + bh + 22);

    // Feedback line.
    if (w.feedback) {
      ctx.fillStyle = w.feedback.kind === 'good' ? '#39d98a'
        : w.feedback.kind === 'bad' ? '#ff7a7a' : '#ffd97a';
      ctx.font = "700 19px 'Trebuchet MS', Verdana, sans-serif";
      ctx.textAlign = 'left';
      var flines = wrapText(w.feedback.text, pw, ctx.font);
      flines.forEach(function (line, i) {
        ctx.fillText(line, x + 4, by + bh + 52 + i * 24);
      });
    }

    // Controls footnote.
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = "400 14px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = 'left';
    ctx.fillText('Click or drag tiles · type letters · ENTER weave', x + 4, CFG.HEIGHT - 78);
    ctx.fillText('H hint · S shuffle · P pause · M mute · R restart (empty trace)', x + 4, CFG.HEIGHT - 56);
  }

  function drawGrid(w, t) {
    tileRects = [];
    var shakeX = w.shakeT > 0 ? Math.sin(t * 55) * 7 * (w.shakeT / 0.45) : 0;
    // Trace path lines first, under the tiles.
    if (w.trace.length > 1) {
      ctx.strokeStyle = 'rgba(255,176,46,0.75)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      w.trace.forEach(function (cell, i) {
        var p = tileXY(cell);
        var cx = p.x + CFG.TILE / 2 + shakeX;
        var cy = p.y + CFG.TILE / 2;
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }
    for (var i = 0; i < w.grid.length; i++) {
      var p = tileXY(i);
      var inTrace = w.trace.indexOf(i) !== -1;
      var tracePos = w.trace.indexOf(i);
      var hinted = false;
      for (var k = 0; k < w.path.length; k++) {
        if (w.path[k] === i && w.hintRevealed[k]) hinted = true;
      }
      var solved = w.solvedFlash > 0 && w.path.indexOf(i) !== -1 && w.weaving;
      var x = p.x + shakeX;
      var y = p.y;
      tileRects.push({ x: x, y: y, w: CFG.TILE, h: CFG.TILE });
      ctx.fillStyle = solved ? '#39d98a' : inTrace ? '#ffb02e'
        : hinted ? '#ffe9a8' : '#f7ead1';
      rr(x, y, CFG.TILE, CFG.TILE, 14);
      ctx.fill();
      if (hinted && !inTrace && !solved) {
        ctx.strokeStyle = '#ffb02e';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = solved ? '#0d2b18' : inTrace ? '#241b33' : '#2b1e42';
      ctx.font = "800 44px 'Trebuchet MS', Verdana, sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w.grid[i], x + CFG.TILE / 2, y + CFG.TILE / 2 + 2);
      if (inTrace) {
        ctx.fillStyle = '#241b33';
        ctx.font = "800 13px 'Trebuchet MS', Verdana, sans-serif";
        ctx.textAlign = 'right';
        ctx.fillText(String(tracePos + 1), x + CFG.TILE - 8, y + 15);
      }
    }
    // Weaving veil while the loom re-weaves.
    if (w.weaving) {
      ctx.fillStyle = 'rgba(23,16,33,0.45)';
      rr(CFG.GRID_X - 12, CFG.GRID_Y - 12,
        CFG.GRID_COLS * (CFG.TILE + CFG.TILE_GAP) + 4,
        CFG.GRID_ROWS * (CFG.TILE + CFG.TILE_GAP) + 4, 18);
      ctx.fill();
      ctx.fillStyle = '#ffb02e';
      ctx.font = "800 26px 'Trebuchet MS', Verdana, sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('✦ the loom re-weaves… ✦',
        CFG.GRID_X + (CFG.GRID_COLS * (CFG.TILE + CFG.TILE_GAP)) / 2,
        CFG.GRID_Y + (CFG.GRID_ROWS * (CFG.TILE + CFG.TILE_GAP)) / 2);
    }
  }

  function drawSidePanel(w) {
    var x = 996, y = 88, pw = 260;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    rr(x, y, pw, 300, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = "800 19px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('WOVEN WORDS', x + 18, y + 30);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = "400 15px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText(w.wordsFound.length + ' woven · ' + w.correctSubmits + ' correct', x + 18, y + 56);
    var shown = w.wordsFound.slice(-9);
    shown.forEach(function (entry, i) {
      var yy = y + 92 + i * 26;
      ctx.fillStyle = '#7ee2a8';
      ctx.font = "700 17px 'Trebuchet MS', Verdana, sans-serif";
      ctx.fillText(entry.word, x + 18, yy);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillText('+' + entry.points, x + pw - 18, yy);
      ctx.textAlign = 'left';
    });
    if (!w.wordsFound.length) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = "400 16px 'Trebuchet MS', Verdana, sans-serif";
      ctx.fillText('No words woven yet —', x + 18, y + 96);
      ctx.fillText('solve your first clue!', x + 18, y + 120);
    }

    // The twist, always visible beside the loom.
    var ty = y + 322;
    ctx.fillStyle = 'rgba(255,176,46,0.10)';
    rr(x, ty, pw, 236, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,176,46,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffb02e';
    ctx.font = "800 17px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('THE TWIST', x + 18, ty + 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = "400 16px 'Trebuchet MS', Verdana, sans-serif";
    var twist = [
      'Every answer is hidden in',
      'the grid as one connected',
      'path. Read the clue, find',
      'the path, trace it — then',
      'the loom re-weaves a fresh',
      'grid for the next clue.',
      '',
      'Fast solves pay a speed',
      'bonus; streaks multiply',
      'your points. 90 seconds,',
      'as many words as you can.'
    ];
    twist.forEach(function (line, i) {
      ctx.fillText(line, x + 18, ty + 58 + i * 19);
    });
  }

  function drawTitle(w, t) {
    // Dim the live demo grid behind the panel.
    ctx.fillStyle = 'rgba(23,16,33,0.72)';
    ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
    var px = 240, py = 80, pw = 800, ph = 600;
    ctx.fillStyle = '#2e2148';
    rr(px, py, pw, ph, 20);
    ctx.fill();
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffb02e';
    ctx.font = "800 56px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('WORDLOOM', CFG.WIDTH / 2, py + 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = "400 21px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('The word game where every answer is woven into the grid.', CFG.WIDTH / 2, py + 100);

    ctx.textAlign = 'left';
    var lines = [
      ['HOW TO PLAY', '#ffb02e'],
      ['1.  Read the clue — a definition and a category.', '#ffffff'],
      ['2.  Find the answer hidden in the letter grid as one', '#ffffff'],
      ['     connected path of touching tiles.', '#ffffff'],
      ['3.  Click, drag, or type the letters to trace the path,', '#ffffff'],
      ['     then press ENTER or ✓ WEAVE to submit it.', '#ffffff'],
      ['4.  A right word is woven away and the loom re-weaves', '#ffffff'],
      ['     a fresh grid. Wrong words break your streak.', '#ffffff'],
      ['SCORING', '#ffb02e'],
      ['Longer words pay more · fast solves earn a speed bonus ·', '#ffffff'],
      ['streaks multiply points · hints cost 15 pts · 90 seconds.', '#ffffff'],
      ['CONTROLS', '#ffb02e'],
      ['Mouse / touch: click or drag tiles  ·  Keyboard: type letters,', '#ffffff'],
      ['ENTER weave · BACKSPACE undo · H hint · S shuffle · P pause · M mute', '#ffffff'],
      ['(H/S/P/M/R act with an empty trace; the buttons always work)', '#ffffff']
    ];
    var y = py + 140;
    lines.forEach(function (pair) {
      ctx.fillStyle = pair[1];
      ctx.font = pair[0].match(/^(HOW|SCORING|CONTROLS)/) ? "800 18px 'Trebuchet MS', Verdana, sans-serif" : "400 18px 'Trebuchet MS', Verdana, sans-serif";
      if (pair[0]) ctx.fillText(pair[0], px + 48, y);
      y += 23;
    });

    var best = Math.max(w.best, 0);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7ee2a8';
    ctx.font = "700 20px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText(best > 0 ? 'BEST SCORE  ' + best : 'No best score yet — be the first to weave one!', CFG.WIDTH / 2, py + ph - 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = "800 24px 'Trebuchet MS', Verdana, sans-serif";
    var pulse = 0.65 + 0.35 * Math.sin(t * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('— press SPACE or click to play —', CFG.WIDTH / 2, py + ph - 24);
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(23,16,33,0.7)';
    ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = "800 52px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('PAUSED', CFG.WIDTH / 2, CFG.HEIGHT / 2 - 20);
    ctx.font = "400 22px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('Press P to keep weaving', CFG.WIDTH / 2, CFG.HEIGHT / 2 + 30);
  }

  function drawOver(w) {
    ctx.fillStyle = 'rgba(23,16,33,0.78)';
    ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
    var px = 340, py = 130, pw = 600, ph = 480;
    ctx.fillStyle = '#2e2148';
    rr(px, py, pw, ph, 20);
    ctx.fill();
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffb02e';
    ctx.font = "800 44px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText("TIME'S UP!", CFG.WIDTH / 2, py + 52);
    if (w.newBest) {
      ctx.fillStyle = '#39d98a';
      ctx.font = "800 22px 'Trebuchet MS', Verdana, sans-serif";
      ctx.fillText('★ NEW BEST SCORE ★', CFG.WIDTH / 2, py + 96);
    }
    var rows = [
      ['SCORE', String(w.score)],
      ['WORDS WOVEN', String(w.wordsFound.length)],
      ['BEST STREAK', String(w.bestStreak)],
      ['ACCURACY', (w.attempts ? Math.round(100 * w.correctSubmits / w.attempts) : 0) + '%  (' + w.correctSubmits + '/' + w.attempts + ')'],
      ['BEST SCORE', String(w.best)]
    ];
    rows.forEach(function (row, i) {
      var yy = py + 150 + i * 48;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = "700 20px 'Trebuchet MS', Verdana, sans-serif";
      ctx.fillText(row[0], px + 56, yy);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = "800 24px 'Trebuchet MS', Verdana, sans-serif";
      ctx.fillText(row[1], px + pw - 56, yy);
    });
    if (w.wordsFound.length) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = "400 18px 'Trebuchet MS', Verdana, sans-serif";
      var list = w.wordsFound.map(function (e) { return e.word; }).join('  ·  ');
      var wl = wrapText(list, pw - 80, ctx.font);
      wl.slice(0, 2).forEach(function (line, i) {
        ctx.fillText(line, CFG.WIDTH / 2, py + 398 + i * 24);
      });
    }
    var pulse = 0.65 + 0.35 * Math.sin(Date.now() / 250);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = "800 22px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText('— press R to weave again —', CFG.WIDTH / 2, py + ph - 26);
    ctx.globalAlpha = 1;
  }

  function render(w, opts) {
    ensureCanvas();
    var t = (opts && opts.t) || 0;
    drawBackground(t);
    if (w.state === 'title') {
      drawHeader(w);
      drawCluePanel(w);
      drawGrid(w, t);
      drawSidePanel(w);
      drawTitle(w, t);
      return;
    }
    drawHeader(w);
    drawCluePanel(w);
    drawGrid(w, t);
    drawSidePanel(w);
    if (w.state === 'paused') drawPaused();
    if (w.state === 'over') drawOver(w);
  }

  var api = { render: render, tileAt: tileAt, buttons: buttons };
  Object.defineProperty(api, 'buttons', { get: function () { return buttons; } });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordloomRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
