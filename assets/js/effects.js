/* ============================================================
   effects.js — tuyết rơi (canvas)
   ============================================================ */
window.WL = window.WL || {};

window.WL.effects = (function () {
  'use strict';

  var calm = false, speedMul = 1, windBias = 0, windTarget = 0, frozenUntil = 0;
  var snowOn = true, snowAlpha = 1, wake = null;

  /* ---------- tuyết rơi ---------- */
  function buildSnow(canvas) {
    if (!canvas || !canvas.getContext) return;
    var cx = canvas.getContext('2d');
    var W = 0, H = 0, flakes = [], sprites = null;
    var raf = 0, lastTs = 0;

    /* sprite bông tuyết: lõi sáng, mờ dần thành quầng sáng (tô một lần, vẽ lại bằng drawImage) */
    function makeSprite() {
      var s = document.createElement('canvas');
      s.width = s.height = 64;
      var sc = s.getContext('2d');
      var gr = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgb(250,253,255)');
      gr.addColorStop(.22, 'rgba(250,253,255,.9)');
      gr.addColorStop(.42, 'rgba(250,253,255,.32)');
      gr.addColorStop(1, 'rgba(250,253,255,0)');
      sc.fillStyle = gr;
      sc.fillRect(0, 0, 64, 64);
      return s;
    }

    function spawn(anywhere) {
      var d = Math.random();
      var depth = d * d;                              /* dồn bông nhỏ ở xa, ít bông to ở gần */
      var r = .9 + depth * 4.2;
      return {
        x: Math.random() * W,
        y: anywhere ? Math.random() * H : -r * 3,
        r: r,
        v: 16 + depth * 66 + Math.random() * 14,      /* px / giây */
        sw: 5 + depth * 16,                           /* biên độ đưa qua đưa lại */
        ph: Math.random() * Math.PI * 2,
        sp: .5 + Math.random() * .8,
        dr: (Math.random() - .5) * 9,                 /* trôi ngang riêng */
        a: .38 + depth * .58,
        tw: Math.random() < .22 ? Math.random() * Math.PI * 2 : -1
      };
    }

    function draw(ts) {
      if (!lastTs) { lastTs = ts; raf = requestAnimationFrame(draw); return; }
      var rawDt = (ts - lastTs) / 1000;
      if (rawDt < .028) { raf = requestAnimationFrame(draw); return; }   /* ~30fps cho nhẹ */
      var dt = Math.min(.05, rawDt);
      lastTs = ts;
      var t = ts / 1000;
      windBias += (windTarget - windBias) * Math.min(1, dt * 3);
      var wind = Math.sin(t * .17) * 13 + Math.sin(t * .07) * 7 + windBias;   /* gió nhẹ đổi chiều */
      var frozen = ts < frozenUntil;

      snowAlpha += ((snowOn ? 1 : 0) - snowAlpha) * Math.min(1, dt * 4);

      cx.clearRect(0, 0, W, H);
      if (snowAlpha > .01) {
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          if (!frozen && snowOn) {
            f.y += f.v * dt * speedMul;
            f.x += (Math.sin(f.ph + t * f.sp) * f.sw + f.dr + wind * (.3 + f.r * .1)) * dt;
            if (f.y - f.r * 3 > H) { f.y = -f.r * 3; f.x = Math.random() * W; }
            if (f.x < -f.r * 4) f.x = W + f.r * 4;
            else if (f.x > W + f.r * 4) f.x = -f.r * 4;
          }
          var a = f.a;
          if (f.tw >= 0) a *= .62 + .38 * Math.sin(f.tw + t * 1.5);   /* lấp lánh */
          /* bông luôn trắng: trên nền tuyết trắng nó gần như hoà vào (giống tuyết thật), tránh bị thành vệt xám bẩn */
          var s = f.r * 4.2;
          cx.globalAlpha = a * snowAlpha;
          cx.drawImage(sprites, f.x - s / 2, f.y - s / 2, s, s);
        }
        cx.globalAlpha = 1;
      } else if (!snowOn) {
        raf = 0;              /* tuyết đã mờ hết và đang tắt → dừng hẳn vòng vẽ */
        return;
      }
      raf = requestAnimationFrame(draw);
    }

    function resize() {
      var dpr = 1; /* shortcut: canvas tuyết 1x (sprite mờ sẵn) cho nhẹ GPU; tăng nếu cần nét hơn */
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!sprites) sprites = makeSprite();

      var n = Math.min(150, Math.max(36, Math.round(W * H / 12000)));
      flakes = [];
      for (var i = 0; i < n; i++) flakes.push(spawn(true));
    }

    function start() { if (!raf) { lastTs = 0; raf = requestAnimationFrame(draw); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    wake = function () { if (snowOn || snowAlpha > .01) start(); };

    var rt = 0;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(resize, 120);
    });
    /* tiết kiệm pin: dừng vẽ khi tab bị ẩn */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else wake();
    });

    resize();
    start();
    window.addEventListener('pointermove', function (e) {
      if (!calm) return;
      var nx = (e.clientX / window.innerWidth) * 2 - 1;   /* -1..1 theo bề ngang màn hình */
      windTarget = nx * 55;
    });
  }

  function setCalm(on) { calm = !!on; speedMul = on ? .6 : 1; if (!on) windTarget = 0; }
  function setSnow(on) { snowOn = !!on; if (snowOn && wake) wake(); }
  function freeze(ms) { frozenUntil = performance.now() + ms; }
  function reset() { calm = false; speedMul = 1; windTarget = 0; windBias = 0; frozenUntil = 0; snowOn = true; snowAlpha = 1; }

  return {
    mount: function (opts) {
      opts = opts || {};
      if (opts.canvas) buildSnow(opts.canvas);
    },
    setCalm: setCalm,
    setSnow: setSnow,
    freeze: freeze,
    reset: reset
  };
})();
