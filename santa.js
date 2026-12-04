// =====================================================================
// 산타의 선물 배송기 — 화면 · 입력 · 렌더링 · 사운드 · 기록
// 규칙 엔진은 santa-core.js (SANTA_CONFIG, createSantaGame)
// =====================================================================
(() => {
  'use strict';

  const CFG = SANTA_CONFIG;
  const R = CFG.arena.diameter / 2;
  const VIEW = CFG.arena.diameter + CFG.arena.margin * 2; // 테두리 포함 캔버스 논리 크기
  const PAL = {
    ivory: '#F5EDDB', burgundy: '#801C32', forest: '#254936', gold: '#B49A60',
    deep: '#18392E', field: '#152B25', card: '#FFFAF0', muted: '#806E58',
    snow: '#FFFAF0', warn: '#C94450', giftGreen: '#3f7a58', window: '#E8C26A',
  };
  const STORE_KEY = 'santaGift';
  const BGM_KEY = 'santaGiftBgm';

  // ---------------- 요소 ----------------
  const el = (id) => document.getElementById(id);
  const app = el('santaApp');
  const els = {
    titleCard: el('titleCard'), playView: el('playView'),
    startBtn: el('startBtn'), howBtn: el('howBtn'), bgmToggle: el('bgmToggle'),
    recBest: el('recBest'), recMax: el('recMax'), recPlays: el('recPlays'), recClears: el('recClears'),
    hudGifts: el('hudGifts'), hudCount: el('hudCount'), hudHearts: el('hudHearts'), hudSpeed: el('hudSpeed'), hudCarry: el('hudCarry'),
    arenaWrap: el('arenaWrap'), canvas: el('arena'), countdown: el('countdown'),
    pauseCard: el('pauseCard'), resumeBtn: el('resumeBtn'), restartBtn: el('restartBtn'),
    mission: el('mission'), missionText: el('missionText'), missionSub: el('missionSub'),
    controls: el('controlsHint'), joy: el('joy'), joyKnob: el('joyKnob'), below: el('belowArena'),
    howModal: el('howModal'), failModal: el('failModal'), clearModal: el('clearModal'),
    failBody: el('failBody'), clearBody: el('clearBody'), clearStars: el('clearStars'),
  };
  const ctx = els.canvas.getContext('2d');

  // ---------------- 기록 (localStorage) ----------------
  const Records = {
    load() {
      const r = Store.get(STORE_KEY, {}) || {};
      return {
        best: Number.isFinite(r.best) ? r.best : null,   // ms, 5개 전량 배송 기록만
        maxDelivered: r.maxDelivered | 0, plays: r.plays | 0, clears: r.clears | 0,
      };
    },
    save(r) { Store.set(STORE_KEY, r); },
  };
  let rec = Records.load();

  const fmtTime = (sec) => {
    const m = Math.floor(sec / 60), s = sec - m * 60;
    return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
  };
  const fmtMs = (ms) => (ms == null ? '기록 없음' : fmtTime(ms / 1000));

  function renderRecords() {
    els.recBest.textContent = fmtMs(rec.best);
    els.recBest.classList.toggle('none', rec.best == null);
    els.recMax.textContent = `${rec.maxDelivered} / ${CFG.goal}`;
    els.recPlays.textContent = `${rec.plays}회`;
    els.recClears.textContent = `${rec.clears}회`;
  }

  // ---------------- 사운드 (사이트 Sound 설정 연동) ----------------
  const sfxOn = () => Sound.enabled && Sound.init();
  const SFX = {
    count(n) {
      if (!sfxOn()) return;
      const t = Sound.ctx.currentTime;
      const f = n > 0 ? NOTE('A5') : NOTE('E6');
      Sound.tone(f, t, n > 0 ? 0.22 : 0.5, { type: 'sine', vol: 0.16 });
      Sound.tone(f * 2, t, 0.12, { type: 'sine', vol: 0.04 });
    },
    pickup() {
      if (!sfxOn()) return;
      const t = Sound.ctx.currentTime;
      ['E6', 'G6', 'B6', 'E7'].forEach((n, i) => Sound.tone(NOTE(n), t + i * 0.055, 0.4, { type: 'sine', vol: 0.11 }));
    },
    warn() {
      if (!sfxOn()) return;
      const t = Sound.ctx.currentTime;
      Sound.tone(NOTE('D4'), t, 0.13, { type: 'square', vol: 0.045, filter: 1100 });
      Sound.tone(NOTE('D4'), t + 0.2, 0.13, { type: 'square', vol: 0.045, filter: 1100 });
    },
    hit() {
      if (!sfxOn()) return;
      const t = Sound.ctx.currentTime;
      Sound.noise(t, 0.16, { vol: 0.22, type: 'lowpass', freq: 800 });
      Sound.tone(330, t, 0.16, { type: 'triangle', vol: 0.16 });
      Sound.tone(220, t + 0.09, 0.28, { type: 'triangle', vol: 0.14 });
    },
    deliver() {
      if (!sfxOn()) return;
      const t = Sound.ctx.currentTime;
      ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => {
        Sound.tone(NOTE(n), t + i * 0.08, 0.55, { type: 'sine', vol: 0.1 });
        Sound.tone(NOTE(n) * 2, t + i * 0.08, 0.15, { type: 'sine', vol: 0.025 });
      });
      for (let k = 0; k < 5; k++) Sound.noise(t + k * 0.07, 0.06, { vol: 0.04, type: 'highpass', freq: 7500 });
    },
    clear() {
      if (!sfxOn()) return;
      Sound.stopBgm(0.1);
      const t = Sound.ctx.currentTime + 0.05;
      const mel = [['G5', 0], ['C6', 0.18], ['E6', 0.36], ['G6', 0.54], ['E6', 0.9], ['G6', 1.08], ['C7', 1.26]];
      mel.forEach(([n, d]) => {
        Sound.tone(NOTE(n), t + d, 0.9, { type: 'sine', vol: 0.1 });
        Sound.tone(NOTE(n) * 2, t + d, 0.25, { type: 'sine', vol: 0.025 });
      });
      ['C4', 'E4', 'G4'].forEach((n) => Sound.tone(NOTE(n), t + 1.26, 1.6, { type: 'triangle', vol: 0.06 }));
      for (let k = 0; k < 10; k++) Sound.noise(t + 1.26 + k * 0.09, 0.07, { vol: 0.035, type: 'highpass', freq: 8000 });
    },
    fail() { if (Sound.enabled) Sound.sad(); },
  };

  // 잔잔한 오르골 배경음 (자체 작곡, 3/4박)
  BGM.santaGift = (() => {
    const mel = [
      'E5', null, 'G5', null, 'C6', null, 'B5', null, 'A5', null, 'G5', null,
      'A5', null, 'F5', null, 'A5', 'C6', 'B5', null, null, null, 'G5', null,
      'E5', null, 'G5', null, 'E6', null, 'D6', null, 'C6', null, 'A5', null,
      'G5', null, 'F5', null, 'D5', null, 'C5', null, null, null, null, null,
    ];
    const bass = ['C3', 'G2', 'F2', 'G2', 'C3', 'F2', 'G2', 'C3'];
    return {
      stepDur: 60 / 104 / 2, volume: 0.55,
      play(S, step, t, out) {
        const i = step % mel.length;
        if (mel[i]) {
          S.tone(NOTE(mel[i]), t, 1.1, { type: 'sine', vol: 0.07, out });
          S.tone(NOTE(mel[i]) * 2, t, 0.3, { type: 'sine', vol: 0.017, out });
        }
        if (i % 6 === 0) S.tone(NOTE(bass[i / 6]), t, 1.6, { type: 'triangle', vol: 0.045, attack: 0.04, out });
        if (i % 6 === 4) S.tone(NOTE(bass[(i - 4) / 6]) * 1.5, t, 0.6, { type: 'sine', vol: 0.02, out });
      },
    };
  })();
  let bgmWanted = !!Store.get(BGM_KEY, false);       // 기본: 꺼짐
  const bgmPlay = () => { if (bgmWanted && Sound.enabled) Sound.startBgm('santaGift'); };
  const bgmStop = () => { if (Sound.bgm?.name === 'santaGift') Sound.stopBgm(0.3); };

  // ---------------- 게임 상태 ----------------
  // title | countdown | playing | paused | failed | cleared
  let state = 'title';
  let pausedFrom = null;
  let countdownLeft = 0, countdownShown = 0;
  let rafId = 0, lastTs = 0;
  let flash = null;
  let animClock = 0;
  const game = createSantaGame(CFG);

  function setState(s) {
    state = s;
    app.dataset.state = s;
    document.body.classList.toggle('santa-active', s === 'countdown' || s === 'playing' || s === 'paused');
    pauseBtn?.toggleAttribute('disabled', !(s === 'countdown' || s === 'playing' || s === 'paused'));
    if (pauseBtn) pauseBtn.classList.toggle('on', s === 'paused');
  }

  // ---------------- 입력 ----------------
  const keys = new Set();
  const KEYMAP = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  };
  const joyVec = { x: 0, y: 0 };
  function readInput() {
    let x = 0, y = 0;
    for (const k of keys) { const v = KEYMAP[k]; if (v) { x += v[0]; y += v[1]; } }
    const m = Math.hypot(x, y);
    if (m > 0) { x /= m; y /= m; }                 // 대각선 정규화
    else { x = joyVec.x; y = joyVec.y; }
    return { x, y };
  }
  const isActive = () => state === 'countdown' || state === 'playing';

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.code === 'KeyP') {
      if (document.querySelector('.sound-panel:not([hidden])')) return; // 설정 창 닫기 우선
      if (isActive()) { e.preventDefault(); pause(); return; }
      if (state === 'paused') { e.preventDefault(); resume(); return; }
      if (!els.howModal.classList.contains('hidden') && e.key === 'Escape') { closeModal(els.howModal); return; }
    }
    if (KEYMAP[e.code]) {
      keys.add(e.code);
      if (isActive() || state === 'paused') e.preventDefault();
    } else if (e.code === 'Space' && isActive()) e.preventDefault();
  }, true);
  window.addEventListener('keyup', (e) => { keys.delete(e.code); });

  // 탭 비활성 / 창 포커스 잃음 → 자동 일시정지
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); if (isActive()) pause(); } });
  window.addEventListener('blur', () => { keys.clear(); resetJoy(); if (isActive()) pause(); });

  // 가상 조이스틱 (하단 패드 + 경기장 위 드래그)
  let joyPointer = null, joyOrigin = null, joyFloating = false;
  const JOY_MAX = 46;
  function joyStart(e, floating) {
    if (joyPointer !== null) return;
    if (!(isActive() || state === 'paused')) return;
    e.preventDefault();
    joyPointer = e.pointerId;
    joyFloating = floating;
    if (floating) joyOrigin = { x: e.clientX, y: e.clientY };
    else { const b = els.joy.getBoundingClientRect(); joyOrigin = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    joyMove(e);
  }
  function joyMove(e) {
    if (e.pointerId !== joyPointer) return;
    e.preventDefault();
    let dx = e.clientX - joyOrigin.x, dy = e.clientY - joyOrigin.y;
    const d = Math.hypot(dx, dy);
    const lim = floatingLimit();
    if (d > lim) { dx *= lim / d; dy *= lim / d; }
    const m = Math.min(1, d / lim);
    const s = m < 0.12 ? 0 : Math.min(1, (m - 0.12) / 0.5);  // 작은 데드존, 즉시 반응
    joyVec.x = d ? (dx / Math.hypot(dx, dy)) * s : 0;
    joyVec.y = d ? (dy / Math.hypot(dx, dy)) * s : 0;
    if (!joyFloating) els.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  const floatingLimit = () => (joyFloating ? 40 : JOY_MAX);
  function resetJoy() {
    joyPointer = null; joyVec.x = 0; joyVec.y = 0;
    els.joyKnob.style.transform = '';
  }
  function joyEnd(e) { if (e.pointerId === joyPointer) resetJoy(); }
  for (const [node, floating] of [[els.joy, false], [els.canvas, true]]) {
    node.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || !floating) joyStart(e, floating); });
    node.addEventListener('pointermove', joyMove);
    node.addEventListener('pointerup', joyEnd);
    node.addEventListener('pointercancel', joyEnd);
    node.addEventListener('lostpointercapture', joyEnd);
    node.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false }); // 페이지 스크롤 방지
    node.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) document.body.classList.add('santa-touch');

  // ---------------- 캔버스 크기 (논리 좌표 유지, 고해상도 대응) ----------------
  const view = { css: VIEW, k: 1 };
  function fit() {
    if (els.playView.offsetParent === null) return;
    const vw = document.documentElement.clientWidth;
    let size = Math.min(VIEW, vw - 24);
    if (vw > 720) {
      const top = els.arenaWrap.getBoundingClientRect().top + window.scrollY;
      const below = els.below.offsetHeight + 18;
      size = Math.min(size, window.innerHeight - top - below);
    }
    size = Math.max(260, Math.floor(Math.min(size, VIEW)));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    view.css = size;
    view.k = (size * dpr) / VIEW;
    els.canvas.style.width = els.canvas.style.height = `${size}px`;
    els.arenaWrap.style.width = els.arenaWrap.style.height = `${size}px`;
    app.style.setProperty('--arena', `${size}px`);
    const px = Math.round(size * dpr);
    if (els.canvas.width !== px) { els.canvas.width = px; els.canvas.height = px; }
    render();
  }
  let fitTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fit, 80); });
  document.fonts?.ready?.then(() => render());

  // ---------------- 렌더링 ----------------
  function render() {
    const c = ctx, k = view.k, w = els.canvas.width;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, w);
    c.setTransform(k, 0, 0, k, w / 2, w / 2);
    const g = game.state;
    const t = state === 'countdown' ? animClock : g.t;

    // 경기장 바닥
    c.beginPath(); c.arc(0, 0, R + 1, 0, Math.PI * 2); c.fillStyle = PAL.field; c.fill();
    c.beginPath(); c.arc(0, 0, R - 7, 0, Math.PI * 2); c.strokeStyle = 'rgba(180,154,96,.16)'; c.lineWidth = 0.8; c.stroke();

    // 중앙 경과 시간 (낮은 투명도)
    c.save();
    c.fillStyle = 'rgba(245,237,219,.085)';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 150px "Cormorant Garamond", Georgia, serif';
    c.fillText(g.t.toFixed(1), 0, 6);
    c.font = '600 15px "Cormorant Garamond", Georgia, serif';
    c.fillStyle = 'rgba(245,237,219,.12)';
    c.fillText('S E C O N D S', 0, 78);
    c.restore();

    c.save();
    c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.clip();
    for (const r of g.rudolphs) drawRudolphPath(c, r, g.t);
    if (g.house) drawHouse(c, g.house.x, g.house.y, t);
    if (g.gift) drawGift(c, g.gift.x, g.gift.y, g.gift.color, t);
    for (const sb of g.snowballs) drawSnowball(c, sb);
    for (const r of g.rudolphs) drawRudolph(c, r, g.t);
    drawSanta(c, g.santa.x, g.santa.y, g.santa.face, {
      carrying: g.carrying, invuln: state !== 'failed' && g.t < g.invulnUntil, t,
      down: state === 'failed',
    });
    c.restore();

    // 외곽 이중 테두리 (앤티크 골드 · 포레스트 그린 · 앤티크 골드)
    c.beginPath(); c.arc(0, 0, R + 8.5, 0, Math.PI * 2); c.strokeStyle = PAL.forest; c.lineWidth = 11; c.stroke();
    c.beginPath(); c.arc(0, 0, R + 1.6, 0, Math.PI * 2); c.strokeStyle = PAL.gold; c.lineWidth = 1.8; c.stroke();
    c.beginPath(); c.arc(0, 0, R + 15.4, 0, Math.PI * 2); c.strokeStyle = PAL.gold; c.lineWidth = 1.4; c.stroke();
    for (let i = 0; i < 24; i++) { // 작은 금색 눈금
      const a = (i / 24) * Math.PI * 2;
      c.beginPath(); c.arc(Math.cos(a) * (R + 8.5), Math.sin(a) * (R + 8.5), i % 6 === 0 ? 1.6 : 0.9, 0, Math.PI * 2);
      c.fillStyle = 'rgba(180,154,96,.55)'; c.fill();
    }
    // 특수 공격 사전 경고 (테두리 위, 충돌 판정 없음)
    for (const wn of g.warnings) drawWarning(c, wn, g.t);
  }

  function drawWarning(c, wn, t) {
    const p = Math.min(1, Math.max(0, (t - wn.start) / (wn.end - wn.start || 1)));
    const blink = 0.55 + 0.45 * Math.sin(p * Math.PI * 6);
    const n = wn.angles.length;
    wn.angles.forEach((a, i) => {
      const seq = wn.kind === 'sequential';
      const s = seq ? 1.15 - (i / n) * 0.45 : 1;
      c.save();
      c.rotate(a);
      c.translate(R + 8.5, 0);
      c.globalAlpha = blink;
      c.beginPath();
      c.moveTo(-6.5 * s, 0); c.lineTo(4.5 * s, -4.6 * s); c.lineTo(4.5 * s, 4.6 * s); c.closePath();
      c.fillStyle = PAL.warn; c.fill();
      c.lineWidth = 0.8; c.strokeStyle = PAL.ivory; c.stroke();
      if (seq && i === 0) { c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.strokeStyle = PAL.ivory; c.lineWidth = 1; c.stroke(); }
      c.restore();
    });
    if (wn.rudolphAngle != null) {
      c.save();
      c.rotate(wn.rudolphAngle); c.translate(R + 8.5, 0);
      c.globalAlpha = blink;
      c.beginPath(); c.arc(0, 0, 7.5, 0, Math.PI * 2); c.fillStyle = '#2b1810'; c.fill();
      c.lineWidth = 1.6; c.strokeStyle = PAL.warn; c.stroke();
      c.beginPath(); c.arc(0, 0, 2.2, 0, Math.PI * 2); c.fillStyle = PAL.warn; c.fill();
      c.restore();
    }
  }

  function drawSnowball(c, sb) {
    const r = CFG.snowball.size / 2;
    for (let k = 3; k >= 1; k--) { // 짧고 은은한 잔상
      c.beginPath();
      c.arc(sb.x - sb.dx * k * 3.2, sb.y - sb.dy * k * 3.2, r * (1 - k * 0.2), 0, Math.PI * 2);
      c.fillStyle = `rgba(255,250,240,${0.2 - k * 0.05})`;
      c.fill();
    }
    c.beginPath(); c.arc(sb.x, sb.y, r, 0, Math.PI * 2);
    c.fillStyle = PAL.snow; c.fill();
    c.beginPath(); c.arc(sb.x + 0.6, sb.y + 0.7, r * 0.55, 0, Math.PI); c.fillStyle = 'rgba(180,170,150,.35)'; c.fill();
  }

  function drawSanta(c, x, y, face, { carrying, invuln, t, down }) {
    c.save();
    c.translate(x, y);
    if (invuln) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 9);
      c.beginPath(); c.arc(0, 0, 12.5 + pulse, 0, Math.PI * 2);
      c.fillStyle = 'rgba(180,154,96,.13)'; c.fill();
      c.lineWidth = 1.3; c.strokeStyle = `rgba(214,190,128,${0.55 + pulse * 0.35})`; c.stroke();
      c.globalAlpha = Math.sin(t * 28) > -0.2 ? 1 : 0.45;
    }
    if (down) c.globalAlpha = 0.55;
    c.scale(face, 1);
    // 그림자
    c.beginPath(); c.ellipse(0, 8.4, 6, 1.8, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    // 등에 멘 선물
    if (carrying) {
      c.save(); c.translate(-6.6, 1.2); c.rotate(-0.18);
      c.fillStyle = PAL.giftGreen; c.fillRect(-3.4, -3.4, 6.8, 6.8);
      c.strokeStyle = PAL.ivory; c.lineWidth = 0.5; c.strokeRect(-3.4, -3.4, 6.8, 6.8);
      c.fillStyle = PAL.gold; c.fillRect(-0.7, -3.4, 1.4, 6.8); c.fillRect(-3.4, -0.7, 6.8, 1.4);
      c.beginPath(); c.arc(-1.2, -4.1, 1.1, 0, Math.PI * 2); c.arc(1.2, -4.1, 1.1, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // 몸 (버건디 산타복)
    c.beginPath();
    c.moveTo(-6, 8); c.lineTo(-5, 0.2); c.quadraticCurveTo(0, -2.6, 5, 0.2); c.lineTo(6, 8); c.closePath();
    c.fillStyle = PAL.burgundy; c.fill();
    c.lineWidth = 0.7; c.strokeStyle = '#3d0d18'; c.stroke();
    c.fillStyle = PAL.snow; c.fillRect(-6.3, 6.6, 12.6, 1.9);          // 흰 털 단
    c.fillStyle = '#17110d'; c.fillRect(-5.6, 3.1, 11.2, 1.6);           // 검은 벨트
    c.strokeStyle = PAL.gold; c.lineWidth = 0.6; c.strokeRect(-1, 2.9, 2, 2);
    // 팔
    c.beginPath(); c.arc(5.4, 2.6, 1.6, 0, Math.PI * 2); c.fillStyle = PAL.burgundy; c.fill();
    c.beginPath(); c.arc(5.9, 4, 1.1, 0, Math.PI * 2); c.fillStyle = '#1f3a2c'; c.fill();
    // 얼굴 + 흰 수염
    c.beginPath(); c.arc(0.4, -3.6, 2.9, 0, Math.PI * 2); c.fillStyle = '#f0c8a4'; c.fill();
    c.beginPath();
    c.moveTo(-3.4, -3.2); c.quadraticCurveTo(-3.6, 2.4, 0.6, 3.4); c.quadraticCurveTo(4.6, 2.2, 4.2, -3.2);
    c.quadraticCurveTo(0.4, -1.4, -3.4, -3.2); c.closePath();
    c.fillStyle = PAL.snow; c.fill();
    c.fillStyle = '#2a1a12';
    c.beginPath(); c.arc(1.9, -4.3, 0.48, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(-0.5, -4.3, 0.48, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(0.8, -3, 0.75, 0, Math.PI * 2); c.fillStyle = '#d98a7a'; c.fill();
    // 산타 모자 (끝이 뒤로 넘어감)
    c.beginPath();
    c.moveTo(3.8, -6.1); c.quadraticCurveTo(1, -10.8, -2.4, -10); c.quadraticCurveTo(-5, -9.4, -6, -7.4); c.lineTo(-3.4, -6.1); c.closePath();
    c.fillStyle = PAL.burgundy; c.fill(); c.lineWidth = 0.6; c.strokeStyle = '#3d0d18'; c.stroke();
    c.beginPath(); c.arc(-6.1, -7.2, 1.45, 0, Math.PI * 2); c.fillStyle = PAL.snow; c.fill();
    c.beginPath();
    if (c.roundRect) c.roundRect(-4, -7, 8.6, 1.9, 0.9); else c.rect(-4, -7, 8.6, 1.9);
    c.fill();
    c.restore();
  }

  function drawRudolphPath(c, r, t) {
    if (r.phase !== 'warn') return;
    const p = Math.min(1, (t - r.phaseT) / CFG.rudolph.warnTime);
    const blink = 0.5 + 0.5 * Math.abs(Math.sin(p * Math.PI * (3 + p * 6)));
    c.save();
    c.lineCap = 'round';
    // 실제 돌진 판정 폭과 같은 띠
    c.beginPath(); c.moveTo(r.sx, r.sy); c.lineTo(r.ex, r.ey);
    c.strokeStyle = `rgba(201,68,80,${0.1 + 0.12 * p})`; c.lineWidth = CFG.rudolph.hitRadius * 2; c.stroke();
    c.setLineDash([7, 5]); c.lineDashOffset = -t * 40;
    c.strokeStyle = PAL.warn; c.globalAlpha = blink; c.lineWidth = 1.5; c.stroke();
    c.setLineDash([]);
    // 끝 화살표
    const a = Math.atan2(r.ey - r.sy, r.ex - r.sx);
    c.translate(r.ex, r.ey); c.rotate(a);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-9, -5); c.lineTo(-9, 5); c.closePath();
    c.fillStyle = PAL.warn; c.fill();
    c.restore();
  }

  function drawRudolph(c, r, t) {
    const C = CFG.rudolph;
    let alpha = 1;
    if (r.phase === 'appear') alpha = Math.min(1, (t - r.phaseT) / C.appearTime);
    if (r.phase === 'leave') alpha = Math.max(0, 1 - (t - r.phaseT) / C.leaveTime);
    c.save();
    let jx = 0, jy = 0;
    if (r.phase === 'warn') { jx = Math.sin(t * 60) * 0.5; jy = Math.cos(t * 47) * 0.4; }
    c.translate(r.x + jx, r.y + jy);
    c.rotate(r.heading);                       // 돌진 방향에 따라 회전
    if (Math.cos(r.heading) < 0) c.scale(1, -1); // 거꾸로 뒤집히지 않게
    c.globalAlpha = alpha;
    const run = r.phase === 'dash' ? Math.sin(t * 30) * 1.6 : 0;
    c.beginPath(); c.ellipse(0, 8, 12, 2.6, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.32)'; c.fill();
    // 다리
    c.strokeStyle = '#6b4634'; c.lineWidth = 1.9; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-7, 3); c.lineTo(-8 - run, 9.6);
    c.moveTo(-3.5, 3.8); c.lineTo(-3.5 + run, 10);
    c.moveTo(3.5, 3.8); c.lineTo(4 - run, 10);
    c.moveTo(7, 3); c.lineTo(8 + run, 9.6);
    c.stroke();
    // 꼬리 · 몸
    c.beginPath(); c.arc(-12, -1.5, 2, 0, Math.PI * 2); c.fillStyle = '#3a241a'; c.fill();
    c.beginPath(); c.ellipse(-1, 0, 11, 6, 0, 0, Math.PI * 2);
    c.fillStyle = '#4a2e22'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = 'rgba(226,200,165,.5)'; c.stroke();
    c.beginPath(); c.ellipse(-2, -2.4, 7, 2.2, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(120,80,60,.35)'; c.fill();
    // 머리
    c.beginPath(); c.ellipse(9, -4, 4.8, 4.1, -0.3, 0, Math.PI * 2); c.fillStyle = '#4f3125'; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(13, -2.6, 3, 2.2, 0, 0, Math.PI * 2); c.fillStyle = '#5a382a'; c.fill();
    c.beginPath(); c.moveTo(6.4, -6.6); c.lineTo(4.2, -9); c.lineTo(7.6, -8); c.closePath(); c.fillStyle = '#3a241a'; c.fill();
    // 사슴뿔
    c.strokeStyle = '#a8865a'; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(8, -7.6); c.lineTo(5.6, -12); c.lineTo(2.6, -13); c.moveTo(5.6, -12); c.lineTo(6.6, -15);
    c.moveTo(10, -7.8); c.lineTo(10.4, -12.4); c.lineTo(8.4, -14.4); c.moveTo(10.4, -12.4); c.lineTo(12.8, -14);
    c.stroke();
    // 붉은 눈 · 붉은 코
    c.beginPath(); c.arc(10, -5.1, 1.05, 0, Math.PI * 2); c.fillStyle = '#ff4f5e'; c.fill();
    c.beginPath(); c.arc(15.6, -2.6, 3.2, 0, Math.PI * 2); c.fillStyle = 'rgba(201,68,80,.28)'; c.fill();
    c.beginPath(); c.arc(15.6, -2.6, 1.9, 0, Math.PI * 2); c.fillStyle = PAL.warn; c.fill();
    c.restore();
  }

  function drawGift(c, x, y, color, t) {
    c.save();
    c.translate(x, y + Math.sin(t * 3) * 0.8);
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    c.beginPath(); c.arc(0, -1, 14 + pulse * 1.5, 0, Math.PI * 2);
    c.strokeStyle = `rgba(214,190,128,${0.35 + pulse * 0.35})`; c.lineWidth = 1; c.stroke();
    c.fillStyle = color ? PAL.giftGreen : PAL.burgundy;
    c.fillRect(-7.5, -4.5, 15, 12.5);
    c.fillRect(-9, -8, 18, 4.2);
    c.strokeStyle = 'rgba(245,237,219,.9)'; c.lineWidth = 0.7;
    c.strokeRect(-7.5, -4.5, 15, 12.5); c.strokeRect(-9, -8, 18, 4.2);
    c.fillStyle = PAL.gold;
    c.fillRect(-1.3, -8, 2.6, 16); c.fillRect(-9, -6.6, 18, 1.4);
    c.strokeStyle = PAL.gold; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(-3, -10, 2.8, 1.8, -0.4, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.ellipse(3, -10, 2.8, 1.8, 0.4, 0, Math.PI * 2); c.stroke();
    c.restore();
  }

  function drawHouse(c, x, y, t) {
    c.save();
    c.translate(x, y);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.5);
    c.beginPath(); c.arc(0, 0, 24, 0, Math.PI * 2); c.fillStyle = `rgba(180,154,96,${0.07 + pulse * 0.06})`; c.fill();
    c.setLineDash([4, 4]); c.lineDashOffset = -t * 12;
    c.strokeStyle = 'rgba(214,190,128,.9)'; c.lineWidth = 1.3; c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.arc(0, 0, 29 + pulse * 3, 0, Math.PI * 2); c.strokeStyle = `rgba(180,154,96,${0.25 - pulse * 0.18})`; c.lineWidth = 1; c.stroke();
    // 굴뚝
    c.fillStyle = '#5c1222'; c.fillRect(5, -12.5, 4, 7);
    c.fillStyle = PAL.snow; c.fillRect(4.4, -13.6, 5.2, 1.8);
    // 벽 · 지붕
    c.fillStyle = PAL.ivory; c.fillRect(-10, -3, 20, 15);
    c.strokeStyle = '#6e5b45'; c.lineWidth = 0.7; c.strokeRect(-10, -3, 20, 15);
    c.beginPath(); c.moveTo(-13.5, -2); c.lineTo(0, -13.5); c.lineTo(13.5, -2); c.closePath();
    c.fillStyle = PAL.burgundy; c.fill(); c.strokeStyle = '#4a0f1d'; c.stroke();
    c.beginPath(); c.moveTo(-14, -1.6); c.lineTo(0, -14.4); c.lineTo(14, -1.6); c.lineTo(12, -1); c.lineTo(0, -11.6); c.lineTo(-12, -1); c.closePath();
    c.fillStyle = PAL.snow; c.fill();
    // 따뜻한 창문 · 문
    c.fillStyle = 'rgba(232,194,106,.28)';
    c.beginPath(); c.arc(-5.8, 3.2, 4.6, 0, Math.PI * 2); c.arc(5.8, 3.2, 4.6, 0, Math.PI * 2); c.fill();
    c.fillStyle = PAL.window; c.fillRect(-8, 1, 4.4, 4.4); c.fillRect(3.6, 1, 4.4, 4.4);
    c.strokeStyle = '#6e5b45'; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(-5.8, 1); c.lineTo(-5.8, 5.4); c.moveTo(-8, 3.2); c.lineTo(-3.6, 3.2);
    c.moveTo(5.8, 1); c.lineTo(5.8, 5.4); c.moveTo(3.6, 3.2); c.lineTo(8, 3.2); c.stroke();
    c.fillStyle = '#5c1222'; c.fillRect(-2.3, 5, 4.6, 7);
    c.beginPath(); c.ellipse(0, 12.6, 14, 2.4, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(255,250,240,.92)'; c.fill();
    c.restore();
  }

  // 게임 방법 안내용 작은 그림 (같은 그리기 함수 재사용)
  function drawLegend() {
    document.querySelectorAll('canvas[data-legend]').forEach((cv) => {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const size = 44;
      cv.width = cv.height = size * dpr;
      cv.style.width = cv.style.height = `${size}px`;
      const c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.beginPath(); c.arc(22, 22, 21, 0, Math.PI * 2); c.fillStyle = PAL.field; c.fill();
      c.translate(22, 22);
      const kind = cv.dataset.legend;
      if (kind === 'santa') { c.scale(1.5, 1.5); drawSanta(c, 0, 0, 1, { carrying: true, invuln: false, t: 0 }); }
      if (kind === 'snow') { c.scale(1.8, 1.8); drawSnowball(c, { x: 3, y: 0, dx: 1, dy: 0 }); }
      if (kind === 'rudolph') { c.scale(1.1, 1.1); drawRudolph(c, { x: -1, y: 2, heading: 0, phase: 'wait', phaseT: 0 }, 1); }
      if (kind === 'gift') { c.scale(1.4, 1.4); drawGift(c, 0, 1, 0, 0); }
      if (kind === 'house') { c.scale(0.85, 0.85); drawHouse(c, 0, 0, 0); }
    });
  }

  // ---------------- HUD · 미션 ----------------
  const GIFT_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="7.5" width="14" height="10" rx="1"/><rect x="2" y="4.6" width="16" height="3.6" rx=".8"/><path class="rb" d="M9 4.6h2v12.9H9zM2 5.8h16v1.2H2z"/><path class="rb-line" d="M10 4.4C8.6 1.6 5.6 2 6.6 3.7c.6 1 2.2.9 3.4.7M10 4.4c1.4-2.8 4.4-2.4 3.4-.7-.6 1-2.2.9-3.4.7"/></svg>';
  const HEART_SVG = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.5S2 14.2 2 7.6C2 4.4 4.4 2 7.4 2c2 0 3.6 1.1 4.6 2.7C13 3.1 14.6 2 16.6 2 19.6 2 22 4.4 22 7.6c0 6.6-10 12.9-10 12.9z"/></svg>';
  els.hudGifts.innerHTML = Array.from({ length: CFG.goal }, () => `<span class="hg">${GIFT_SVG}</span>`).join('');
  els.hudHearts.innerHTML = Array.from({ length: CFG.lives.carrying }, () => `<span class="hh">${HEART_SVG}</span>`).join('');
  const giftEls = [...els.hudGifts.children], heartEls = [...els.hudHearts.children];
  let hudKey = '', missionKey = '';

  function updateHud() {
    const g = game.state;
    const key = `${g.delivered}|${g.lives}|${g.carrying}|${g.speedMult}`;
    if (key !== hudKey) {
      hudKey = key;
      giftEls.forEach((n, i) => n.classList.toggle('done', i < g.delivered));
      heartEls.forEach((n, i) => n.classList.toggle('on', i < g.lives));
      els.hudHearts.setAttribute('aria-label', `남은 목숨 ${g.lives}개`);
      els.hudCount.textContent = `${g.delivered} / ${CFG.goal}`;
      els.hudSpeed.textContent = `×${g.speedMult.toFixed(2)}`;
      els.hudCarry.textContent = g.carrying ? '선물 보유' : '선물 없음';
      els.hudCarry.classList.toggle('on', g.carrying);
    }
    updateMission();
  }

  function updateMission() {
    const g = game.state;
    let text, sub = '', tone = '';
    if (state === 'countdown') { text = '배송 준비!'; sub = '곧 첫 번째 눈덩이가 날아옵니다'; }
    else if (state === 'failed') { text = '배송 실패'; tone = 'bad'; sub = `배송 완료 ${g.delivered} / ${CFG.goal}`; }
    else if (state === 'cleared') { text = '전량 배송 완료!'; tone = 'good'; sub = `최종 배송 시간 ${fmtTime(g.t)}`; }
    else if (flash && g.t < flash.until) { text = flash.text; sub = flash.sub || ''; tone = flash.tone; }
    else if (g.house) { text = '선물을 배송하세요!'; sub = g.lives === 1 ? '불이 켜진 집으로! · 남은 목숨 1개' : '불이 켜진 집으로 이동하세요'; }
    else if (g.carrying) {
      const left = Math.max(0, CFG.gift.holdTime - (g.t - g.carryStart));
      text = `선물을 지키세요! <em>${left.toFixed(1)}초</em>`;
      sub = g.lives === 1 ? '남은 목숨 1개 · 배송지가 곧 나타납니다' : '5초를 버티면 반대편에 배송지가 나타납니다';
    } else if (g.gift) { text = '선물을 획득하세요!'; sub = '선물에 닿으면 목숨이 2개가 됩니다'; }
    else { text = '첫 번째 선물을 기다리세요!'; sub = `선물 등장까지 ${Math.max(0, CFG.gift.firstAt - g.t).toFixed(1)}초`; }
    const key = `${text}|${sub}|${tone}`;
    if (key === missionKey) return;
    missionKey = key;
    els.missionText.innerHTML = text;
    els.missionSub.textContent = sub;
    els.mission.dataset.tone = tone;
  }

  function handleEvents() {
    for (const ev of game.drainEvents()) {
      const g = game.state;
      switch (ev.type) {
        case 'pickup': SFX.pickup(); break;
        case 'rudolphWarn': SFX.warn(); break;
        case 'hit':
          SFX.hit();
          flash = { text: '조심하세요! 남은 목숨 1개', sub: '2초 동안 무적입니다', tone: 'bad', until: g.t + 1.6 };
          els.arenaWrap.classList.remove('shake'); void els.arenaWrap.offsetWidth; els.arenaWrap.classList.add('shake');
          break;
        case 'deliver':
          if (!ev.final) {
            SFX.deliver();
            flash = { text: '배송 완료! · SPEED UP!', sub: `눈덩이 속도 ×${g.speedMult.toFixed(2)} · 다음 선물이 나타났어요`, tone: 'good', until: g.t + 1.6 };
          }
          break;
        case 'fail': finishFail(); break;
        case 'clear': finishClear(); break;
      }
    }
  }

  // ---------------- 게임 루프 (requestAnimationFrame · delta time) ----------------
  function ensureLoop() {
    if (rafId) return;                       // 루프 중복 실행 방지
    lastTs = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  function stopLoop() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }

  function frame(ts) {
    rafId = 0;
    const dt = Math.min(CFG.maxFrameDt, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    updateHud();
    if (isActive()) rafId = requestAnimationFrame(frame);
  }

  function update(dt) {
    if (state === 'countdown') {
      animClock += dt;
      countdownLeft -= dt;
      const n = Math.ceil(countdownLeft);
      if (n !== countdownShown && n > 0) { countdownShown = n; showCount(String(n)); SFX.count(n); }
      if (countdownLeft <= 0) beginPlay();
    } else if (state === 'playing') {
      game.advance(dt, readInput());
      handleEvents();
    }
  }

  function showCount(txt) {
    els.countdown.innerHTML = `<span>${txt}</span>`;
    els.countdown.classList.remove('hidden', 'go');
  }

  // ---------------- 흐름 ----------------
  function startGame() {
    stopLoop();
    closeAllModals();
    game.reset();
    game.drainEvents();
    flash = null;
    keys.clear(); resetJoy();
    hudKey = ''; missionKey = '';
    rec.plays++; Records.save(rec);
    setState('countdown');
    els.pauseCard.classList.add('hidden');
    fit();
    if (isTouch && window.innerWidth <= 720) els.playView.scrollIntoView({ block: 'start', behavior: 'smooth' });
    countdownLeft = CFG.countdown; countdownShown = 0; animClock = 0;
    Sound.init();
    ensureLoop();
  }

  function beginPlay() {
    setState('playing');
    showCount('START');
    els.countdown.classList.add('go');
    setTimeout(() => { if (state !== 'countdown') { els.countdown.classList.add('hidden'); els.countdown.classList.remove('go'); } }, 650);
    SFX.count(0);
    lastTs = performance.now();
    bgmPlay();
  }

  function pause() {
    if (!isActive()) return;
    pausedFrom = state;
    stopLoop();
    keys.clear(); resetJoy();
    setState('paused');
    els.pauseCard.classList.remove('hidden');
    els.resumeBtn.focus({ preventScroll: true });
    bgmStop();
    render(); updateHud();
  }

  function resume() {
    if (state !== 'paused') return;
    els.pauseCard.classList.add('hidden');
    setState(pausedFrom || 'playing');
    if (state === 'playing') bgmPlay();
    ensureLoop();
  }

  function finishFail() {
    stopLoop();
    setState('failed');
    bgmStop();
    SFX.fail();
    const g = game.state;
    rec.maxDelivered = Math.max(rec.maxDelivered, g.delivered);
    Records.save(rec);
    renderRecords();
    els.failBody.innerHTML = `
      <p class="sg-modal-en">DELIVERY FAILED</p>
      <dl class="sg-stats">
        <div><dt>배송 완료</dt><dd>${g.delivered} / ${CFG.goal}</dd></div>
        <div><dt>생존 시간</dt><dd>${fmtTime(g.t)}</dd></div>
        <div><dt>최고 배송 완료</dt><dd>${rec.maxDelivered} / ${CFG.goal}</dd></div>
      </dl>
      <p class="sg-tip">${g.stats.deathBy === 'rudolph' ? '붉은 경고선이 보이면 선 바깥으로 비켜서세요.' : '눈덩이는 발사 순간의 위치로 날아옵니다. 계속 움직이면 피하기 쉬워요.'}</p>`;
    setTimeout(() => openModal(els.failModal), 380);
  }

  function finishClear() {
    stopLoop();
    setState('cleared');
    bgmStop();
    SFX.clear();
    const g = game.state;
    const ms = Math.round(g.t * 1000);
    const prev = rec.best;
    const isNew = prev == null || ms < prev;
    rec.clears++;
    rec.maxDelivered = CFG.goal;
    if (isNew) rec.best = ms;
    Records.save(rec);
    renderRecords();
    els.clearBody.innerHTML = `
      <p class="sg-merry">Merry Christmas!</p>
      <h2>전량 배송 완료!</h2>
      <div class="sg-gifts">${Array.from({ length: CFG.goal }, () => `<span class="hg done">${GIFT_SVG}</span>`).join('')}</div>
      <dl class="sg-stats">
        <div><dt>배송 완료</dt><dd>${CFG.goal} / ${CFG.goal}</dd></div>
        <div><dt>최종 배송 시간</dt><dd>${fmtTime(g.t)}</dd></div>
        <div><dt>개인 최단 배송 기록</dt><dd>${fmtMs(rec.best)}</dd></div>
      </dl>
      <p class="sg-record ${isNew ? 'new' : ''}">${isNew ? '★ 신기록 달성! ★' : `최단 기록보다 ${((ms - prev) / 1000).toFixed(2)}초 느려요`}</p>`;
    setTimeout(() => { openModal(els.clearModal); spawnStars(); }, 300);
  }

  function spawnStars() {
    const box = els.clearStars;
    box.innerHTML = '';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const star = '<svg viewBox="0 0 24 24"><path d="M12 2l2.6 6.9 7.4.3-5.8 4.6 2 7.2L12 16.9 5.8 21l2-7.2L2 9.2l7.4-.3z"/></svg>';
    for (let i = 0; i < 22; i++) {
      const s = document.createElement('span');
      s.className = i % 5 === 4 ? 'st orn' : 'st';
      s.innerHTML = i % 5 === 4 ? '' : star;
      s.style.left = `${4 + Math.random() * 92}%`;
      s.style.top = `${-8 - Math.random() * 30}%`;
      s.style.setProperty('--sz', `${8 + Math.random() * 10}px`);
      s.style.setProperty('--dur', `${5 + Math.random() * 5}s`);
      s.style.animationDelay = `${-Math.random() * 6}s`;
      box.appendChild(s);
    }
  }

  function backToTitle() {
    stopLoop();
    closeAllModals();
    bgmStop();
    els.pauseCard.classList.add('hidden');
    els.countdown.classList.add('hidden');
    setState('title');
    renderRecords();
  }

  // ---------------- 모달 ----------------
  let lastFocus = null;
  function openModal(m) {
    lastFocus = document.activeElement;
    m.classList.remove('hidden');
    const paper = m.querySelector('.sg-paper');
    if (paper) { paper.style.animation = 'none'; void paper.offsetWidth; paper.style.animation = ''; }
    (m.querySelector('[data-autofocus]') || m.querySelector('button'))?.focus({ preventScroll: true });
  }
  function closeModal(m) {
    m.classList.add('hidden');
    if (m === els.clearModal) els.clearStars.innerHTML = '';
    lastFocus?.focus?.({ preventScroll: true });
  }
  function closeAllModals() { [els.howModal, els.failModal, els.clearModal].forEach((m) => { m.classList.add('hidden'); }); els.clearStars.innerHTML = ''; }

  // ---------------- 버튼 연결 (한 번만 등록) ----------------
  els.startBtn.addEventListener('click', startGame);
  els.howBtn.addEventListener('click', () => { openModal(els.howModal); drawLegend(); });
  els.howModal.addEventListener('click', (e) => { if (e.target === els.howModal || e.target.closest('[data-close]')) closeModal(els.howModal); });
  document.querySelectorAll('[data-action="retry"]').forEach((b) => b.addEventListener('click', startGame));
  document.querySelectorAll('[data-action="title"]').forEach((b) => b.addEventListener('click', backToTitle));
  els.resumeBtn.addEventListener('click', resume);
  els.restartBtn.addEventListener('click', startGame);
  els.bgmToggle.checked = bgmWanted;
  els.bgmToggle.addEventListener('change', () => {
    bgmWanted = els.bgmToggle.checked;
    Store.set(BGM_KEY, bgmWanted);
    if (bgmWanted && Sound.enabled) { Sound.init(); SFX.pickup(); }
  });

  // 상단 오른쪽: 일시정지 버튼 (사운드 설정 버튼 옆)
  let pauseBtn = null;
  const navRight = document.querySelector('.site-header .nav-right');
  if (navRight) {
    pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'sg-pause-btn';
    pauseBtn.setAttribute('aria-label', '일시정지 (ESC)');
    pauseBtn.title = '일시정지 (ESC)';
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="bars" x="6.5" y="5" width="3.6" height="14" rx="1"/><rect class="bars" x="13.9" y="5" width="3.6" height="14" rx="1"/><path class="play" d="M8 5.5v13l11-6.5z"/></svg>';
    navRight.prepend(pauseBtn);
    pauseBtn.addEventListener('click', () => { if (state === 'paused') resume(); else pause(); });
    // 플레이 중 사운드 설정을 열면 자동으로 일시정지
    navRight.querySelector('.sound-toggle')?.addEventListener('click', () => { if (isActive()) pause(); });
  }

  window.addEventListener('pagehide', () => { stopLoop(); bgmStop(); });

  // 디버그·테스트용 (게임 진행에는 영향 없음)
  window.SantaGift = {
    game, get state() { return state; }, startGame, pause, resume, records: () => ({ ...rec }),
    // 자동 테스트 환경에서 프레임을 직접 진행 (requestAnimationFrame 과 동일한 경로)
    debugStep(seconds, hook) {
      for (let k = 0; k < Math.round(seconds * 60) && isActive(); k++) { hook?.(game.state); update(1 / 60); }
      render(); updateHud();
    },
  };

  // 초기화
  setState('title');
  renderRecords();
  updateHud();
})();
