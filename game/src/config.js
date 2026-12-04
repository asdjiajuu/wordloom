// WordloomConfig — WORDLOOM constants. Pure data, no DOM.
(function (root) {
  'use strict';

  var CFG = {
    // Canvas.
    WIDTH: 1280,
    HEIGHT: 760,
    // Loom grid.
    GRID_COLS: 6,
    GRID_ROWS: 6,
    TILE: 84,          // tile side in px
    TILE_GAP: 8,
    GRID_X: 420,       // top-left of the grid on the canvas
    GRID_Y: 150,
    // Timing.
    GAME_SECONDS: 90,  // one game lasts 90 seconds
    WEAVE_MS: 450,     // pause while the loom re-weaves a fresh grid
    // Scoring.
    POINTS_PER_LETTER: 10,
    SPEED_BONUS_SECONDS: 15, // solving within this many seconds earns a bonus
    SPEED_BONUS_PER_SECOND: 5,
    STREAK_STEP: 0.1,  // +10% per streak step
    STREAK_MAX: 2.0,   // multiplier cap
    HINT_COST: 15,
    HINTS_PER_GAME: 3,
    SHUFFLES_PER_GAME: 2,
    // Deck.
    DECK_SIZE: 50,     // clues in the word bank
    BEST_KEY: 'wordloomBestScore'
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CFG;
  else root.WordloomConfig = CFG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
