/*!
 * XmasMusicPlayer — "Jingle Bells" (instrumental), one self-contained file.
 * ---------------------------------------------------------------------------
 * Synthesises the whole song live with the Web Audio API (no audio files,
 * no dependencies; melody: public domain, James Lord Pierpont 1857).
 *
 * Just include it — it auto-plays and loops forever:
 *
 *     <script src="XmasMusicPlayer.js"></script>
 *
 * Modern browsers block sound until the first user interaction: the music
 * then starts automatically on the first click / keypress / tap anywhere.
 *
 * Console / API:
 *     xmasPlayer.pause()        xmasPlayer.play()
 *     xmasPlayer.toggle()       xmasPlayer.stop()
 *     xmasPlayer.setVolume(0.6) xmasPlayer.loop = false
 *     xmasPlayer.state          'playing' | 'paused' | 'stopped'
 *     xmasPlayer.analyser       AnalyserNode (for visualisers)
 *
 * Set window.XMAS_NO_AUTOBOOT = true before loading to only get the class:
 *     const p = new XmasMusicPlayer({ bpm: 140, volume: 0.9, loop: true });
 *     await p.play();
 */
(function (global) {
  'use strict';

  var NOTE_OFFSETS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function noteToMidi(name) {
    var m = /^([A-G]#?)(-?\d)$/.exec(name);
    if (!m) throw new Error('XmasMusicPlayer: invalid note ' + name);
    return 12 * (parseInt(m[2], 10) + 1) + NOTE_OFFSETS[m[1]];
  }
  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------------- song data (C major, 4/4) ---------------- */

  var CHORUS_MELODY = [
    [['E4', 1], ['E4', 1], ['E4', 2]],
    [['E4', 1], ['E4', 1], ['E4', 2]],
    [['E4', 1], ['G4', 1], ['C4', 1], ['D4', 1]],
    [['E4', 4]],
    [['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1]],
    [['F4', 1], ['E4', 1], ['E4', 1], ['E4', 1]],
    [['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1]],
    [['D4', 2], ['G4', 2]],
    [['E4', 1], ['E4', 1], ['E4', 2]],
    [['E4', 1], ['E4', 1], ['E4', 2]],
    [['E4', 1], ['G4', 1], ['C4', 1], ['D4', 1]],
    [['E4', 4]],
    [['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1]],
    [['F4', 1], ['E4', 1], ['E4', 1], ['E4', 1]],
    [['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1]],
    [['C4', 4]]
  ];
  var CHORUS_CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'];
  var INTRO_CHORDS = ['C', 'Am', 'F', 'G'];

  var VOICING_NOTES = {
    C:  ['C4', 'E4', 'G4'],
    Am: ['A3', 'C4', 'E4'],
    F:  ['C4', 'F4', 'A4'],
    G:  ['B3', 'D4', 'G4'],
    G7: ['B3', 'D4', 'F4']
  };
  var BASS_ROOTS = { C: 36, Am: 45, F: 41, G: 43, G7: 43 }; // C2 A2 F2 G2

  var VOICINGS = {};
  Object.keys(VOICING_NOTES).forEach(function (k) { VOICINGS[k] = VOICING_NOTES[k].map(noteToMidi); });

  var SONG_BEATS = 152; // 4 intro + 16 chorus + 16 chorus + 2 outro (in bars of 4 beats)

  /* ---------------- class ---------------- */

  class XmasMusicPlayer {
    constructor(options) {
      options = options || {};
      this.bpm = options.bpm || 140;
      this.volume = options.volume == null ? 0.4 : options.volume;
      this.loop = options.loop !== false;       // repeat forever when the song ends
      this.lookahead = options.lookahead || 1.5; // seconds scheduled ahead of the clock
      this.spb = 60 / this.bpm;

      this.state = 'stopped'; // 'stopped' | 'playing' | 'paused'
      this.onstatechange = null;
      this.onend = null;

      this.ctx = null;
      this.analyser = null;
      this.events = [];
      this.duration = 0;

      this._idx = 0;
      this._timer = null;
      this._origin = 0;     // ctx time at which the song (first pass) began
      this._iterStart = 0;  // ctx time at which the current loop pass began
      this._loopLen = 0;    // one pass, in seconds
      this._noise = null;

      this._build();
    }

    /* ---------------- public API ---------------- */

    play() {
      if (this.state === 'playing') return Promise.resolve();

      if (this.state === 'paused' && this.ctx) {
        var self = this;
        return this.ctx.resume().then(function () {
          self._startTimer();
          self._setState('playing');
        });
      }

      this._closeCtx();
      this._initAudio();
      var ctx = this.ctx;

      this._origin = ctx.currentTime + 0.12;
      this._iterStart = this._origin;
      this._idx = 0;

      // Mark as playing straight away; while the context is still suspended
      // (autoplay policy) the currentTime is frozen, so nothing is lost:
      // the timer keeps the first window scheduled and resumes seamlessly
      // the moment the browser lets the context run.
      this._startTimer();
      this._setState('playing');

      var res = ctx.resume();
      if (res && typeof res.catch === 'function') res.catch(function () { /* closed early */ });
      return res || Promise.resolve();
    }

    pause() {
      if (this.state !== 'playing' || !this.ctx) return Promise.resolve();
      this._stopTimer();
      var self = this;
      this._setState('paused');
      return this.ctx.suspend().catch(function () {});
    }

    toggle() {
      if (this.state === 'playing') return this.pause();
      return this.play();
    }

    stop() {
      this._stopTimer();
      this._closeCtx();
      this._setState('stopped');
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, Number(v) || 0));
      if (this.ctx && this.master) {
        this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      }
    }

    get elapsed() {
      if (!this.ctx || this.state === 'stopped') return 0;
      var t = this.ctx.currentTime - this._origin;
      if (t < 0) return 0;
      if (this.loop) t = t % this._loopLen;
      return Math.min(this.duration, t);
    }

    get progress() { return this.duration ? this.elapsed / this.duration : 0; }

    /* ---------------- song builder (pure data) ---------------- */

    _build() {
      var spb = this.spb;
      var ev = [];
      function put(beat, type, data) {
        var o = { beat: beat, type: type };
        if (data) for (var k in data) o[k] = data[k];
        ev.push(o);
      }

      /* intro — 4 bars: ringing arpeggio over C – Am – F – G */
      INTRO_CHORDS.forEach(function (ch, i) {
        var b = i * 4, v = VOICINGS[ch];
        put(b, 'pad', { notes: v, dur: 4.05 });
        put(b, 'bass', { midi: BASS_ROOTS[ch], dur: 1.7, vel: 0.72 });
        put(b + 2, 'bass', { midi: BASS_ROOTS[ch], dur: 1.7, vel: 0.66 });
        var arp = [v[0] + 12, v[1] + 12, v[2] + 12, v[1] + 12];
        arp.forEach(function (m, k) { put(b + k, 'glock', { midi: m, dur: 1, vel: 0.5 }); });
        for (var e = 0; e < 8; e++) {
          var on = e % 2 === 0, acc = on && (e === 0 || e === 4);
          put(b + e * 0.5, 'sleigh', { vel: acc ? 0.72 : (on ? 0.5 : 0.36) });
        }
      });

      var addChorus = function (start, transpose, big) {
        var t = 0;
        for (var bar = 0; bar < 16; bar++) {
          var notes = CHORUS_MELODY[bar];
          for (var n = 0; n < notes.length; n++) {
            var midi = noteToMidi(notes[n][0]) + transpose, len = notes[n][1];
            put(start + t, 'melody', { midi: midi, dur: len, vel: 1 });
            if (big) put(start + t, 'glock', { midi: midi + 12, dur: len, vel: 0.32 });
            t += len;
          }
          var ch = CHORUS_CHORDS[bar], b = start + bar * 4;
          var v = VOICINGS[ch].map(function (m) { return m + transpose; });
          var root = BASS_ROOTS[ch] + transpose;

          put(b, 'pad', { notes: v, dur: 4.05 });
          put(b, 'bass', { midi: root, dur: 1.7, vel: 1 });
          put(b + 2, 'bass', { midi: root, dur: 1.7, vel: 0.86 });
          put(b + 1, 'stab', { notes: v, vel: 0.95 });
          put(b + 3, 'stab', { notes: v, vel: 0.82 });
          put(b, 'kick', { vel: 1 });
          put(b + 2, 'kick', { vel: 0.8 });
          put(b + 1, 'brush', { vel: 0.9 });
          put(b + 3, 'brush', { vel: 0.82 });

          for (var e = 0; e < 8; e++) {
            var on = e % 2 === 0, acc = on && (e === 0 || e === 4);
            put(b + e * 0.5, 'sleigh', { vel: acc ? 1 : (on ? 0.68 : 0.46) });
          }
        }
        /* brush roll leading into the next section */
        var fb = start + 64 - 1;
        for (var k = 0; k < 4; k++) put(fb + k * 0.25, 'brush', { vel: 0.4 + k * 0.16 });
      };

      addChorus(16, 0, false); // chorus 1 — C major
      addChorus(80, 2, true);  // chorus 2 — a tone up (D major), fuller

      /* outro — 2 bars on D, rings out */
      var T = 144, tr = 2;
      var v = VOICINGS.C.map(function (m) { return m + tr; });
      var arp = [v[0] + 12, v[1] + 12, v[2] + 12, v[0] + 24];
      put(T, 'pad', { notes: v, dur: 8.2 });
      put(T, 'bass', { midi: BASS_ROOTS.C + tr, dur: 3.0, vel: 0.9 });
      put(T + 4, 'bass', { midi: BASS_ROOTS.C + tr, dur: 3.0, vel: 0.62 });
      put(T, 'kick', { vel: 0.85 });
      put(T + 1, 'brush', { vel: 0.7 });
      arp.forEach(function (m, k) { put(T + k, 'glock', { midi: m, dur: 1, vel: 0.6 }); });
      put(T + 4, 'glock', { midi: v[0] + 24, dur: 2, vel: 0.62 });
      put(T + 4.5, 'glock', { midi: v[2] + 12, dur: 2, vel: 0.4 });
      put(T + 5, 'glock', { midi: v[1] + 24, dur: 2, vel: 0.5 });
      put(T + 6, 'glock', { midi: v[0] + 24, dur: 3, vel: 0.46 });
      for (var e = 0; e < 16; e++) {
        var on = e % 2 === 0, acc = on && (e === 0 || e === 4);
        var fade = Math.max(0.25, 1 - (e / 16) * 0.75);
        put(T + e * 0.5, 'sleigh', { vel: (acc ? 0.8 : (on ? 0.5 : 0.34)) * fade });
      }

      ev.sort(function (a, b) { return a.beat - b.beat; });
      ev.forEach(function (o) { o.t = o.beat * spb; });

      this.events = ev;
      this._loopLen = SONG_BEATS * spb;
      this._tailEnd = this._loopLen + 3.2;
      this.duration = this.loop ? this._loopLen : this._tailEnd;
    }

    /* ---------------- audio graph ---------------- */

    _initAudio() {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) throw new Error('Web Audio API is not supported in this browser');
      var ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;

      var dry = ctx.createGain();
      var revIn = ctx.createGain();
      var conv = ctx.createConvolver();
      conv.buffer = this._makeImpulse(ctx);
      var revOut = ctx.createGain();
      revOut.gain.value = 0.34;
      revIn.connect(conv); conv.connect(revOut);

      var bus = ctx.createGain();
      dry.connect(bus); revOut.connect(bus);

      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 14; comp.ratio.value = 3;
      comp.attack.value = 0.004; comp.release.value = 0.24;

      var master = ctx.createGain();
      master.gain.value = this.volume;

      var analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.82;

      bus.connect(comp); comp.connect(master); master.connect(analyser); analyser.connect(ctx.destination);

      this.dry = dry; this.revIn = revIn; this.master = master; this.analyser = analyser;
      this._noise = this._makeNoise(ctx);
    }

    _makeNoise(ctx) {
      var len = Math.floor(ctx.sampleRate * 2);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    }

    _makeImpulse(ctx) {
      var rate = ctx.sampleRate, secs = 2.4, len = Math.floor(rate * secs);
      var buf = ctx.createBuffer(2, len, rate);
      for (var ch = 0; ch < 2; ch++) {
        var d = buf.getChannelData(ch), last = 0, fadeIn = Math.floor(rate * 0.015);
        for (var i = 0; i < len; i++) {
          var t = i / len;
          last = last * 0.7 + (Math.random() * 2 - 1) * 0.3;
          d[i] = last * Math.pow(1 - t, 2.6) * (i < fadeIn ? i / fadeIn : 1);
        }
      }
      return buf;
    }

    _closeCtx() {
      if (this.ctx) {
        try { this.ctx.close(); } catch (e) { /* noop */ }
        this.ctx = null;
      }
      this.analyser = null;
      this.dry = this.revIn = this.master = null;
      this._noise = null;
    }

    _setState(s) {
      if (this.state === s) return;
      this.state = s;
      if (typeof this.onstatechange === 'function') this.onstatechange(s);
    }

    _startTimer() {
      var self = this;
      this._stopTimer();
      this._schedule();
      this._timer = setInterval(function () { self._schedule(); }, 60);
    }

    _stopTimer() {
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
    }

    _schedule() {
      if (!this.ctx || this.state !== 'playing') return;
      var ctx = this.ctx;
      var now = ctx.currentTime;
      var horizon = now + this.lookahead;

      for (var pass = 0; pass < 8; pass++) {
        while (this._idx < this.events.length && this._iterStart + this.events[this._idx].t <= horizon) {
          var ev = this.events[this._idx++];
          this._trigger(ev, this._iterStart + ev.t);
        }
        if (this._idx < this.events.length) return; // more events later in this pass

        if (this.loop) {
          var nextStart = this._iterStart + this._loopLen;
          if (nextStart <= horizon) { // time to start scheduling the next pass
            this._iterStart = nextStart;
            this._idx = 0;
            continue;
          }
          return;
        }

        // non-looping: finish once the tail has played out
        if (now >= this._origin + this.duration) {
          this._stopTimer();
          this._closeCtx();
          this._setState('stopped');
          if (typeof this.onend === 'function') this.onend();
        }
        return;
      }
    }

    _trigger(ev, when) {
      switch (ev.type) {
        case 'melody':
          this._glock(when, ev.midi, ev.dur, ev.vel);
          this._lead(when, ev.midi, ev.dur, ev.vel);
          break;
        case 'glock': this._glock(when, ev.midi, ev.dur, ev.vel); break;
        case 'pad': for (var i = 0; i < ev.notes.length; i++) this._pad(when, ev.notes[i], ev.dur); break;
        case 'bass': this._bass(when, ev.midi, ev.dur, ev.vel); break;
        case 'stab': for (var j = 0; j < ev.notes.length; j++) this._stab(when, ev.notes[j], ev.vel); break;
        case 'sleigh': this._sleigh(when, ev.vel); break;
        case 'kick': this._kick(when, ev.vel); break;
        case 'brush': this._brush(when, ev.vel); break;
      }
    }

    /* ---------------- instruments ---------------- */

    /* glockenspiel / celesta bell: stacked sine partials with fast decay */
    _glock(when, midi, durBeats, vel) {
      var ctx = this.ctx, f = midiToFreq(midi);
      var dur = durBeats * this.spb;
      var decay = Math.min(1.6, Math.max(0.35, dur * 1.15));
      var parts = [[1, 1, 1], [2, 0.3, 0.55], [3, 0.11, 0.35], [4.2, 0.05, 0.22]];
      var peak = 0.19 * (vel == null ? 1 : vel);
      for (var i = 0; i < parts.length; i++) {
        var r = parts[i][0];
        if (f * r > ctx.sampleRate * 0.45) continue;
        var osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * r, when);
        var g = ctx.createGain();
        var d = Math.max(0.05, decay * parts[i][2]);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(peak * parts[i][1], when + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, when + d);
        osc.connect(g); g.connect(this.dry); g.connect(this.revIn);
        osc.start(when); osc.stop(when + d + 0.05);
      }
    }

    /* warm flute-like lead under the bells */
    _lead(when, midi, durBeats, vel) {
      var ctx = this.ctx, f = midiToFreq(midi);
      var dur = Math.max(0.1, durBeats * this.spb * 0.93);
      var peak = 0.08 * (vel == null ? 1 : vel);

      var osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.setValueAtTime(f, when);
      var osc2 = ctx.createOscillator(); osc2.type = 'sine'; osc2.frequency.setValueAtTime(f * 2, when);
      var g2 = ctx.createGain(); g2.gain.value = 0.15;
      var lfo = ctx.createOscillator(); lfo.frequency.value = 5.3;
      var lg = ctx.createGain(); lg.gain.value = 7; // cents
      lfo.connect(lg); lg.connect(osc.detune);

      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.setValueAtTime(Math.min(3200, f * 6), when); filt.Q.value = 0.4;

      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.04);
      g.gain.setTargetAtTime(peak * 0.72, when + 0.06, 0.3);
      var off = when + Math.max(0.07, dur - 0.05);
      g.gain.setValueAtTime(peak * 0.72, off);
      g.gain.setTargetAtTime(0.0001, off, 0.06);

      osc.connect(filt); osc2.connect(g2); g2.connect(filt); filt.connect(g);
      g.connect(this.dry); g.connect(this.revIn);

      var end = when + dur + 0.4;
      osc.start(when); osc.stop(end); osc2.start(when); osc2.stop(end); lfo.start(when); lfo.stop(end);
    }

    /* warm pad: two detuned saws through a low-pass, soft attack */
    _pad(when, midi, durBeats) {
      var ctx = this.ctx, f = midiToFreq(midi);
      var dur = durBeats * this.spb;
      var attack = 0.32, release = 0.45;

      var g = ctx.createGain();
      var peak = 0.032;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + attack);
      g.gain.setValueAtTime(peak, when + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur + release);

      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.setValueAtTime(700 + f * 2.2, when); filt.Q.value = 0.5;

      var dets = [-7, 7];
      for (var i = 0; i < dets.length; i++) {
        var o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, when);
        o.detune.setValueAtTime(dets[i], when);
        o.connect(filt);
        o.start(when); o.stop(when + dur + release + 0.05);
      }
      filt.connect(g); g.connect(this.dry); g.connect(this.revIn);
    }

    /* bass: triangle + filtered saw + octave sine */
    _bass(when, midi, durBeats, vel) {
      var ctx = this.ctx, f = midiToFreq(midi);
      var dur = durBeats * this.spb;
      var peak = 0.25 * (vel == null ? 1 : vel);

      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.012);
      g.gain.exponentialRampToValueAtTime(peak * 0.55, when + 0.12);
      g.gain.setValueAtTime(peak * 0.55, when + Math.max(0.13, dur - 0.04));
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.15, dur) + 0.1);

      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 380; filt.Q.value = 0.6;

      var o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
      var o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f;
      var o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = f * 2;
      var g3 = ctx.createGain(); g3.gain.value = 0.35;

      o1.connect(filt); o2.connect(filt); o3.connect(g3); g3.connect(filt);
      filt.connect(g); g.connect(this.dry); g.connect(this.revIn);

      var end = when + Math.max(0.15, dur) + 0.15;
      o1.start(when); o1.stop(end); o2.start(when); o2.stop(end); o3.start(when); o3.stop(end);
    }

    /* soft electric-piano-ish chord stab on the off-beats */
    _stab(when, midi, vel) {
      var ctx = this.ctx, f = midiToFreq(midi);
      var peak = 0.045 * (vel == null ? 1 : vel);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.34);

      var o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
      var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2;
      var g2 = ctx.createGain(); g2.gain.value = 0.25;
      o1.connect(g); o2.connect(g2); g2.connect(g);
      g.connect(this.dry); g.connect(this.revIn);
      o1.start(when); o1.stop(when + 0.4); o2.start(when); o2.stop(when + 0.4);
    }

    /* sleigh bells: two layers of band-passed noise, high and glassy */
    _sleigh(when, vel) {
      var ctx = this.ctx;
      var peak = 0.125 * (vel == null ? 1 : vel);
      var layers = [
        { f: 5200 + Math.random() * 700, q: 2.2, dur: 0.085, amp: 1, delay: 0 },
        { f: 8200 + Math.random() * 1200, q: 3.0, dur: 0.06, amp: 0.6, delay: 0.012 }
      ];
      for (var i = 0; i < layers.length; i++) {
        var L = layers[i], t = when + L.delay;
        var src = ctx.createBufferSource(); src.buffer = this._noise; src.loop = true;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = L.f; bp.Q.value = L.q;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak * L.amp, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + L.dur);
        src.connect(bp); bp.connect(g); g.connect(this.dry); g.connect(this.revIn);
        src.start(t, Math.random() * 1.5); src.stop(t + L.dur + 0.02);
      }
    }

    _kick(when, vel) {
      var ctx = this.ctx, peak = 0.2 * (vel == null ? 1 : vel);
      var o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(120, when);
      o.frequency.exponentialRampToValueAtTime(45, when + 0.11);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
      o.connect(g); g.connect(this.dry);
      o.start(when); o.stop(when + 0.25);
    }

    _brush(when, vel) {
      var ctx = this.ctx, peak = 0.06 * (vel == null ? 1 : vel);
      var src = ctx.createBufferSource(); src.buffer = this._noise; src.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700 + Math.random() * 500; bp.Q.value = 0.8;
      var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 600;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(peak, when + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(this.dry); g.connect(this.revIn);
      src.start(when, Math.random() * 1.5); src.stop(when + 0.15);
    }
  }

  global.XmasMusicPlayer = XmasMusicPlayer;
  if (typeof module !== 'undefined' && module.exports) module.exports = XmasMusicPlayer;

  /* ---------------- standalone auto-boot ---------------- */
  /* Load this file in a page and the song starts by itself (or on the first
     click / key / tap if the browser blocks autoplay) and loops forever.   */

  if (typeof document !== 'undefined' && !global.XMAS_NO_AUTOBOOT && !global.xmasPlayer) {
    var boot = function () {
      if (global.xmasPlayer) return;
      var player = new XmasMusicPlayer({ bpm: 140, volume: 0.4, loop: true });
      global.xmasPlayer = player;

      try { player.play(); } catch (e) { /* AudioContext missing */ }

      // Browsers keep the context suspended until a user gesture: resume it then.
      var events = ['pointerdown', 'keydown', 'touchstart', 'click'];
      var unlock = function () {
        var p = global.xmasPlayer;
        if (!p || !p.ctx) return;
        if (p.state === 'playing' && p.ctx.state === 'suspended') {
          try { p.ctx.resume(); } catch (e) { /* noop */ }
        }
        if (p.ctx && p.ctx.state === 'running') {
          events.forEach(function (ev) { global.removeEventListener(ev, unlock, true); });
        }
      };
      events.forEach(function (ev) { global.addEventListener(ev, unlock, true); });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
