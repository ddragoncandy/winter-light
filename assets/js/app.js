/* ============================================================
   app.js — luồng hoạt động: thắp đèn → đánh thức sao → mở quà
   ============================================================ */
(function () {
  'use strict';

  var WL = window.WL;
  var cfg = WL.config;
  var audio = WL.audio;
  var effects = WL.effects;
  var TOTAL = cfg.BULBS.length;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };

  /* ---------------- state ---------------- */
  var state = {
    lit: new Set(),
    opened: new Set(),
    muted: false,
    modalGift: null,
    finalShown: false,
    aurora: false
  };

  /* ---------------- khởi tạo ---------------- */
  var scene = WL.scene.mount(document, { onBulb: lightBulb, onGift: tryOpenGift, onStar: toggleAurora });
  WL.effects.mount({ canvas: $('#snow') });

  var els = {
    count: $('#count'),
    fill: $('#fill'),
    track: $('#track'),
    hint: $('#hint'),
    toast: $('#toast'),
    soundBtn: $('#soundBtn'),
    replayBtn: $('#replayBtn'),
    modal: $('#wishModal'),
    wishIcon: $('#wishIcon'),
    wishEyebrow: $('#wishEyebrow'),
    wishTitle: $('#wishTitle'),
    wishText: $('#wishText'),
    wishClose: $('#wishClose')
  };

  /* ============================================================
     Toast
     ============================================================ */
  var toastTimer = 0;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 3000);
  }

  /* ============================================================
     Mốc kể chuyện theo số đèn đã thắp
     ============================================================ */
  function milestone(count) {
    switch (count) {
      case 1:
        effects.setCalm(true);
        toast('Tuyết lắng lại — đưa tay ngang để dẫn gió theo ý bạn');
        break;
      case 4:
        scene.setHouse(0, true);
        toast('Cửa sổ ngôi nhà bên trái đã sáng');
        break;
      case 5:
        scene.setHouse(1, true);
        toast('Ngôi nhà bên phải cũng thức giấc rồi');
        break;
      case 6:
        scene.setSmoke(true);
        toast('Khói bếp bắt đầu bay lên trong đêm');
        break;
      case 7:
        scene.setSky(1);
        toast('Những vì sao mới hiện ra trên bầu trời');
        break;
      case 8:
        scene.setSky(2);
        toast('Chòm sao bắt đầu thành hình…');
        break;
      case 9:
        scene.setSky(3);
        toast('20 ★ 26 — bầu trời đã viết xong');
        break;
    }
  }

  /* ============================================================
     Cập nhật giao diện theo state
     ============================================================ */
  function update() {
    var c = state.lit.size;
    var total = cfg.GIFTS.length;
    var awake = c >= cfg.GOAL;
    document.documentElement.style.setProperty('--lit', (Math.min(c, cfg.GOAL) / cfg.GOAL).toFixed(3));

    /* HUD */
    els.count.textContent = c;
    els.fill.style.width = Math.round((c / cfg.GOAL) * 100) + '%';
    els.fill.classList.toggle('is-on', c > 0);
    els.track.setAttribute('aria-valuemax', String(cfg.GOAL));
    els.track.setAttribute('aria-valuenow', String(c));
    els.track.setAttribute('aria-valuetext', c + ' trên ' + cfg.GOAL + ' đèn đã thắp sáng');

    var hint;
    if (!awake) {
      hint = c === cfg.GOAL - 1
        ? 'Chỉ còn một ngọn đèn nữa thôi!'
        : 'Thắp sáng toàn bộ để mở quà ngôi sao';
    } else if (state.opened.size === 0) {
      hint = 'Ngôi sao đã thức giấc — mở quà thôi ✨';
    } else if (state.opened.size < total) {
      hint = 'Còn ' + (total - state.opened.size) + ' hộp quà đang chờ bạn mở 🎁';
    } else {
      hint = 'Giáng Sinh an lành bên người thương 💛';
    }
    els.hint.textContent = hint;
    els.hint.classList.toggle('is-gold', c > 0);

    /* Ngôi sao + hộp quà */
    scene.setStarAwake(awake);
    cfg.GIFTS.forEach(function (g) {
      var st = state.opened.has(g.n) ? 'open' : (awake ? 'ready' : 'locked');
      scene.setGiftState(g.n, st);
    });

    /* Vòng gợi ý tại bóng đèn chưa thắp đầu tiên */
    var next = -1;
    for (var i = 0; i < TOTAL; i++) {
      if (!state.lit.has(i)) { next = i; break; }
    }
    scene.hintAt(next);
  }

  /* ============================================================
     Hành động: thắp đèn
     ============================================================ */
  var starTimer = 0;

  function toggleAurora() {
    if (state.lit.size < cfg.GOAL) return;
    state.aurora = !state.aurora;
    effects.setSnow(!state.aurora);
    scene.setAurora(state.aurora);
    if (state.aurora) audio.starBurst(); else audio.chime(3);
    toast(state.aurora ? 'Tuyết ngừng rơi — cực quang bừng sáng trên bầu trời ✨' : 'Tuyết lại bắt đầu rơi');
  }

  function lightBulb(i) {
    if (state.lit.has(i) || i < 0 || i >= TOTAL) return;
    state.lit.add(i);
    scene.setLit(i, true);
    audio.chime(state.lit.size - 1);

    var count = state.lit.size;
    milestone(count);
    update();

    if (count === cfg.GOAL) {
      effects.freeze(900);
      audio.starBurst();
      clearTimeout(starTimer);
      starTimer = setTimeout(function () {
        if (state.lit.size === cfg.GOAL) {
          toast('Ngôi sao đã bừng sáng! Chạm vào ngôi sao để gọi cực quang, hoặc mở quà nhé ✨');
        }
      }, 320);
    } else if (count === cfg.GOAL - 1) {
      audio.nearStar();
    }
  }

  /* ============================================================
     Hành động: mở quà
     ============================================================ */
  var openTimer = 0;

  function tryOpenGift(n) {
    if (state.opened.has(n)) {
      showWish(n);                 /* đã mở rồi → xem lại lời chúc */
      return;
    }
    if (state.lit.size < cfg.GOAL) {
      scene.shakeGift(n);
      audio.deny();
      toast('Ngôi sao chưa thức giấc — hãy thắp sáng đủ ' + cfg.GOAL + ' ngọn đèn nhé!');
      return;
    }
    state.opened.add(n);
    audio.openGift();
    update();
    clearTimeout(openTimer);
    openTimer = setTimeout(function () { showWish(n); }, 420);
  }

  /* ============================================================
     Modal lời chúc
     ============================================================ */
  var lastFocus = null;

  function showWish(n) {
    if (!state.opened.has(n)) return;   /* quà đã bị reset trong lúc chờ animation */
    var gift = null;
    cfg.GIFTS.forEach(function (g) { if (g.n === n) gift = g; });
    if (!gift) return;

    state.modalGift = n;
    els.wishIcon.textContent = gift.wish.icon;
    els.wishEyebrow.textContent = 'Món quà từ ' + n;
    els.wishTitle.textContent = gift.wish.title;
    els.wishText.textContent = gift.wish.text;

    lastFocus = document.activeElement;
    els.modal.hidden = false;
    els.wishClose.focus();
  }

  function closeWish() {
    if (els.modal.hidden) { state.modalGift = null; return; }
    els.modal.hidden = true;
    state.modalGift = null;

    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();

    if (state.opened.size === cfg.GIFTS.length && !state.finalShown) {
      state.finalShown = true;
      toast('Bạn đã mở cả ba món quà — chúc một mùa Giáng Sinh an lành! 🎄');
    }
  }

  els.wishClose.addEventListener('click', closeWish);
  els.modal.addEventListener('click', function (e) {
    if (e.target && e.target.getAttribute('data-close') !== null) closeWish();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeWish();
  });

  /* ============================================================
     Nút Âm thanh / Chơi lại
     ============================================================ */
  function toggleSound() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    els.soundBtn.classList.toggle('off', state.muted);
    els.soundBtn.setAttribute('aria-pressed', String(!state.muted));
    els.soundBtn.querySelector('span').textContent = state.muted ? 'Đã tắt tiếng' : 'Âm thanh';
    els.soundBtn.title = state.muted ? 'Bật âm thanh' : 'Tắt âm thanh';
    if (!state.muted) audio.chime(3);
  }

  function reset() {
    state.lit.clear();
    state.opened.clear();
    state.finalShown = false;
    state.aurora = false;
    clearTimeout(openTimer);
    clearTimeout(starTimer);
    closeWish();

    effects.reset();
    scene.setAurora(false);
    scene.setHouse(0, false);
    scene.setHouse(1, false);
    scene.setSmoke(false);
    scene.setSky(0);

    for (var i = 0; i < TOTAL; i++) scene.setLit(i, false);
    update();

    audio.reset();
    toast('Đã chơi lại — cùng thắp sáng cây thông nào 🎄');
  }

  els.soundBtn.addEventListener('click', toggleSound);
  els.replayBtn.addEventListener('click', reset);

  /* Mở khoá audio ngay từ cử chỉ đầu tiên (chính sách autoplay) */
  document.addEventListener('pointerdown', function () { audio.unlock(); }, { once: true });
  document.addEventListener('keydown', function () { audio.unlock(); }, { once: true });

  /* ---------------- chạy lần đầu ---------------- */
  update();
})();
