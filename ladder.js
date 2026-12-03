// ===== 사다리 타기 (결과 지정 + 자리 무작위) =====
const state = {
  n: Store.get('count', 4),
  names: Store.get('names', []),
  results: Store.get('ladderResults', []),
  assign: [],     // assign[참가자] = 결과 인덱스(문자열) 또는 '' (랜덤)
  target: [],     // target[참가자] = 도착할 결과 열
  colPlayer: [],  // colPlayer[열] = 그 열에 선 참가자
  rungs: [],      // { gap, y }
  paths: [],      // paths[열] = 그 열에서 출발하는 경로
};

// ---------- 설정 화면 ----------
function renderSetup() {
  const n = clampCount();
  fitArray(state.names, n); fitArray(state.results, n); fitArray(state.assign, n);
  $('nameInputs').innerHTML = '';
  $('resultInputs').innerHTML = '';
  for (let i = 0; i < n; i++) {
    $('nameInputs').appendChild(makeInput(state.names, i, `참가자 ${i + 1}`, 'names'));
    $('resultInputs').appendChild(makeInput(state.results, i, i === 0 ? '당첨' : '꽝', 'ladderResults'));
  }
  renderAssign();
}

function makeInput(arr, i, placeholder, key) {
  const el = document.createElement('input');
  el.value = arr[i];
  el.placeholder = placeholder;
  el.addEventListener('input', () => { arr[i] = el.value; saveShared(key, arr); renderAssign(); });
  return el;
}

// 공유 이름 목록은 다른 게임 인원수와 다를 수 있으므로 앞부분만 덮어쓰기
function saveShared(key, arr) {
  const saved = Store.get(key, []);
  arr.forEach((v, i) => { saved[i] = v; });
  Store.set(key, saved);
}

function renderAssign() {
  const box = $('assignInputs');
  box.innerHTML = '';
  for (let p = 0; p < state.n; p++) {
    const wrap = document.createElement('div');
    wrap.className = 'assign';
    const label = document.createElement('span');
    label.textContent = nameOf(p);
    const sel = document.createElement('select');
    sel.innerHTML = `<option value="">🎲 랜덤</option>` +
      state.results.map((_, r) => `<option value="${r}">${escapeHtml(resultOf(r))}</option>`).join('');
    sel.value = state.assign[p];
    sel.addEventListener('change', () => { state.assign[p] = sel.value; validateAssign(); });
    wrap.append(label, '→', sel);
    box.appendChild(wrap);
  }
  validateAssign();
}

function validateAssign() {
  const used = state.assign.filter((v) => v !== '');
  const dup = used.length !== new Set(used).size;
  $('assignError').textContent = dup ? '같은 결과가 두 명 이상에게 지정되었습니다.' : '';
  return !dup;
}

function clampCount() {
  let n = parseInt($('count').value, 10) || 2;
  n = Math.max(2, Math.min(MAX_PLAYERS, n));
  $('count').value = n;
  state.n = n;
  Store.set('count', n);
  return n;
}
function nameOf(p) { return (state.names[p] || '').trim() || `참가자 ${p + 1}`; }
function resultOf(r) { return (state.results[r] || '').trim() || (r === 0 ? '당첨' : '꽝'); }

function buildTarget() {
  const n = state.n;
  const target = state.assign.map((v) => (FAIR || v === '' ? -1 : +v)); // 진짜 랜덤 모드는 지정 무시
  const free = shuffle([...Array(n).keys()].filter((r) => !target.includes(r)));
  return target.map((t) => (t === -1 ? free.pop() : t));
}

// ---------- 사다리 생성 ----------
// want[출발열] = 도착열 이 되도록 가로줄을 만든다.
// 1) 위쪽 랜덤 가로줄  2) 아래쪽 홀짝 정렬로 목표에 맞춤  3) 서로 상쇄되는 가짜 가로줄 추가
function buildLadder(n, want) {
  const arr = [...Array(n).keys()]; // arr[열] = 현재 그 열에 있는 출발 번호
  const rows = [];
  const apply = (row) => row.forEach((g) => { [arr[g], arr[g + 1]] = [arr[g + 1], arr[g]]; });

  const randomRows = Math.min(n, 10) + 3 + rand(4);
  for (let k = 0; k < randomRows; k++) {
    const row = [];
    for (let g = 0; g < n - 1; g++) {
      if (row.includes(g - 1)) continue;
      if (Math.random() < 0.4) row.push(g);
    }
    rows.push(row); apply(row);
  }

  const sorted = () => arr.every((s, c) => want[s] === c);
  let phase = rand(2), guard = 0;
  while (!sorted() && guard++ < 4 * n) {
    const row = [];
    for (let g = phase % 2; g < n - 1; g += 2) {
      if (want[arr[g]] > want[arr[g + 1]]) row.push(g);
    }
    if (row.length) { rows.push(row); apply(row); }
    phase++;
  }

  const tryDecoy = (g) => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const a = rand(rows.length);
      const b = a + 2 + rand(4);
      if (b >= rows.length) continue;
      let ok = true;
      for (let k = a; k <= b && ok; k++) {
        if (rows[k].some((x) => Math.abs(x - g) <= 1)) ok = false;
      }
      if (ok) { rows[a].push(g); rows[b].push(g); return true; }
    }
    return false;
  };
  const decoys = 1 + rand(n);
  for (let d = 0; d < decoys; d++) tryDecoy(rand(n - 1));
  for (let g = 0; g < n - 1; g++) {
    if (!rows.some((r) => r.includes(g)) && !tryDecoy(g)) {
      rows.splice(rand(rows.length + 1), 0, [g], [], [g]);
    }
  }

  const R = rows.length;
  const rungs = [];
  rows.forEach((row, k) => row.forEach((g) => {
    const jitter = (Math.random() - 0.5) * 0.6;
    rungs.push({ gap: g, y: (k + 0.5 + jitter) / R });
  }));
  rungs.sort((a, b) => a.y - b.y);
  return rungs;
}

function tracePath(start, rungs) {
  let col = start;
  const pts = [{ c: col, y: 0 }];
  for (const r of rungs) {
    if (r.gap === col || r.gap === col - 1) {
      pts.push({ c: col, y: r.y });
      col = r.gap === col ? col + 1 : col - 1;
      pts.push({ c: col, y: r.y });
    }
  }
  pts.push({ c: col, y: 1 });
  return { pts, end: col };
}

// ---------- 게임 화면 ----------
function startGame() {
  if (!validateAssign()) { $('secretBody').classList.remove('hidden'); return; }
  state.target = buildTarget();
  generate();
  $('setup').classList.remove('active');
  $('game').classList.add('active');
  draw();
}

function generate() {
  const n = state.n;
  state.colPlayer = shuffle([...Array(n).keys()]);           // 자리 무작위 배치
  const want = state.colPlayer.map((p) => state.target[p]);   // 열 기준 목표
  let rungs;
  for (let t = 0; t < 20; t++) {
    rungs = buildLadder(n, want);
    if (want.every((w, c) => tracePath(c, rungs).end === w)) break;
  }
  state.rungs = rungs;
  state.paths = want.map((_, c) => ({ ...tracePath(c, rungs), progress: 0, running: false, done: false }));
  buildLabels();
  $('tableBtn').classList.add('hidden');
}

const colorOfCol = (c) => COLORS[state.colPlayer[c]];

function buildLabels() {
  const n = state.n;
  // 인원이 많으면 보드를 넓히고(가로 스크롤) 사다리를 길게
  $('boardInner').style.minWidth = `${n * 58}px`;
  $('board').classList.toggle('many', n > 10);
  canvas.style.height = `${420 + Math.max(0, n - 8) * 25}px`;
  const cols = `repeat(${n}, 1fr)`;
  const top = $('topRow'), bottom = $('bottomRow');
  top.style.gridTemplateColumns = cols;
  bottom.style.gridTemplateColumns = cols;
  top.innerHTML = ''; bottom.innerHTML = '';
  for (let c = 0; c < n; c++) {
    const b = document.createElement('button');
    b.className = 'name-btn';
    b.style.setProperty('--c', colorOfCol(c));
    b.textContent = nameOf(state.colPlayer[c]);
    b.addEventListener('click', () => run(c));
    top.appendChild(b);

    const r = document.createElement('div');
    r.className = 'result';
    r.textContent = '?';
    bottom.appendChild(r);
  }
}

const canvas = $('ladder');
const ctx = canvas.getContext('2d');
const PAD = 8;

function geometry() {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h, x: (c) => ((c + 0.5) * w) / state.n, y: (t) => PAD + t * (h - 2 * PAD) };
}

function toPx(G, pts) { return pts.map((q) => ({ x: G.x(q.c), y: G.y(q.y) })); }
function pathLength(pts) {
  let L = 0;
  for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
  return L;
}

function draw() {
  const G = geometry();
  ctx.clearRect(0, 0, G.w, G.h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = 'rgba(59, 42, 34, .55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let c = 0; c < state.n; c++) { ctx.moveTo(G.x(c), G.y(0)); ctx.lineTo(G.x(c), G.y(1)); }
  for (const r of state.rungs) { ctx.moveTo(G.x(r.gap), G.y(r.y)); ctx.lineTo(G.x(r.gap + 1), G.y(r.y)); }
  ctx.stroke();

  state.paths.forEach((p, c) => {
    if (p.progress <= 0) return;
    const pts = toPx(G, p.pts);
    let remain = p.progress * pathLength(pts);
    ctx.strokeStyle = colorOfCol(c);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    let head = pts[0];
    for (let k = 1; k < pts.length && remain > 0; k++) {
      const a = pts[k - 1], b = pts[k];
      const seg = Math.hypot(b.x - a.x, b.y - a.y);
      const t = Math.min(1, remain / (seg || 1));
      head = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      ctx.lineTo(head.x, head.y);
      remain -= seg;
    }
    ctx.stroke();
    if (!p.done) {
      ctx.fillStyle = colorOfCol(c);
      ctx.beginPath(); ctx.arc(head.x, head.y, 9, 0, Math.PI * 2); ctx.fill();
    }
  });
}

const SPEED = 450; // px/s
let animating = false, last = 0;

function run(c) {
  const p = state.paths[c];
  if (p.running || p.done) return;
  p.running = true;
  Sound.startBgm('ladder');
  if (!animating) { animating = true; requestAnimationFrame(tick); }
}

function tick(now) {
  const dt = last ? (now - last) / 1000 : 0;
  last = now;
  const G = geometry();
  let any = false;
  state.paths.forEach((p, c) => {
    if (!p.running) return;
    p.progress = Math.min(1, p.progress + (SPEED * dt) / pathLength(toPx(G, p.pts)));
    if (p.progress >= 1) { p.running = false; p.done = true; reveal(c); }
    else any = true;
  });
  draw();
  if (any) requestAnimationFrame(tick);
  else {
    animating = false; last = 0;
    // "전체 결과 보기" 중 다음 사람 출발 대기 시간에는 음악을 끊지 않음
    setTimeout(() => { if (!animating) Sound.stopBgm(); }, 400);
  }
}

function reveal(c) {
  const end = state.paths[c].end;
  const cell = $('bottomRow').children[end];
  cell.textContent = resultOf(end);
  cell.style.setProperty('--c', colorOfCol(c));
  cell.classList.add('open');
  $('topRow').children[c].classList.add('done');

  if (state.paths.every((p) => p.done)) {
    setTimeout(() => { showResults(); $('tableBtn').classList.remove('hidden'); }, 700);
  }
}

function showResults() {
  const rows = state.colPlayer.map((p, c) => {
    const color = COLORS[p];
    return `<tr style="animation-delay:${0.15 + c * 0.12}s">
      <td><span class="dot" style="--c:${color}"></span>${escapeHtml(nameOf(p))}</td>
      <td style="color:${color}">${escapeHtml(resultOf(state.paths[c].end))}</td></tr>`;
  }).join('');
  showModal('🎉 결과 발표 🎉',
    `<table id="resultTable"><thead><tr><th>참가자</th><th>결과</th></tr></thead><tbody>${rows}</tbody></table>`);
}

function runAll() {
  let k = 0;
  state.paths.forEach((p, c) => {
    if (!p.done && !p.running) setTimeout(() => run(c), k++ * 350);
  });
}

// ---------- 이벤트 ----------
$('count').value = state.n;
$('count').addEventListener('change', renderSetup);
bindSecretToggle();
$('startBtn').addEventListener('click', startGame);
$('allBtn').addEventListener('click', runAll);
$('reshuffleBtn').addEventListener('click', () => { Sound.stopBgm(); generate(); draw(); });
$('tableBtn').addEventListener('click', showResults);
$('backBtn').addEventListener('click', () => {
  Sound.stopBgm();
  $('game').classList.remove('active');
  $('setup').classList.add('active');
  hideSecret();
});
window.addEventListener('resize', () => { if (state.rungs.length) draw(); });

renderSetup();
