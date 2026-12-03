// ===== 공통 유틸 / 아이콘 / 결과 모달 / 폭죽 =====
const COLORS = ['#7b1e2e', '#2f5d50', '#c08a2e', '#2c4a6e', '#8c4f7d',
                '#b5543a', '#4f7a8c', '#6b7f3a', '#a0612b', '#5c4b8a',
                '#9c3d54', '#3e6b48', '#8a7a2f', '#355c7d', '#b06a8a',
                '#8e3b2f', '#2f7f7a', '#7d8a3a', '#6e4b3a', '#4a3f7a'];
const MAX_PLAYERS = 20;

const $ = (id) => document.getElementById(id);
const rand = (k) => Math.floor(Math.random() * k);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function fitArray(arr, n, fill = '') { while (arr.length < n) arr.push(fill); arr.length = n; return arr; }

// ?fair 가 붙으면 "진짜 랜덤" 모드: 결과 지정 섹션을 숨기고 지정값을 무시
const FAIR = new URLSearchParams(location.search).has('fair');
if (FAIR) document.documentElement.classList.add('fair');

// 컴퓨터 대전 결과 멘트
const TAUNT = {
  aiWin: '인간 EZ 줴줴이야~',
  humanWin: '좀 치네? 뽀록 같은데 다시 ㄱ?',
};

// 게임 간에 참가자 이름 공유 (결과 지정은 저장하지 않음)
const Store = {
  get(key, def) {
    try { const v = JSON.parse(localStorage.getItem('rg_' + key)); return v ?? def; } catch { return def; }
  },
  set(key, val) { try { localStorage.setItem('rg_' + key, JSON.stringify(val)); } catch {} },
};

// ---------- 아이콘 ----------
const ICONS = {
  ladder: '<svg class="logo" viewBox="0 0 40 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M10 3 L7 45"/><path d="M30 3 L33 45"/><path d="M9.4 12 H30.6"/><path d="M8.8 21 H31.2"/><path d="M8.2 30 H31.8"/><path d="M7.6 39 H32.4"/></g></svg>',
  wheel: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="24" cy="26" r="19"/><path d="M24 7 V45 M5 26 H43 M10.6 12.6 L37.4 39.4 M37.4 12.6 L10.6 39.4" stroke-width="2"/></g><circle cx="24" cy="26" r="5" fill="currentColor"/><path d="M18 1 H30 L24 10 Z" fill="currentColor"/></svg>',
  ticket: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><path d="M6 12 H42 V20 a4 4 0 0 0 0 8 V36 H6 V28 a4 4 0 0 0 0-8 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M30 13 V35" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/></svg>',
  chess: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M14 42 H36 V38 H33 C32 31 31 27 33 23 C35 19 35 13 31 9 C27 5 20 5 16 9 L13 8 L14 12 L10 19 C9 21 10 23 12 23 L15 22 C17 22 19 21 21 19 C21 24 17 28 16 38 H14 Z"/><circle cx="22" cy="12" r="1.8" fill="#f8f1e1"/></svg>',
  omok: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><g stroke="currentColor" stroke-width="1.6" opacity=".7"><path d="M6 10 H42 M6 20 H42 M6 30 H42 M6 40 H42 M10 6 V44 M20 6 V44 M30 6 V44 M40 6 V44"/></g><circle cx="20" cy="20" r="5.5" fill="currentColor"/><circle cx="30" cy="30" r="5.5" fill="currentColor"/><circle cx="30" cy="20" r="5.5" fill="#fffaf0" stroke="currentColor" stroke-width="1.8"/><circle cx="20" cy="30" r="5.5" fill="#fffaf0" stroke="currentColor" stroke-width="1.8"/></svg>',
  chain: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><path d="M5 9 h22 a4 4 0 0 1 4 4 v9 a4 4 0 0 1 -4 4 h-12 l-6 5 v-5 h-4 a4 4 0 0 1 -4 -4 v-9 a4 4 0 0 1 4 -4z" fill="currentColor"/><path d="M21 24 h20 a4 4 0 0 1 4 4 v8 a4 4 0 0 1 -4 4 h-3 v5 l-6 -5 h-11 a4 4 0 0 1 -4 -4 v-8 a4 4 0 0 1 4 -4z" fill="#fffaf0" stroke="currentColor" stroke-width="2.4"/><path d="M11 17.5 h14 M27 32 h12" stroke-width="2.4" stroke-linecap="round" stroke="#fffaf0"/><path d="M27 32 h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  chosung: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="7" width="42" height="34" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><path d="M10 16 h10 v14 M27 16 v14 h11" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  games: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 14 h20 a10 10 0 0 1 10 10 v4 a8 8 0 0 1 -14 5 l-2 -3 h-8 l-2 3 a8 8 0 0 1 -14 -5 v-4 a10 10 0 0 1 10 -10z" fill="currentColor"/><path d="M14 20 v8 M10 24 h8" stroke="#fffaf0" stroke-width="2.6" stroke-linecap="round"/><circle cx="32" cy="21.5" r="2.2" fill="#fffaf0"/><circle cx="37" cy="26.5" r="2.2" fill="#fffaf0"/></svg>',
};
document.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = ICONS[el.dataset.icon] || ''; });

// ---------- 선택 버튼 그룹 (<div class="seg" id="..."><button data-v="...">) ----------
function bindSeg(id, onChange) {
  const el = $(id);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    onChange?.(b.dataset.v);
  });
}
const segValue = (id) => $(id).querySelector('button.on')?.dataset.v;

// ---------- 결과 모달 ----------
// celebrate=false 이면 폭죽/팡파레 없이 (패배, 무승부 등)
function showModal(title, bodyHtml, celebrate = true) {
  let modal = $('resultModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'resultModal';
    modal.innerHTML = `<div class="modal-paper"><h2 id="modalTitle"></h2><div id="modalBody"></div>
      <button id="closeModal" class="primary">닫기</button></div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.id === 'closeModal') modal.classList.add('hidden');
    });
  }
  $('modalTitle').innerHTML = title;
  $('modalBody').innerHTML = bodyHtml;
  modal.classList.remove('hidden');
  // 애니메이션 재생을 위해 다시 붙이기
  const paper = modal.firstElementChild;
  paper.style.animation = 'none'; void paper.offsetWidth; paper.style.animation = '';
  if (celebrate) {
    Sound.fanfare();
    launchFireworks(4500);
  } else {
    Sound.sad();
  }
}

// ---------- 폭죽 ----------
const FW_COLORS = ['#7b1e2e', '#a64454', '#d4a24c', '#f1d18a', '#c0392b', '#e8b4b8', '#8c4f7d', '#ffffff'];
let fw, fctx, particles = [], rockets = [], fwUntil = 0, fwRunning = false;

function launchFireworks(duration) {
  if (!fw) {
    fw = document.createElement('canvas');
    fw.id = 'fireworks';
    document.body.appendChild(fw);
    fctx = fw.getContext('2d');
  }
  const dpr = window.devicePixelRatio || 1;
  fw.width = innerWidth * dpr; fw.height = innerHeight * dpr;
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fwUntil = performance.now() + duration;
  for (let k = 0; k < 4; k++) setTimeout(spawnRocket, k * 150);
  if (!fwRunning) { fwRunning = true; requestAnimationFrame(fwTick); }
}

function spawnRocket() {
  rockets.push({
    x: innerWidth * (0.15 + Math.random() * 0.7),
    y: innerHeight,
    vx: (Math.random() - 0.5) * 2,
    vy: -(innerHeight * 0.012 + Math.random() * 4),
    targetY: innerHeight * (0.15 + Math.random() * 0.35),
    color: FW_COLORS[rand(FW_COLORS.length)],
  });
}

function explode(x, y, color) {
  Sound.pop();
  const count = 70 + rand(40);
  const color2 = FW_COLORS[rand(FW_COLORS.length)];
  for (let k = 0; k < count; k++) {
    const angle = (Math.PI * 2 * k) / count + Math.random() * 0.1;
    const speed = 2 + Math.random() * 4.5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.008 + Math.random() * 0.012,
      color: Math.random() < 0.7 ? color : color2,
      size: 2 + Math.random() * 2,
    });
  }
}

function fwTick(now) {
  if (now < fwUntil && Math.random() < 0.06) spawnRocket();

  fctx.globalCompositeOperation = 'destination-out';
  fctx.fillStyle = 'rgba(0,0,0,0.25)';
  fctx.fillRect(0, 0, innerWidth, innerHeight);
  fctx.globalCompositeOperation = 'source-over';

  rockets = rockets.filter((r) => {
    r.x += r.vx; r.y += r.vy; r.vy += 0.05;
    fctx.fillStyle = r.color;
    fctx.beginPath(); fctx.arc(r.x, r.y, 3, 0, Math.PI * 2); fctx.fill();
    if (r.y <= r.targetY || r.vy >= 0) { explode(r.x, r.y, r.color); return false; }
    return true;
  });

  particles = particles.filter((p) => {
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.98; p.vy = p.vy * 0.98 + 0.06;
    p.life -= p.decay;
    if (p.life <= 0) return false;
    fctx.globalAlpha = p.life;
    fctx.fillStyle = p.color;
    fctx.beginPath(); fctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); fctx.fill();
    return true;
  });
  fctx.globalAlpha = 1;

  if (now < fwUntil || rockets.length || particles.length) requestAnimationFrame(fwTick);
  else { fwRunning = false; fctx.clearRect(0, 0, innerWidth, innerHeight); }
}

// ---------- 결과 지정 섹션 접기/펼치기 ----------
function bindSecretToggle() {
  const btn = $('toggleSecret'), body = $('secretBody');
  if (!btn) return;
  btn.addEventListener('click', () => {
    body.classList.toggle('hidden');
    btn.textContent = body.classList.contains('hidden') ? '펼치기' : '접기';
  });
}
function hideSecret() {
  $('secretBody')?.classList.add('hidden');
  if ($('toggleSecret')) $('toggleSecret').textContent = '펼치기';
}

// ===================================================================
// 사운드 (외부 파일 없이 Web Audio로 직접 합성)
// ===================================================================
const NOTE = (name) => {
  // 'C4', 'F#5', 'Bb3' → 주파수
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
  const semi = base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
  return 440 * Math.pow(2, (semi - 69) / 12);
};

const Sound = {
  enabled: Store.get('sound', true),
  ctx: null,
  master: null,
  bgm: null,
  _noise: null,

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  // 기본 음 하나
  tone(freq, t, dur, { type = 'triangle', vol = 0.2, attack = 0.005, out, filter } = {}) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filter;
      o.connect(f); node = f;
    }
    node.connect(g).connect(out || this.master);
    o.start(t); o.stop(t + dur + 0.05);
  },

  // 노이즈 (하이햇, 스네어, 심벌, 폭죽)
  noise(t, dur, { vol = 0.2, type = 'highpass', freq = 6000, out } = {}) {
    const ctx = this.ctx;
    if (!this._noise) {
      const len = ctx.sampleRate * 2;
      this._noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this._noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this._noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out || this.master);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  },

  kick(t, out, vol = 0.5) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(out || this.master);
    o.start(t); o.stop(t + 0.25);
  },

  // 마림바 느낌 (사인 + 배음, 빠른 감쇠)
  marimba(freq, t, out, vol = 0.22) {
    this.tone(freq, t, 0.35, { type: 'sine', vol, out });
    this.tone(freq * 4, t, 0.08, { type: 'sine', vol: vol * 0.25, out });
  },

  // ---------- 짧은 효과음 ----------
  tick() {
    if (!this.enabled || !this.init()) return;
    const t = this.ctx.currentTime;
    this.tone(1100, t, 0.05, { type: 'triangle', vol: 0.15 });
  },

  // 바둑돌 "딱" (오목)
  stone() {
    if (!this.enabled || !this.init()) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.06, { vol: 0.35, type: 'bandpass', freq: 2600 });
    this.tone(320, t, 0.08, { type: 'sine', vol: 0.25 });
    this.tone(1800, t, 0.03, { type: 'triangle', vol: 0.06 });
  },

  // 나무 말 "톡" (체스)
  move() {
    if (!this.enabled || !this.init()) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.05, { vol: 0.22, type: 'bandpass', freq: 1300 });
    this.tone(210, t, 0.09, { type: 'sine', vol: 0.3 });
  },

  capture() {
    if (!this.enabled || !this.init()) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.05, { vol: 0.25, type: 'bandpass', freq: 1500 });
    this.tone(240, t, 0.08, { type: 'sine', vol: 0.3 });
    this.noise(t + 0.07, 0.06, { vol: 0.3, type: 'bandpass', freq: 1100 });
    this.tone(170, t + 0.07, 0.1, { type: 'sine', vol: 0.32 });
  },

  check() {
    if (!this.enabled || !this.init()) return;
    const t = this.ctx.currentTime;
    this.tone(NOTE('E5'), t, 0.12, { type: 'square', vol: 0.06, filter: 2000 });
    this.tone(NOTE('A5'), t + 0.1, 0.18, { type: 'square', vol: 0.06, filter: 2000 });
  },

  // 정답 "띵동"
  ding() {
    if (!this.enabled || !this.init()) return;
    const t = this.ctx.currentTime;
    this.tone(NOTE('E6'), t, 0.25, { type: 'sine', vol: 0.18 });
    this.tone(NOTE('B6'), t + 0.09, 0.4, { type: 'sine', vol: 0.15 });
  },

  // 오답 "삐빅"
  buzz() {
    if (!this.enabled || !this.init()) return;
    const t = this.ctx.currentTime;
    this.tone(150, t, 0.12, { type: 'square', vol: 0.08, filter: 900 });
    this.tone(120, t + 0.13, 0.2, { type: 'square', vol: 0.08, filter: 900 });
  },

  // 패배/무승부용 아쉬운 소리
  sad() {
    if (!this.enabled || !this.init()) return;
    this.stopBgm(0.1);
    const t = this.ctx.currentTime + 0.05;
    ['G4', 'F#4', 'F4', 'E4'].forEach((n, i) =>
      this.tone(NOTE(n), t + i * 0.28, i === 3 ? 0.9 : 0.3, { type: 'triangle', vol: 0.16 }));
  },

  pop() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.35 + Math.random() * 0.3, { vol: 0.12, type: 'lowpass', freq: 900 + Math.random() * 900 });
    this.noise(t + 0.05, 0.6, { vol: 0.03, type: 'highpass', freq: 7000 }); // 지글지글
  },

  // 결과 팡파레 (두 게임 공통)
  fanfare() {
    if (!this.enabled || !this.init()) return;
    this.stopBgm(0.1);
    const t = this.ctx.currentTime + 0.05;
    const brass = (n, at, dur, vol = 0.12) => {
      this.tone(NOTE(n), at, dur, { type: 'sawtooth', vol, attack: 0.02, filter: 2200 });
      this.tone(NOTE(n) * 1.005, at, dur, { type: 'square', vol: vol * 0.35, attack: 0.02, filter: 1600 });
    };
    // 따다다 따~ 따단!
    brass('G4', t, 0.12); brass('G4', t + 0.13, 0.12); brass('G4', t + 0.26, 0.12);
    brass('C5', t + 0.39, 0.5);
    brass('A4', t + 0.9, 0.14); brass('C5', t + 1.05, 0.14);
    ['C5', 'E5', 'G5', 'C6'].forEach((n) => brass(n, t + 1.2, 1.6, 0.09));
    this.tone(NOTE('C3'), t + 1.2, 1.6, { type: 'triangle', vol: 0.25 });
    this.kick(t + 1.2, null, 0.6);
    this.noise(t + 1.2, 1.8, { vol: 0.18, type: 'highpass', freq: 5000 }); // 심벌
    // 반짝이 아르페지오
    ['C6', 'E6', 'G6', 'C7', 'G6', 'C7'].forEach((n, i) =>
      this.tone(NOTE(n), t + 1.35 + i * 0.07, 0.3, { type: 'sine', vol: 0.07 }));
  },

  // ---------- 배경음 루프 ----------
  startBgm(name) {
    if (this.bgm?.name === name) return;
    this.stopBgm();
    if (!this.enabled || !this.init()) return;
    const pattern = BGM[name];
    const out = this.ctx.createGain();
    out.gain.value = pattern.volume ?? 1;
    out.connect(this.master);
    const bgm = { name, out, step: 0, next: this.ctx.currentTime + 0.06 };
    bgm.timer = setInterval(() => {
      while (bgm.next < this.ctx.currentTime + 0.15) {
        pattern.play(this, bgm.step, bgm.next, out);
        bgm.step++;
        bgm.next += pattern.stepDur;
      }
    }, 25);
    this.bgm = bgm;
  },

  stopBgm(fade = 0.25) {
    const bgm = this.bgm;
    if (!bgm) return;
    clearInterval(bgm.timer);
    const t = this.ctx.currentTime;
    bgm.out.gain.setValueAtTime(bgm.out.gain.value, t);
    bgm.out.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => bgm.out.disconnect(), (fade + 0.3) * 1000);
    this.bgm = null;
  },

  setEnabled(on) {
    this.enabled = on;
    Store.set('sound', on);
    if (!on) this.stopBgm(0.05);
  },
};

const BGM = {
  // 사다리: 통통 튀는 마림바 + 피치카토 베이스 (C장조, 경쾌하게 내려가는 느낌)
  ladder: (() => {
    const mel = ['E5', 'G5', 'C6', 'G5', 'A5', 'G5', 'E5', null,
                 'F5', 'A5', 'D6', 'A5', 'G5', null, 'B4', 'D5',
                 'E5', 'G5', 'C6', 'G5', 'A5', 'C6', 'E6', 'D6',
                 'C6', 'G5', 'E5', 'D5', 'C5', null, 'G4', null];
    const bass = ['C3', 'F3', 'D3', 'G3', 'C3', 'F3', 'G3', 'C3'];
    const fifth = ['G3', 'C4', 'A3', 'D4', 'G3', 'C4', 'D4', 'G3'];
    return {
      stepDur: 60 / 152 / 2, // 8분음표
      volume: 0.9,
      play(S, step, t, out) {
        const i = step % 32, grp = Math.floor(i / 4), k = i % 4;
        if (mel[i]) S.marimba(NOTE(mel[i]), t, out);
        if (k === 0) S.tone(NOTE(bass[grp]), t, 0.22, { type: 'triangle', vol: 0.28, out });
        if (k === 2) S.tone(NOTE(fifth[grp]), t, 0.18, { type: 'triangle', vol: 0.18, out });
        if (k % 2 === 1) S.noise(t, 0.04, { vol: 0.05, out });
        if (k === 0 && grp % 2 === 0) S.kick(t, out, 0.25);
      },
    };
  })(),

  // 룰렛: 두근두근 카지노 긴장감 (A단조 베이스 오스티나토 + 스네어 롤)
  roulette: (() => {
    const roots = ['A2', 'A2', 'F2', 'E2'];
    const riff = [0, null, 0, 12, 0, null, 0, 10, 0, null, 0, 12, 7, null, 5, 3];
    const stab = { 0: ['A4', 'C5', 'E5'], 2: ['F4', 'A4', 'C5'], 3: ['E4', 'G#4', 'B4'] };
    return {
      stepDur: 60 / 132 / 4, // 16분음표
      volume: 0.8,
      play(S, step, t, out) {
        const i = step % 16, bar = Math.floor(step / 16) % 4;
        const rootF = NOTE(roots[bar]);
        if (riff[i] !== null) {
          S.tone(rootF * Math.pow(2, riff[i] / 12), t, 0.12,
            { type: 'square', vol: 0.12, filter: 900, out });
        }
        if (i === 0 || i === 8) S.kick(t, out, 0.45);
        // 스네어 롤 (마디 후반으로 갈수록 커짐)
        S.noise(t, 0.05, { vol: 0.02 + (i / 16) * 0.05, type: 'bandpass', freq: 3000, out });
        if (i === 4 || i === 12) S.noise(t, 0.15, { vol: 0.12, type: 'bandpass', freq: 1800, out });
        // 코드 찌르기
        if (i === 0 && stab[bar]) {
          stab[bar].forEach((n) => S.tone(NOTE(n), t, 0.25, { type: 'sawtooth', vol: 0.05, filter: 1800, out }));
        }
      },
    };
  })(),
};

// ---------- 소리 켜기/끄기 버튼 (모든 페이지 공통) ----------
(() => {
  const btn = document.createElement('button');
  btn.className = 'sound-toggle';
  const label = () => { btn.textContent = Sound.enabled ? '🔊' : '🔇'; btn.title = Sound.enabled ? '소리 끄기' : '소리 켜기'; };
  label();
  btn.addEventListener('click', () => { Sound.setEnabled(!Sound.enabled); label(); if (Sound.enabled) Sound.tick(); });
  document.body.appendChild(btn);
})();
