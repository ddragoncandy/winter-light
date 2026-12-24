/* ============================================================
   scene.js — dựng phần tử tương tác trong SVG:
   châu thuỷ tinh, bóng đèn, vòng gợi ý, hộp quà;
   đồng thời tự canh viewBox theo tỉ lệ màn hình.
   ============================================================ */
window.WL = window.WL || {};

window.WL.scene = (function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var BASE_H = 940;      /* chiều cao viewBox mặc định */
  var CONTENT_BOTTOM = 796; /* đáy hộp quà + tuyết (toạ độ thế giới) */
  var CX = 720;

  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
      }
    }
    return e;
  }

  function mount(root, handlers) {
    var cfg = window.WL.config;
    var stage = root.querySelector('#stage');
    var hud = root.querySelector('.hud');
    var svg = root.querySelector('#scene');
    var decoLayer = svg.querySelector('#deco');
    var bulbsLayer = svg.querySelector('#bulbs');
    var hintLayer = svg.querySelector('#hintLayer');
    var giftsLayer = svg.querySelector('#gifts');
    var frontSnow = svg.querySelector('#frontSnow');
    var skyLayer = svg.querySelector('#sky');
    var villageLayer = svg.querySelector('#village');

    var bulbEls = [];
    var giftEls = {};
    var hintWrap = null;
    var star = svg.querySelector('.star');
    if (star) {
      star.setAttribute('role', 'button');
      star.setAttribute('aria-label', 'Bật tắt cực quang');
      star.setAttribute('aria-pressed', 'false');
      star.setAttribute('aria-disabled', 'true');
      star.setAttribute('tabindex', '-1');
      star.addEventListener('click', function () {
        if (typeof handlers.onStar === 'function') handlers.onStar();
      });
      star.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (typeof handlers.onStar === 'function') handlers.onStar();
        }
      });
    }
    var hintIndex = 0;
    var boost = 1;

    /* ---------------- châu thuỷ tinh trang trí ---------------- */
    (cfg.ORNAMENTS || []).forEach(function (o) {
      var r = o.r || 14;
      var fill = o.tone === 'red' ? 'url(#ballRed)' :
                 o.tone === 'teal' ? 'url(#ballTeal)' : 'url(#ballGold)';
      var g = svgEl('g', { 'class': 'ornament', transform: 'translate(' + o.x + ',' + o.y + ')' });
      g.innerHTML =
        '<line class="ornament__cord" x1="0" y1="' + (-r - 13) + '" x2="0" y2="' + (-r - 3) + '"/>' +
        '<rect class="ornament__cap" x="-5" y="' + (-r - 5) + '" width="10" height="6" rx="2.2"/>' +
        '<circle class="ornament__ball" r="' + r + '" fill="' + fill + '"/>' +
        '<ellipse class="ornament__shine" cx="' + (-r * 0.32).toFixed(1) + '" cy="' + (-r * 0.34).toFixed(1) + '" rx="' + (r * 0.27).toFixed(1) + '" ry="' + (r * 0.2).toFixed(1) + '"/>' +
        '<circle cx="' + (r * 0.36).toFixed(1) + '" cy="' + (r * 0.4).toFixed(1) + '" r="' + (r * 0.14).toFixed(1) + '" fill="#ffffff" opacity=".25"/>';
      decoLayer.appendChild(g);
    });

    /* ---------------- vùng sáng cục bộ quanh mỗi bóng đèn ---------------- */
    var poolEls = cfg.BULBS.map(function (b) {
      var c = svgEl('circle', { 'class': 'bulb__pool', cx: b.x, cy: b.y, r: 95, fill: 'url(#poolG)' });
      decoLayer.appendChild(c);
      return c;
    });

    /* ---------------- bóng đèn tương tác ---------------- */
    cfg.BULBS.forEach(function (b, i) {
      var g = svgEl('g', {
        'class': 'bulb',
        transform: 'translate(' + b.x + ',' + b.y + ')',
        tabindex: '0',
        role: 'button',
        'aria-label': 'Thắp sáng đèn ' + (i + 1),
        'aria-pressed': 'false'
      });
      g.innerHTML =
     '<circle class="bulb__hit" r="42"/>' +
     '<circle class="bulb__halo" r="34" fill="url(#haloG)"/>' +
     '<ellipse class="bulb__loop" cx="0" cy="-26" rx="4.5" ry="3.8" fill="none"/>' +
     '<rect class="bulb__cap" x="-6" y="-24" width="12" height="7" rx="2.5"/>' +
     '<circle class="bulb__glass" r="16"/>' +
     '<path class="bulb__shine" d="M-11,-4 A11.5,11.5 0 0 1 0,-11.5" fill="none"/>';
      g.addEventListener('click', function () { handlers.onBulb(i); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handlers.onBulb(i);
        }
      });
      bulbsLayer.appendChild(g);
      bulbEls.push(g);
    });

    /* ---------------- vòng gợi ý ---------------- */
    hintWrap = svgEl('g', { id: 'hintRingWrap' });
    hintWrap.appendChild(svgEl('circle', { 'class': 'hint-ring', r: '30' }));
    hintLayer.appendChild(hintWrap);

    /* ---------------- hộp quà + tuyết nền ---------------- */
    /* chiếc nơ hai vòng + đuôi + nút thắt, tâm tại (kx, ky), s = tỉ lệ */
    function bowSVG(kx, ky, s, c) {
      function P(x, y) { return (kx + x * s).toFixed(1) + ',' + (ky + y * s).toFixed(1); }
      function loop(sx) {
        return 'M ' + kx.toFixed(1) + ',' + ky.toFixed(1) +
          ' C ' + P(sx * 4, -11) + ' ' + P(sx * 20, -13) + ' ' + P(sx * 24, -5) +
          ' C ' + P(sx * 26, 1) + ' ' + P(sx * 12, 2) + ' ' + kx.toFixed(1) + ',' + ky.toFixed(1) + ' Z';
      }
      var sw = (0.7 * s).toFixed(2) + '" stroke="' + c.shade + '" stroke-linejoin="round"';
      return '<path d="' + loop(-1) + '" fill="' + c.bow + '" stroke-width="' + sw + '/>' +
        '<path d="' + loop(1) + '" fill="' + c.bow + '" stroke-width="' + sw + '/>' +
        '<ellipse cx="' + (kx - 11 * s).toFixed(1) + '" cy="' + (ky - 4 * s).toFixed(1) + '" rx="' + (5 * s).toFixed(1) +
          '" ry="' + (2.6 * s).toFixed(1) + '" fill="' + c.shade + '" opacity=".35" transform="rotate(-18 ' +
          (kx - 11 * s).toFixed(1) + ' ' + (ky - 4 * s).toFixed(1) + ')"/>' +
        '<ellipse cx="' + (kx + 11 * s).toFixed(1) + '" cy="' + (ky - 4 * s).toFixed(1) + '" rx="' + (5 * s).toFixed(1) +
          '" ry="' + (2.6 * s).toFixed(1) + '" fill="' + c.shade + '" opacity=".35" transform="rotate(18 ' +
          (kx + 11 * s).toFixed(1) + ' ' + (ky - 4 * s).toFixed(1) + ')"/>' +
        '<path d="M ' + P(-2, 2) + ' L ' + P(-13, 11) + ' L ' + P(-6, 12) + ' Z" fill="' + c.bow + '" stroke-width="' +
          (0.6 * s).toFixed(2) + '" stroke="' + c.shade + '" stroke-linejoin="round"/>' +
        '<path d="M ' + P(2, 2) + ' L ' + P(13, 11) + ' L ' + P(6, 12) + ' Z" fill="' + c.bow + '" stroke-width="' +
          (0.6 * s).toFixed(2) + '" stroke="' + c.shade + '" stroke-linejoin="round"/>' +
        '<circle cx="' + kx.toFixed(1) + '" cy="' + ky.toFixed(1) + '" r="' + (4.4 * s).toFixed(1) + '" fill="' + c.bow +
          '" stroke="' + c.shade + '" stroke-width="' + (0.8 * s).toFixed(2) + '"/>';
    }

    cfg.GIFTS.forEach(function (cg) {
      var n = cg.n, cx = cg.cx, base = cg.base, w = cg.w, h = cg.h, c = cg.colors;
      var lidH = 17;
      var topY = base - h;
      var bodyY = topY + lidH - 1;
      var bodyH = base - bodyY;
      var bx = cx - w / 2;
      var lw = w + 16;
      var lx = cx - lw / 2;
      var rw = 15;
      var clipId = 'giftClip' + n;
      var ribY = (bodyY + bodyH * 0.52 - rw / 2).toFixed(1);

      var g = svgEl('g', {
        'class': 'gift',
        'data-gift': n,
        role: 'button',
        tabindex: '-1',
        'aria-label': 'Mở quà ' + n,
        'aria-disabled': 'true'
      });

      g.innerHTML =
        '<clipPath id="' + clipId + '"><rect x="' + bx + '" y="' + bodyY + '" width="' + w + '" height="' + bodyH + '" rx="8"/></clipPath>' +
        '<ellipse class="gift__shadow" cx="' + cx + '" cy="' + (base + 2) + '" rx="' + (w * 0.62).toFixed(1) + '" ry="9" fill="rgba(64,102,104,.38)"/>' +
        '<rect class="gift__hit" x="' + (bx - 4) + '" y="' + (topY - 24) + '" width="' + (w + 8) + '" height="' + (h + 34) + '"/>' +
        '<g clip-path="url(#' + clipId + ')">' +
          '<rect x="' + bx + '" y="' + bodyY + '" width="' + w + '" height="' + bodyH + '" fill="' + c.body + '"/>' +
          '<rect x="' + (bx + w * 0.66).toFixed(1) + '" y="' + bodyY + '" width="' + (w * 0.34 + 2).toFixed(1) + '" height="' + bodyH + '" fill="' + c.shade + '" opacity=".4"/>' +
          '<rect x="' + (cx - rw / 2) + '" y="' + bodyY + '" width="' + rw + '" height="' + bodyH + '" fill="' + c.ribbon + '" opacity=".96"/>' +
          '<rect x="' + bx + '" y="' + (bodyY + bodyH * 0.42).toFixed(1) + '" width="' + w + '" height="' + rw + '" fill="' + c.ribbon + '" opacity=".96"/>' +
        '</g>' +
        '<ellipse class="gift__glow" cx="' + cx + '" cy="' + (bodyY + 2) + '" rx="' + (w * 0.44).toFixed(1) + '" ry="28" fill="url(#giftGlowG)"/>' +
        '<rect class="gift__inner" x="' + (bx + 3) + '" y="' + bodyY + '" width="' + (w - 6) + '" height="18" rx="4" fill="rgba(14,8,10,.5)"/>' +
        '<g class="gift__lid">' +
          '<ellipse cx="' + (cx - 9) + '" cy="' + (topY - 5) + '" rx="10" ry="7" fill="' + c.bow + '" transform="rotate(-22 ' + (cx - 9) + ' ' + (topY - 5) + ')"/>' +
          '<ellipse cx="' + (cx + 9) + '" cy="' + (topY - 5) + '" rx="10" ry="7" fill="' + c.bow + '" transform="rotate(22 ' + (cx + 9) + ' ' + (topY - 5) + ')"/>' +
          '<rect x="' + lx + '" y="' + topY + '" width="' + lw + '" height="' + lidH + '" rx="6" fill="' + c.lid + '"/>' +
          '<rect x="' + (bx + w * 0.68).toFixed(1) + '" y="' + topY + '" width="' + (w * 0.3).toFixed(1) + '" height="' + lidH + '" fill="' + c.shade + '" opacity=".35"/>' +
          '<rect x="' + (cx - rw / 2) + '" y="' + topY + '" width="' + rw + '" height="' + lidH + '" fill="' + c.ribbon + '"/>' +
          '<circle cx="' + cx + '" cy="' + (topY - 5) + '" r="5" fill="' + c.bow + '" stroke="' + c.shade + '" stroke-width=".9"/>' +
        '</g>' +
        '<g class="gift__lidOpen" transform="translate(' + (bx - 6) + ',' + (base + 3) + ') rotate(-52)">' +
          '<rect x="0" y="-36" width="' + lw + '" height="36" rx="8" fill="' + c.lid + '"/>' +
          '<rect x="' + (lw / 2 - 7) + '" y="-36" width="14" height="36" fill="' + c.ribbon + '"/>' +
          '<rect x="0" y="-25" width="' + lw + '" height="13" fill="' + c.ribbon + '" opacity=".96"/>' +
          '<ellipse cx="' + (lw / 2 - 11) + '" cy="-40" rx="11" ry="8" fill="' + c.bow + '" transform="rotate(-22 ' + (lw / 2 - 11) + ' -40)"/>' +
          '<ellipse cx="' + (lw / 2 + 11) + '" cy="-40" rx="11" ry="8" fill="' + c.bow + '" transform="rotate(22 ' + (lw / 2 + 11) + ' -40)"/>' +
          '<circle cx="' + (lw / 2) + '" cy="-39" r="5.5" fill="' + c.bow + '" stroke="' + c.shade + '" stroke-width=".9"/>' +
        '</g>' +
        '<g class="gift__sparks">' +
          '<circle class="gift__spark" cx="' + (cx - 36) + '" cy="' + (topY - 4) + '" r="2.8" fill="#ffe9a8"/>' +
          '<circle class="gift__spark" cx="' + (cx + 32) + '" cy="' + (topY - 12) + '" r="2.4" fill="#fff3c9"/>' +
          '<circle class="gift__spark" cx="' + (cx - 6) + '" cy="' + (topY - 26) + '" r="3.1" fill="#ffd873"/>' +
          '<circle class="gift__spark" cx="' + (cx + 40) + '" cy="' + (topY + 18) + '" r="2.1" fill="#ffe9a8"/>' +
          '<circle class="gift__spark" cx="' + (cx - 40) + '" cy="' + (topY + 20) + '" r="2.3" fill="#fff3c9"/>' +
        '</g>';

      g.addEventListener('click', function () { handlers.onGift(n); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handlers.onGift(n);
        }
      });
      giftsLayer.appendChild(g);
      giftEls[n] = g;

    });

    /* ---------------- hai ngôi nhà vector nhỏ dưới chân cây ---------------- */
    var HOUSES = [
      { x: 301, base: 764, w: 72, h: 50, roof: 20 },
      { x: 1320, base: 820, w: 80, h: 56, roof: 23 }
    ];
    var houseEls = HOUSES.map(function (o) {
      var w = o.w, h = o.h, roof = o.roof;
      var g = svgEl('g', { 'class': 'house', transform: 'translate(' + o.x + ',' + o.base + ')' });
      var cxCh = (w * .14 + 5.5).toFixed(1);
      var cyCh = (-h - roof - 8);
      g.innerHTML =
        '<ellipse class="house__shadow" cx="0" cy="2" rx="' + Math.round(w * .62) + '" ry="6"/>' +
        '<circle class="house__glow" cx="0" cy="' + (-h * .55).toFixed(0) + '" r="' + Math.round(w * .95) + '" fill="url(#haloG)"/>' +
        '<rect class="house__wall" x="' + (-w / 2) + '" y="' + (-h) + '" width="' + w + '" height="' + h + '" rx="4"/>' +
        '<ellipse class="house__base-halo" cx="0" cy="-4" rx="36" ry="20" fill="url(#haloG)"/>' +
        '<rect class="house__base" x="' + (-w / 2) + '" y="-8" width="' + w + '" height="8" rx="3"/>' +
        '<rect class="house__chimney" x="' + (w * .14).toFixed(1) + '" y="' + (-h - roof - 6) + '" width="11" height="24" rx="2"/>' +
        '<rect class="house__cap" x="' + (w * .14 - 1.5).toFixed(1) + '" y="' + (-h - roof - 9) + '" width="14" height="5" rx="2.5"/>' +
        '<polygon class="house__roof" points="' + (-w / 2 - 7) + ',' + (-h + 2) + ' 0,' + (-h - roof) + ' ' + (w / 2 + 7) + ',' + (-h + 2) + '"/>' +
        '<rect class="house__eave" x="' + (-w / 2 - 6) + '" y="' + (-h + 1) + '" width="' + (w + 12) + '" height="5" rx="2.5"/>' +
        '<rect class="house__door" x="-8" y="-22" width="16" height="22" rx="3"/>' +
        '<circle class="house__knob" cx="4" cy="-11" r="1.4"/>' +
        '<g class="house__win" transform="translate(' + (-w * .27).toFixed(1) + ',' + (-h * .60).toFixed(1) + ')">' +
          '<circle class="house__win-halo" r="18" fill="url(#haloG)"/>' +
          '<rect class="house__win-glass" x="-6.5" y="-6.5" width="13" height="13" rx="2"/>' +
          '<path class="house__win-bar" d="M0,-6.5V6.5 M-6.5,0H6.5"/>' +
        '</g>' +
        '<g class="house__win" transform="translate(' + (w * .27).toFixed(1) + ',' + (-h * .60).toFixed(1) + ')">' +
          '<circle class="house__win-halo" r="18" fill="url(#haloG)"/>' +
          '<rect class="house__win-glass" x="-6.5" y="-6.5" width="13" height="13" rx="2"/>' +
          '<path class="house__win-bar" d="M0,-6.5V6.5 M-6.5,0H6.5"/>' +
        '</g>' +
        '<g class="house__smoke">' +
          '<circle class="house__puff" cx="' + cxCh + '" cy="' + cyCh + '" r="9"/>' +
          '<circle class="house__puff" cx="' + cxCh + '" cy="' + cyCh + '" r="11"/>' +
          '<circle class="house__puff" cx="' + cxCh + '" cy="' + cyCh + '" r="12"/>' +
          '<circle class="house__puff" cx="' + cxCh + '" cy="' + cyCh + '" r="10"/>' +
        '</g>';
      villageLayer.appendChild(g);
      return g;
    });

    /* ---------------- chòm sao "20 ★ 26" trên bầu trời ---------------- */
    var SKY_K = 1.3; // phóng to & tách các ngôi sao ra cho số "20 ★ 26" rõ hơn
    var SKY = [
      { cls: '20', cx: 501, cy: 82, lines: [
        [[463, 70], [470, 64], [484, 64], [491, 75], [466, 101], [492, 101]],
        [[524, 62], [536, 69], [540, 85], [532, 100.5], [516, 100], [508, 85], [511, 69], [524, 62]]
      ]},
      { cls: '26', cx: 941, cy: 82, lines: [
        [[900, 70], [907, 64], [921, 64], [928, 75], [903, 101], [929, 101]],
        [[981, 64], [968, 62], [957, 67], [951, 80], [952, 93], [960, 101], [972, 102], [981, 94], [980, 82], [970, 76], [958, 79]]
      ]}
    ];
    SKY.forEach(function (dig) {
      dig.lines = dig.lines.map(function (pts) {
        return pts.map(function (p) {
          return [Math.round(dig.cx + (p[0] - dig.cx) * SKY_K), Math.round(dig.cy + (p[1] - dig.cy) * SKY_K)];
        });
      });
    });
    var seenStars = {};
    var starSeq = 0;
    SKY.forEach(function (dig) {
      dig.lines.forEach(function (pts) {
        skyLayer.appendChild(svgEl('polyline', {
          'class': 'c-line c-line--' + dig.cls,
          'pathLength': '1',
          points: pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ')
        }));
        pts.forEach(function (p) {
          var key = p[0] + ':' + p[1];
          if (seenStars[key]) return;
          seenStars[key] = 1;
          var st = svgEl('circle', { 'class': 'c-star c-star--' + dig.cls, cx: p[0], cy: p[1], r: 3.4 });
          st.style.transitionDelay = (starSeq++ * .05).toFixed(2) + 's';
          skyLayer.appendChild(st);
        });
      });
    });
    skyLayer.insertAdjacentHTML('beforeend',
      '<line class="c-link" x1="557" y1="84" x2="600" y2="100"/>' +
      '<line class="c-link" x1="882" y1="84" x2="840" y2="100"/>');

    /* ---------------- API mới: nhà + chòm sao ---------------- */
    function setHouse(i, on) {
      if (houseEls[i]) houseEls[i].classList.toggle('is-lit', !!on);
    }
    function setSmoke(on) {
      houseEls.forEach(function (g) { g.classList.toggle('is-smoking', !!on); });
    }
    function setSky(step) {
      skyLayer.classList.remove('is-stars', 'is-20', 'is-26', 'is-full');
      if (step >= 1) skyLayer.classList.add('is-stars');
      if (step >= 2) skyLayer.classList.add('is-20');
      if (step >= 3) skyLayer.classList.add('is-26', 'is-full');
    }

    /* ---------------- API thao tác cảnh ---------------- */
    function setLit(i, on) {
      var g = bulbEls[i];
      if (!g) return;
      g.classList.toggle('is-lit', !!on);
      if (poolEls[i]) poolEls[i].classList.toggle('is-lit', !!on);
      g.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    function setGiftState(n, stateName) {
      var g = giftEls[n];
      if (!g) return;
      var ready = stateName === 'ready';
      var open = stateName === 'open';
      var locked = stateName === 'locked';

      g.classList.toggle('is-ready', ready);
      g.classList.toggle('is-open', open);
      g.setAttribute('tabindex', locked ? '-1' : '0');
      g.setAttribute('aria-disabled', locked ? 'true' : 'false');
      g.setAttribute('aria-label',
        open ? 'Xem lại lời chúc trong quà ' + n :
        ready ? 'Mở quà ' + n :
        'Quà ' + n + ' đang khoá');
    }

    function shakeGift(n) {
      var g = giftEls[n];
      if (!g) return;
      g.classList.remove('is-shaking');
      void g.getBoundingClientRect(); /* ép reflow để chạy lại animation */
      g.classList.add('is-shaking');
      setTimeout(function () { g.classList.remove('is-shaking'); }, 500);
    }

    function setStarAwake(on) {
      svg.classList.toggle('complete', !!on);
      stage.classList.toggle('is-awake', !!on);
      if (star) {
        star.setAttribute('tabindex', on ? '0' : '-1');
        star.setAttribute('aria-disabled', on ? 'false' : 'true');
        if (!on) star.setAttribute('aria-pressed', 'false');
      }
    }

    function setAurora(on) {
      svg.classList.toggle('aurora-on', !!on);
      if (star) star.setAttribute('aria-pressed', String(!!on));
    }

    /* ---------------- gợi ý bóng kế tiếp ---------------- */
    function applyBoost() {
      var s = boost.toFixed(3);
      cfg.BULBS.forEach(function (b, i) {
        var g = bulbEls[i];
        if (g) g.setAttribute('transform', 'translate(' + b.x + ',' + b.y + ') scale(' + s + ')');
      });
      if (hintIndex >= 0 && cfg.BULBS[hintIndex]) {
        var b = cfg.BULBS[hintIndex];
        hintWrap.setAttribute('transform', 'translate(' + b.x + ',' + b.y + ') scale(' + s + ')');
      }
    }

    function hintAt(i) {
      if (i === null || i === undefined || i < 0 || !cfg.BULBS[i]) {
        hintIndex = -1;
        hintWrap.style.display = 'none';
        return;
      }
      hintIndex = i;
      hintWrap.style.display = '';
      var b = cfg.BULBS[i];
      hintWrap.setAttribute('transform', 'translate(' + b.x + ',' + b.y + ') scale(' + boost.toFixed(3) + ')');
    }

    /* ---------------- canh viewBox theo tỉ lệ màn hình ---------------- */
    var raf = 0;
    function fit() {
      var r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;

      /* Chiều cao ảo tối thiểu 940; nếu HUD che mất đáy hộp quà (màn hình thấp / điện thoại)
         thì tăng chiều cao ảo để cảnh thu nhỏ và nhích lên, tuyết vẫn phủ kín phía sau HUD. */
      var vbH = BASE_H;
      if (hud) {
        var hr = hud.getBoundingClientRect();
        var avail = hr.top - 10 - r.top;          /* khoảng trống thực từ đỉnh stage tới trên HUD */
        if (avail > 0) {
          var needed = CONTENT_BOTTOM * r.height / avail;
          if (needed > vbH) vbH = Math.min(1100, needed);
        }
      }

      var a = r.width / r.height;
      /* Màn hình rộng mở rộng hai bên, màn hình hẹp thu vào giữa cây */
      var w = Math.min(3200, Math.max(560, vbH * a));
      svg.setAttribute('viewBox', (CX - w / 2).toFixed(2) + ' 0 ' + w.toFixed(2) + ' ' + vbH.toFixed(2));

      boost = Math.min(1.5, Math.max(1, 1040 / w));
      applyBoost();
    }
    function onResize() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.addEventListener('load', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    fit();

    return {
      setLit: setLit,
      setGiftState: setGiftState,
      shakeGift: shakeGift,
      setStarAwake: setStarAwake,
      setAurora: setAurora,
      hintAt: hintAt,
      refit: fit,
      setHouse: setHouse,
      setSmoke: setSmoke,
      setSky: setSky
    };
  }

  return { mount: mount };
})();
