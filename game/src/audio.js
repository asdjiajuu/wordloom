// WordloomAudio — synthesized WebAudio sound effects. No audio files:
// every sound is an oscillator envelope built at call time.
(function (root) {
  'use strict';

  function create() {
    var ctx = null;
    var muted = false;

    function ac() {
      if (!ctx) {
        var AC = (typeof window !== 'undefined') &&
          (window.AudioContext || window.webkitAudioContext);
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }

    function tone(freq, dur, type, vol, when, slideTo) {
      if (muted) return;
      var c = ac();
      if (!c) return;
      var t0 = c.currentTime + (when || 0);
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }

    return {
      get muted() { return muted; },
      toggleMute: function () { muted = !muted; return muted; },
      // A tile is picked: short soft blip, pitch climbs with the trace.
      pick: function (step) { tone(420 + step * 45, 0.09, 'triangle', 0.12); },
      // A tile is un-picked.
      unpick: function () { tone(300, 0.07, 'triangle', 0.08, 0, 220); },
      // The woven word is right: a rising chime.
      correct: function () {
        tone(523.25, 0.14, 'sine', 0.16);
        tone(659.25, 0.14, 'sine', 0.16, 0.09);
        tone(783.99, 0.22, 'sine', 0.18, 0.18);
      },
      // The woven word is wrong: a low dull buzz.
      wrong: function () { tone(160, 0.22, 'sawtooth', 0.10, 0, 110); },
      // The loom re-weaves a fresh grid: a soft shimmer.
      weave: function () {
        tone(880, 0.12, 'sine', 0.07);
        tone(1174.66, 0.12, 'sine', 0.07, 0.07);
        tone(1567.98, 0.16, 'sine', 0.07, 0.14);
      },
      // A hint is spent: a single warm note.
      hint: function () { tone(698.46, 0.18, 'sine', 0.12); },
      // The last seconds tick.
      tick: function () { tone(980, 0.05, 'square', 0.05); },
      // Game over: a small fanfare when the score is a new best.
      fanfare: function () {
        tone(523.25, 0.16, 'triangle', 0.16);
        tone(659.25, 0.16, 'triangle', 0.16, 0.14);
        tone(783.99, 0.16, 'triangle', 0.16, 0.28);
        tone(1046.5, 0.34, 'triangle', 0.18, 0.42);
      },
      // Plain game over.
      over: function () {
        tone(392, 0.2, 'triangle', 0.12);
        tone(329.63, 0.3, 'triangle', 0.12, 0.18);
      }
    };
  }

  var api = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordloomAudio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
