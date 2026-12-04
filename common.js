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

// ---------- 사이트 / 시즌 테마 ----------
// 기본 테마는 크리스마스 에디션. 'classic' 이면 가랜드·눈·리본·시즌 문구만 빠지고 기본 디자인은 그대로.
// 미리보기: 주소 뒤에 ?theme=classic 또는 ?theme=christmas (설정은 저장됨)
const SITE = { name: 'MAISON DE JEU', defaultTheme: 'christmas', themes: ['christmas', 'classic'] };
const Theme = {
  get current() {
    const q = new URLSearchParams(location.search).get('theme');
    if (SITE.themes.includes(q)) Store.set('theme', q);
    const t = Store.get('theme', SITE.defaultTheme);
    return SITE.themes.includes(t) ? t : SITE.defaultTheme;
  },
};
document.documentElement.dataset.theme = Theme.current;

// ---------- 아이콘 ----------
const ICONS = {
  ladder: '<svg class="logo" viewBox="0 0 40 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M10 3 L7 45"/><path d="M30 3 L33 45"/><path d="M9.4 12 H30.6"/><path d="M8.8 21 H31.2"/><path d="M8.2 30 H31.8"/><path d="M7.6 39 H32.4"/></g></svg>',
  wheel: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="24" cy="26" r="19"/><path d="M24 7 V45 M5 26 H43 M10.6 12.6 L37.4 39.4 M37.4 12.6 L10.6 39.4" stroke-width="2"/></g><circle cx="24" cy="26" r="5" fill="currentColor"/><path d="M18 1 H30 L24 10 Z" fill="currentColor"/></svg>',
  ticket: '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><path d="M6 12 H42 V20 a4 4 0 0 0 0 8 V36 H6 V28 a4 4 0 0 0 0-8 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M30 13 V35" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/></svg>',
  // 클래식 라인 아이콘 (viewBox 64)
  chess: '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M17 57h31v-5H17z M20 50h25c-1.2-7.5-3.4-12 .3-18.6 2.6-4.6 3.4-10.4.2-15.8C42 10 35 6.8 28.6 7.6L26 3l-3 6.2-7.8 10.5c-2.6 3.5-3.4 6-1.3 8.2 1.5 1.5 3.8 1.6 6 .5l4.6-2.4c1.5-.7 2.7.4 2.2 2-1.3 4.8-6 8.6-7.4 14.2-.8 3-.8 5.3.7 7.8z"/><circle cx="25.5" cy="17.5" r="1.9" fill="#FFFAF0"/><path d="M33.5 11.5c5 2.6 8 7.6 7.2 13.8M37 33c-2 4.2-2.4 8.6-1.2 13" fill="none" stroke="#FFFAF0" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></svg>',
  omok: '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect x="7" y="7" width="50" height="50" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M7 19.5h50M7 32h50M7 44.5h50M19.5 7v50M32 7v50M44.5 7v50" stroke="currentColor" stroke-width="1.2" opacity=".55"/><circle cx="19.5" cy="32" r="6" fill="currentColor"/><circle cx="32" cy="19.5" r="6" fill="currentColor"/><circle cx="32" cy="44.5" r="6" fill="#FFFAF0" stroke="currentColor" stroke-width="2"/><circle cx="44.5" cy="32" r="6" fill="#FFFAF0" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="1.8" fill="currentColor"/></svg>',
  chain: '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6"><rect x="5" y="20" width="30" height="20" rx="10" transform="rotate(-20 20 30)"/><rect x="29" y="24" width="30" height="20" rx="10" transform="rotate(-20 44 34)"/></g><path d="M8 54h48" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".5"/><text x="13" y="17" font-family="Noto Serif KR, serif" font-size="11" font-weight="700" fill="currentColor">가</text><text x="44" y="62" font-family="Noto Serif KR, serif" font-size="11" font-weight="700" fill="currentColor">나</text></svg>',
  chosung: '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect x="5" y="12" width="25" height="30" rx="3" fill="#FFFAF0" stroke="currentColor" stroke-width="2.2"/><rect x="34" y="12" width="25" height="30" rx="3" fill="#FFFAF0" stroke="currentColor" stroke-width="2.2"/><path d="M11 20h13v15M40 20v15h13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 50h40M18 55h28" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".5"/></svg>',
  mine: '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l5.6 5.6M43.4 43.4L49 49M49 15l-5.6 5.6M20.6 43.4L15 49"/></g><circle cx="32" cy="32" r="15" fill="currentColor"/><circle cx="26.5" cy="26.5" r="4" fill="#FFFAF0" opacity=".75"/><rect x="6" y="6" width="52" height="52" rx="4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 4" opacity=".45"/></svg>',
  cards: '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><g fill="#FFFAF0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="20" y="9" width="24" height="36" rx="3" transform="rotate(-22 32 56)"/><rect x="20" y="9" width="24" height="36" rx="3" transform="rotate(22 32 56)"/><rect x="20" y="7" width="24" height="38" rx="3"/></g><path d="M32 15.5l6.2 10.5L32 36.5 25.8 26z" fill="currentColor"/><path d="M24.5 10.5l1.6 2.6-1.6 2.6-1.6-2.6zM39.5 36.5l1.6 2.6-1.6 2.6-1.6-2.6z" fill="currentColor"/><path d="M13.4 16.2c1.5-1.3 3.4.3 2.2 2l-2.7 3.2-1.3-3.9c-.5-1.9 1.3-2.6 1.8-1.3z" fill="currentColor" opacity=".8"/><path d="M50.6 16.4l2.6 3.4-3.6 1.6z" fill="currentColor" opacity=".8"/></svg>',
  holly: '<svg viewBox="0 0 96 48" aria-hidden="true"><path d="M48 26C40 18 30 15 14 18c3 2 2.5 4.6-1 6.4 4 .8 5 3.2 3.2 5.8 4.6-.6 6.8 1.2 6.6 4.2C32 35 41 32 48 26z" fill="#254936"/><path d="M48 26C56 18 66 15 82 18c-3 2-2.5 4.6 1 6.4-4 .8-5 3.2-3.2 5.8-4.6-.6-6.8 1.2-6.6 4.2C64 35 55 32 48 26z" fill="#18392E"/><path d="M48 26C38 22 26 21 17 22M48 26c10-4 22-5 31-4" stroke="#B49A60" stroke-width=".8" fill="none" opacity=".7"/><circle cx="43" cy="24" r="5" fill="#801C32"/><circle cx="53" cy="24" r="5" fill="#801C32"/><circle cx="48" cy="17" r="5" fill="#9b2a42"/><circle cx="41.6" cy="22.4" r="1.3" fill="#FFFAF0" opacity=".6"/><circle cx="51.6" cy="22.4" r="1.3" fill="#FFFAF0" opacity=".6"/><circle cx="46.6" cy="15.4" r="1.3" fill="#FFFAF0" opacity=".6"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.9 7.4.3-5.8 4.6 2 7.2L12 16.9 5.8 21l2-7.2L2 9.2l7.4-.3z" fill="currentColor"/></svg>',
  flake: '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 4L12 6l2.5-2M9.5 20l2.5-2 2.5 2M4 10.5l3 .2 1-2.8M20 13.5l-3-.2-1 2.8M4 13.5l3-.2 1 2.8M20 10.5l-3 .2-1-2.8"/></g></svg>',
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7M5.5 9.5V20h5v-6h3v6h5V9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  speaker: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path class="wave" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path class="mute" d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',};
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
    this.duckMusic(true);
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
    this.duckMusic(false);
  },

  setEnabled(on) {
    this.enabled = on;
    Store.set('sound', on);
    if (!on) this.stopBgm(0.05);
  },

  // ---------- 사이트 배경음악 (기본 꺼짐, 설정은 페이지 이동 후에도 유지) ----------
  // 오르골 느낌의 「고요한 밤」(F. X. Gruber, 1818 · 퍼블릭 도메인)
  music: Store.get('music', false),
  musicLoop: null,

  setMusic(on) {
    this.music = on;
    Store.set('music', on);
    if (on) this.startMusic(); else this.stopMusic();
  },

  startMusic() {
    if (this.musicLoop || !this.music || !this.init()) return;
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0, this.ctx.currentTime);
    out.gain.linearRampToValueAtTime(this.bgm ? 0.05 : 0.5, this.ctx.currentTime + 1.5);
    out.connect(this.ctx.destination);
    const BEAT = 0.5;
    const events = AMBIENT_SCORE;
    const loopLen = AMBIENT_LEN * BEAT;
    const loop = { out, start: this.ctx.currentTime + 0.3, idx: 0, cycle: 0 };
    loop.timer = setInterval(() => {
      const horizon = this.ctx.currentTime + 0.4;
      for (;;) {
        const ev = events[loop.idx];
        const t = loop.start + loop.cycle * loopLen + ev.t * BEAT;
        if (t > horizon) break;
        if (t > this.ctx.currentTime - 0.05) {
          const f = NOTE(ev.n), d = ev.d * BEAT;
          if (ev.bass) {
            this.tone(f, t, d * 0.95, { type: 'triangle', vol: 0.05, attack: 0.05, out });
          } else {
            this.tone(f, t, Math.max(0.6, d * 1.4), { type: 'sine', vol: 0.09, out });       // 오르골 몸통
            this.tone(f * 2, t, 0.35, { type: 'sine', vol: 0.025, out });                   // 맑은 배음
          }
        }
        loop.idx++;
        if (loop.idx >= events.length) { loop.idx = 0; loop.cycle++; }
      }
    }, 100);
    this.musicLoop = loop;
  },

  stopMusic() {
    const loop = this.musicLoop;
    if (!loop) return;
    clearInterval(loop.timer);
    const t = this.ctx.currentTime;
    loop.out.gain.setValueAtTime(loop.out.gain.value, t);
    loop.out.gain.linearRampToValueAtTime(0, t + 0.6);
    setTimeout(() => loop.out.disconnect(), 1000);
    this.musicLoop = null;
  },

  // 게임 배경음이 나올 때는 사이트 음악을 줄임
  duckMusic(down) {
    const loop = this.musicLoop;
    if (!loop) return;
    const t = this.ctx.currentTime;
    loop.out.gain.cancelScheduledValues(t);
    loop.out.gain.setValueAtTime(loop.out.gain.value, t);
    loop.out.gain.linearRampToValueAtTime(down ? 0.05 : 0.5, t + 0.5);
  },
};

// 「고요한 밤」 멜로디 (박 단위: t 시작, d 길이) + 마디마다 낮은 음
const AMBIENT_SCORE = (() => {
  const mel = [
    ['G4', 1.5], ['A4', .5], ['G4', 1], ['E4', 3], ['G4', 1.5], ['A4', .5], ['G4', 1], ['E4', 3],
    ['D5', 2], ['D5', 1], ['B4', 3], ['C5', 2], ['C5', 1], ['G4', 3],
    ['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', .5], ['A4', 1], ['G4', 1.5], ['A4', .5], ['G4', 1], ['E4', 3],
    ['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', .5], ['A4', 1], ['G4', 1.5], ['A4', .5], ['G4', 1], ['E4', 3],
    ['D5', 2], ['D5', 1], ['F5', 1.5], ['D5', .5], ['B4', 1], ['C5', 3], ['E5', 3],
    ['C5', 1], ['G4', 1], ['E4', 1], ['G4', 1.5], ['F4', .5], ['D4', 1], ['C4', 6],
  ];
  const roots = ['C3', 'C3', 'C3', 'C3', 'G2', 'G2', 'C3', 'C3', 'F2', 'F2', 'C3', 'C3',
                 'F2', 'F2', 'C3', 'C3', 'G2', 'G2', 'C3', 'C3', 'C3', 'G2', 'C3', 'C3'];
  const ev = [];
  let t = 0;
  for (const [n, d] of mel) { ev.push({ t, n, d }); t += d; }
  roots.forEach((n, i) => ev.push({ t: i * 3, n, d: 3, bass: true }));
  return ev.sort((a, b) => a.t - b.t);
})();
const AMBIENT_LEN = 24 * 3 + 3; // 24마디 + 쉼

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

// ===================================================================
// 사이트 셸: 상단 바 · 소리/장식 설정 · 크리스마스 장식(가랜드, 눈)
// ===================================================================
const PAGE = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
const PAGE_EN = {
  draw: 'THE FATE ROOM', games: 'THE PLAY ROOM', ladder: 'LADDER', roulette: 'ROULETTE',
  chess: 'CHESS', omok: 'GOMOKU', wordchain: 'WORD CHAIN', chosung: 'INITIAL QUIZ',
};
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 크리스마스 장식 ----------
const Decor = {
  garland: null, snow: null, resizeTimer: null,

  mount() {
    if (this.garland) return;
    const g = document.createElement('div');
    g.className = `season-garland ${PAGE === 'index' ? 'big' : 'slim'}`;
    g.setAttribute('aria-hidden', 'true');
    document.body.prepend(g);
    this.garland = g;
    this.drawGarland();
    this.onResize = () => { clearTimeout(this.resizeTimer); this.resizeTimer = setTimeout(() => this.drawGarland(), 200); };
    window.addEventListener('resize', this.onResize);
    Snow.start();
  },

  unmount() {
    this.garland?.remove();
    this.garland = null;
    document.documentElement.style.setProperty('--garland-h', '0px');
    window.removeEventListener('resize', this.onResize);
    Snow.stop();
  },

  // 화면 너비에 맞춰 소나무 가랜드 + 버건디 리본 + 호랑가시 열매를 SVG로 생성
  drawGarland() {
    const w = Math.max(320, document.documentElement.clientWidth);
    const scale = PAGE === 'index' ? Math.min(1, Math.max(0.62, w / 1300)) : Math.min(0.7, Math.max(0.5, w / 1800));
    const W = w / scale, H = 120;
    let seed = 20261225;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const swags = Math.max(2, Math.round(W / 420));
    const seg = W / swags, top = 16, sag = 44;
    const yAt = (x) => top + sag * Math.sin(Math.PI * (((x % seg) + seg) % seg) / seg);

    const paths = ['', '', ''];
    for (let x = -12; x <= W + 12; x += 2.4) {
      const y = yAt(x);
      for (let k = 0; k < 3; k++) {
        const a = rnd() * Math.PI * 2, len = 7 + rnd() * 10;
        const ox = (rnd() - 0.5) * 9, oy = (rnd() - 0.5) * 12;
        paths[rnd() < 0.42 ? 0 : rnd() < 0.75 ? 1 : 2] +=
          `M${(x + ox).toFixed(1)} ${(y + oy).toFixed(1)}l${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len * 0.7).toFixed(1)}`;
      }
    }
    // 열매와 금빛 장식
    let deco = '';
    for (let x = seg * 0.25; x < W; x += seg / 4) {
      const lx = x % seg;
      if (lx < seg * 0.12 || lx > seg * 0.88) continue;
      const y = yAt(x) + 4;
      if (Math.round(x / (seg / 4)) % 2) {
        deco += `<circle cx="${x - 4}" cy="${y}" r="3.6" fill="#801C32"/><circle cx="${x + 4}" cy="${y + 1}" r="3.6" fill="#801C32"/><circle cx="${x}" cy="${y - 5}" r="3.6" fill="#9b2a42"/><circle cx="${x - 5}" cy="${y - 1.2}" r="1" fill="#FFFAF0" opacity=".6"/>`;
      } else {
        deco += `<line x1="${x}" y1="${y - 6}" x2="${x}" y2="${y + 6}" stroke="#B49A60" stroke-width="1"/><circle cx="${x}" cy="${y + 12}" r="5.5" fill="#B49A60"/><circle cx="${x - 1.8}" cy="${y + 10}" r="1.6" fill="#FFFAF0" opacity=".55"/>`;
      }
    }
    // 고리 위치마다 리본
    let bows = '';
    for (let i = 0; i <= swags; i++) {
      const x = i * seg;
      bows += `<g transform="translate(${x.toFixed(1)} ${top + 2})">
        <path d="M-3 4 L-13 44 L-8 40 L-4 46 Z M3 4 L13 44 L8 40 L4 46 Z" fill="#6a1528"/>
        <path d="M0 0 C-10 -14 -30 -12 -26 0 C-23 9 -9 6 0 0Z M0 0 C10 -14 30 -12 26 0 C23 9 9 6 0 0Z" fill="#801C32" stroke="#5c1222" stroke-width="1"/>
        <path d="M-4 -1 C-12 -8 -22 -7 -21 -1 M4 -1 C12 -8 22 -7 21 -1" fill="none" stroke="#a8384f" stroke-width="1.2" opacity=".8"/>
        <rect x="-5" y="-5" width="10" height="10" rx="3" fill="#6a1528"/></g>`;
    }
    this.garland.innerHTML = `<svg viewBox="0 0 ${W.toFixed(0)} ${H}" preserveAspectRatio="xMidYMin meet" width="100%" height="${(H * scale).toFixed(0)}">
      <path d="M0 3H${W.toFixed(0)}" stroke="#B49A60" stroke-width="1.2" opacity=".6"/>
      <g stroke-linecap="round" fill="none">
        <path d="${paths[0]}" stroke="#18392E" stroke-width="2.1"/>
        <path d="${paths[1]}" stroke="#254936" stroke-width="2"/>
        <path d="${paths[2]}" stroke="#3d6b50" stroke-width="1.6"/>
      </g>${deco}${bows}</svg>`;
    document.documentElement.style.setProperty('--garland-h', `${(H * scale).toFixed(0)}px`);
  },
};

// ---------- 눈송이 (배경 레이어, 클릭 방해 없음) ----------
const Snow = {
  canvas: null, flakes: [], raf: null,

  start() {
    if (this.canvas || reduceMotion()) return;
    const c = document.createElement('canvas');
    c.className = 'snow-layer';
    c.setAttribute('aria-hidden', 'true');
    document.body.prepend(c);
    this.canvas = c;
    this.ctx = c.getContext('2d');
    this.resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = innerWidth * dpr; c.height = innerHeight * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    this.resize();
    window.addEventListener('resize', this.resize);
    const count = innerWidth < 700 ? 26 : PAGE === 'index' ? 70 : 45;
    this.flakes = Array.from({ length: count }, () => this.make(true));
    this.visibility = () => { if (document.hidden) this.pause(); else this.loop(); };
    document.addEventListener('visibilitychange', this.visibility);
    this.loop();
  },

  make(anywhere) {
    const r = 1 + Math.random() * 3.2;
    return {
      x: Math.random() * innerWidth,
      y: anywhere ? Math.random() * innerHeight : -10,
      r, vy: 0.18 + r * 0.12 + Math.random() * 0.2,
      sway: 0.3 + Math.random() * 0.9, phase: Math.random() * Math.PI * 2,
      a: 0.25 + Math.random() * 0.5, crystal: r > 2.8,
    };
  },

  loop() {
    if (!this.canvas || this.raf) return;
    const step = () => {
      const { ctx } = this;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const f of this.flakes) {
        f.phase += 0.01;
        f.y += f.vy;
        f.x += Math.sin(f.phase) * f.sway * 0.3;
        if (f.y > innerHeight + 10) Object.assign(f, this.make(false));
        ctx.globalAlpha = f.a;
        if (f.crystal) {
          ctx.strokeStyle = '#B49A60';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const ang = (Math.PI / 3) * k + f.phase * 0.3;
            ctx.moveTo(f.x - Math.cos(ang) * f.r * 1.6, f.y - Math.sin(ang) * f.r * 1.6);
            ctx.lineTo(f.x + Math.cos(ang) * f.r * 1.6, f.y + Math.sin(ang) * f.r * 1.6);
          }
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(128, 110, 88, .35)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  },

  pause() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; },

  stop() {
    this.pause();
    this.canvas?.remove();
    this.canvas = null;
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.visibility);
  },
};

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  Store.set('theme', t);
  if (t === 'christmas') Decor.mount(); else Decor.unmount();
}

// ---------- 상단 바 + 소리/장식 설정 ----------
(function setupShell() {
  // 하위 페이지: [← 상위 메뉴] [⌂ 메인]  ·  MAISON DE JEU  ·  [소리]
  let right = null;
  if (PAGE !== 'index') {
    const header = document.createElement('header');
    header.className = 'site-header';
    header.innerHTML = `<nav class="nav-left" aria-label="페이지 이동"></nav>
      <a class="brand" href="index.html" title="메인 화면으로">${SITE.name}</a>
      <div class="nav-right"></div>`;
    const left = header.querySelector('.nav-left');
    const back = document.querySelector('.back-link');
    if (back) left.appendChild(back);
    left.insertAdjacentHTML('beforeend', `<a class="home-link" href="index.html">${ICONS.home}<span>메인</span></a>`);
    document.body.prepend(header);
    right = header.querySelector('.nav-right');
  }

  // 게임 제목 위 영문 이름
  const en = PAGE_EN[PAGE];
  if (en) document.querySelectorAll('.screen h1').forEach((h) => h.insertAdjacentHTML('afterbegin', `<span class="h1-en">${en}</span>`));

  // 소리 · 장식 설정
  const ctl = document.createElement('div');
  ctl.className = 'sound-ctl';
  ctl.innerHTML = `<button class="sound-toggle" type="button" aria-haspopup="true" aria-expanded="false" aria-label="소리 및 장식 설정">${ICONS.speaker}</button>
    <div class="sound-panel" role="group" aria-label="소리 및 장식 설정" hidden>
      <p class="panel-title">Settings</p>
      <label class="switch"><input type="checkbox" data-k="sfx"><span class="track"></span><span>효과음</span></label>
      <label class="switch"><input type="checkbox" data-k="music"><span class="track"></span><span>배경음악 <small>고요한 밤 · 오르골</small></span></label>
      <label class="switch"><input type="checkbox" data-k="season"><span class="track"></span><span>크리스마스 장식</span></label>
    </div>`;
  (right || document.body).appendChild(ctl);
  if (!right) ctl.classList.add('floating');

  const btn = ctl.querySelector('.sound-toggle');
  const panel = ctl.querySelector('.sound-panel');
  const boxes = Object.fromEntries([...ctl.querySelectorAll('input')].map((i) => [i.dataset.k, i]));
  const sync = () => {
    boxes.sfx.checked = Sound.enabled;
    boxes.music.checked = Sound.music;
    boxes.season.checked = document.documentElement.dataset.theme === 'christmas';
    btn.classList.toggle('muted', !Sound.enabled && !Sound.music);
  };
  sync();

  const open = (on) => { panel.hidden = !on; btn.setAttribute('aria-expanded', String(on)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); open(panel.hidden); });
  document.addEventListener('click', (e) => { if (!ctl.contains(e.target)) open(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { open(false); btn.focus(); } });

  boxes.sfx.addEventListener('change', () => { Sound.setEnabled(boxes.sfx.checked); if (Sound.enabled) Sound.tick(); sync(); });
  boxes.music.addEventListener('change', () => { Sound.setMusic(boxes.music.checked); sync(); });
  boxes.season.addEventListener('change', () => { applyTheme(boxes.season.checked ? 'christmas' : 'classic'); sync(); });

  // 배경음악이 켜져 있으면 첫 클릭/키 입력 때 시작 (브라우저 자동재생 정책)
  if (Sound.music) {
    const kick = () => { Sound.startMusic(); window.removeEventListener('pointerdown', kick); window.removeEventListener('keydown', kick); };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);
  }

  if (document.documentElement.dataset.theme === 'christmas') Decor.mount();
})();
