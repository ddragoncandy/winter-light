/* ============================================================
   audio.js — âm thanh tổng hợp bằng WebAudio (không cần file)
   ============================================================ */
window.WL = window.WL || {};

window.WL.audio = (function () {
  'use strict';

  var ctx = null;
  var muted = false;
  var NOTES = (window.WL.config && window.WL.config.NOTES) || [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51, 1567.98];

  function ensure() {
    if (!ctx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* Một nốt đơn giản có envelope tắt dần */
  function tone(freq, dur, type, vol, when) {
    if (muted) return;
    try {
      var c = ensure();
      if (!c) return;
      var t = c.currentTime + (when || 0);
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.7));
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + (dur || 0.7) + 0.05);
    } catch (e) { /* trình duyệt không hỗ trợ audio */ }
  }

  function arpeggio(freqs, step, dur, vol) {
    freqs.forEach(function (f, i) { tone(f, dur, 'sine', vol, i * step); });
  }

  return {
    /* mở khoá AudioContext ngay trong cử chỉ đầu tiên của người dùng */
    unlock: function () { try { ensure(); } catch (e) {} },
    setMuted: function (v) { muted = !!v; },
    isMuted: function () { return muted; },

    chime: function (i) {
      var f = NOTES[i % NOTES.length];
      tone(f, 0.9, 'sine', 0.12);
      tone(f * 2, 0.5, 'triangle', 0.035);
    },
    nearStar: function () {
      tone(783.99, 0.55, 'sine', 0.08);
      tone(987.77, 0.6, 'sine', 0.06, 0.08);
    },
    starBurst: function () {
      arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98], 0.09, 1.4, 0.09);
    },
    openGift: function () {
      arpeggio([523.25, 659.25, 783.99, 1046.5], 0.08, 1.1, 0.1);
    },
    deny: function () {
      tone(196, 0.22, 'triangle', 0.08);
      tone(164.81, 0.28, 'triangle', 0.07, 0.1);
    },
    reset: function () {
      tone(659.25, 0.5, 'sine', 0.08);
      tone(440, 0.6, 'sine', 0.07, 0.08);
    }
  };
})();
