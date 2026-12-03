// ===== 룰렛 (당첨자 지정 + 칸 무작위 배치) =====
const TAU = Math.PI * 2;
const state = {
  n: Math.min(MAX_PLAYERS, Store.get('count', 4)),
  names: Store.get('names', []),
  winner: '',      // 지정된 당첨자(참가자 인덱스, 문자열) 또는 '' = 랜덤
  order: [],       // order[칸] = 그 칸의 참가자
  angle: 0,        // 현재 회전각 (시계방향, 라디안)
  spinning: false,
  highlight: -1,   // 멈춘 뒤 강조할 칸
  sound: true,
};

// ---------- 설정 ----------
function renderSetup() {
  let n = parseInt($('count').value, 10) || 2;
  n = Math.max(2, Math.min(MAX_PLAYERS, n));
  $('count').value = n;
  state.n = n;
  Store.set('count', n);
  fitArray(state.names, n);

  const box = $('nameInputs');
  box.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const el = document.createElement('input');
    el.value = state.names[i];
    el.placeholder = `참가자 ${i + 1}`;
    el.addEventListener('input', () => {
      state.names[i] = el.value;
      const saved = Store.get('names', []);
      saved[i] = el.value;
      Store.set('names', saved);
      renderWinnerSelect();
    });
    box.appendChild(el);
  }
  renderWinnerSelect();
}

function renderWinnerSelect() {
  const sel = $('winnerSelect');
  if (+state.winner >= state.n) state.winner = '';
  sel.innerHTML = `<option value="">🎲 랜덤</option>` +
    state.names.map((_, i) => `<option value="${i}">${escapeHtml(nameOf(i))}</option>`).join('');
  sel.value = state.winner;
}

function nameOf(p) { return (state.names[p] || '').trim() || `참가자 ${p + 1}`; }

// ---------- 휠 그리기 ----------
const canvas = $('wheel');
const ctx = canvas.getContext('2d');
const DARKS = ['#7b1e2e', '#2f5d50', '#2c4a6e', '#8c4f7d', '#a0612b', '#5c4b8a'];
const LIGHTS = ['#f6ecd6', '#ead9b5'];

function sliceStyle(i) {
  const n = state.n;
  if (n % 2 === 1 && i === n - 1) return { fill: '#c08a2e', text: '#fffaf0' }; // 홀수일 때 마지막 칸
  if (i % 2 === 0) return { fill: DARKS[(i / 2) % DARKS.length], text: '#fffaf0' };
  return { fill: LIGHTS[((i - 1) / 2) % 2], text: '#5a1220' };
}

function draw() {
  const dpr = window.devicePixelRatio || 1;
  const size = canvas.clientWidth;
  if (canvas.width !== size * dpr) { canvas.width = size * dpr; canvas.height = size * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2, cy = size / 2;
  const R = size / 2 - 6;      // 바깥 테두리
  const r = R - 16;            // 칸 반지름
  const n = state.n, s = TAU / n;

  // 바깥 링
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU);
  ctx.fillStyle = '#5a1220'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#d4a24c'; ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.angle);

  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + i * s, a1 = a0 + s;
    const st = sliceStyle(i);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a0, a1); ctx.closePath();
    ctx.fillStyle = st.fill; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(90,18,32,.35)'; ctx.stroke();

    if (i === state.highlight) {
      ctx.fillStyle = 'rgba(241, 209, 138, .45)'; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#f1d18a'; ctx.stroke();
    }

    // 이름
    ctx.save();
    ctx.rotate(a0 + s / 2);
    ctx.fillStyle = st.text;
    const fs = Math.max(10, Math.min(22, r * 0.11, r * s * 0.3));
    ctx.font = `bold ${fs}px "Gowun Batang", serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    let label = nameOf(state.order[i]);
    const maxW = r * 0.62;
    while (ctx.measureText(label).width > maxW && label.length > 1) label = label.slice(0, -1);
    if (label !== nameOf(state.order[i])) label += '…';
    ctx.fillText(label, r - 14, 0);
    ctx.restore();
  }
  ctx.restore();

  // 테두리 장식 전구 (회전하지 않음)
  const bulbs = Math.max(16, n * 2);
  for (let k = 0; k < bulbs; k++) {
    const a = (k / bulbs) * TAU;
    const on = state.spinning ? (k + Math.floor(performance.now() / 120)) % 2 === 0 : true;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8), 3.2, 0, TAU);
    ctx.fillStyle = on ? '#f1d18a' : '#8a5a2e';
    ctx.fill();
  }
}

// 바늘(위쪽)이 가리키는 칸
const sliceAt = (angle) => Math.floor((((-angle) % TAU) + TAU) % TAU / (TAU / state.n));

// ---------- 회전 ----------
function spin() {
  if (state.spinning) return;
  const n = state.n, s = TAU / n;
  const winnerPlayer = state.winner === '' ? rand(n) : +state.winner;
  const slice = state.order.indexOf(winnerPlayer);

  // 바늘이 칸 안의 무작위 지점(가장자리 근처 포함)에 멈추도록 → 아슬아슬해 보이게
  const f = 0.1 + Math.random() * 0.8;
  const targetWheelAngle = (slice + f) * s;               // 바늘이 가리킬 휠 내부 각
  const base = ((-targetWheelAngle - state.angle) % TAU + TAU) % TAU;
  const extra = (5 + rand(3)) * TAU + base;               // 5~7바퀴 + 보정

  const start = state.angle;
  const duration = 5200 + rand(1800);
  const t0 = performance.now();
  let lastSlice = sliceAt(start);

  state.spinning = true;
  state.highlight = -1;
  Sound.startBgm('roulette');
  $('spinBtn').disabled = true;
  $('shuffleBtn').disabled = true;

  const ease = (t) => 1 - Math.pow(1 - t, 4);
  function frame(now) {
    const t = Math.min(1, (now - t0) / duration);
    state.angle = start + extra * ease(t);
    const cur = sliceAt(state.angle);
    if (cur !== lastSlice) { lastSlice = cur; kickPointer(); }
    draw();
    if (t < 1) requestAnimationFrame(frame);
    else finish(slice, winnerPlayer);
  }
  requestAnimationFrame(frame);
}

function finish(slice, winnerPlayer) {
  state.angle %= TAU;
  state.spinning = false;
  state.highlight = slice;
  Sound.stopBgm(0.3);
  draw();
  $('spinBtn').disabled = false;
  $('shuffleBtn').disabled = false;
  $('spinBtn').textContent = '다시';

  setTimeout(() => {
    showModal('🎉 당첨 🎉',
      `<p class="winner-name" style="--c:${COLORS[winnerPlayer % COLORS.length]}">${escapeHtml(nameOf(winnerPlayer))}</p>
       <p class="hint">축하합니다!</p>`);
  }, 600);
}

// 바늘 튕김 + 틱 소리
function kickPointer() {
  const p = $('pointer');
  p.classList.remove('kick'); void p.offsetWidth; p.classList.add('kick');
  Sound.tick();
}

// 칸 배치 섞기 (살짝 돌아가는 연출)
function reshuffle(animate = true) {
  state.order = shuffle([...Array(state.n).keys()]);
  state.highlight = -1;
  $('spinBtn').textContent = '돌리기';
  if (!animate) { draw(); return; }
  canvas.classList.remove('shuffling'); void canvas.offsetWidth; canvas.classList.add('shuffling');
  setTimeout(draw, 200); // 축소되는 순간 배치 교체
}

// ---------- 화면 전환 ----------
function startGame() {
  state.winner = FAIR ? '' : $('winnerSelect').value; // 진짜 랜덤 모드는 지정 무시
  state.angle = Math.random() * TAU;
  $('setup').classList.remove('active');
  $('game').classList.add('active');
  reshuffle(false);
}

$('count').value = state.n;
$('count').addEventListener('change', renderSetup);
$('winnerSelect').addEventListener('change', (e) => { state.winner = e.target.value; });
bindSecretToggle();
$('startBtn').addEventListener('click', startGame);
$('spinBtn').addEventListener('click', () => {
  if (state.highlight !== -1) { reshuffle(); setTimeout(spin, 450); } // 두 번째부터는 섞고 돌리기
  else spin();
});
$('shuffleBtn').addEventListener('click', () => reshuffle());
$('backBtn').addEventListener('click', () => {
  if (state.spinning) return;
  $('game').classList.remove('active');
  $('setup').classList.add('active');
  hideSecret();
});
window.addEventListener('resize', () => { if (state.order.length) draw(); });

renderSetup();
