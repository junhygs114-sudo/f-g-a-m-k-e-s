// ===== 오목 (15x15, 2인 대전 / 컴퓨터 대전) =====
const N = 15;
const BLACK = 1, WHITE = 2;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const STONE_NAME = { 1: '흑', 2: '백' };

const state = {
  mode: 'ai',
  human: BLACK,
  level: 'normal',
  board: [],     // board[y][x] = 0 | 1 | 2
  turn: BLACK,
  history: [],   // [{x, y, c}]
  over: false,
  winLine: null, // [x1, y1, x2, y2]
  hover: null,
  thinking: false,
};

// ---------- 설정 ----------
bindSeg('modeSeg', (v) => $('aiOpts').classList.toggle('hidden', v !== 'ai'));
bindSeg('colorSeg');
bindSeg('levelSeg');

function startGame() {
  state.mode = segValue('modeSeg');
  const c = segValue('colorSeg');
  state.human = c === 'r' ? 1 + rand(2) : +c;
  state.level = segValue('levelSeg');
  $('setup').classList.remove('active');
  $('game').classList.add('active');
  newGame();
}

function newGame() {
  state.board = Array.from({ length: N }, () => Array(N).fill(0));
  state.turn = BLACK;
  state.history = [];
  state.over = false;
  state.winLine = null;
  state.thinking = false;
  const lv = { easy: '쉬움', normal: '보통', hard: '어려움' }[state.level];
  $('matchInfo').textContent = state.mode === 'ai'
    ? `나: ${STONE_NAME[state.human]} · 컴퓨터: ${STONE_NAME[3 - state.human]} (${lv})`
    : '흑과 백이 번갈아 둡니다.';
  draw();
  updateStatus();
  maybeAi();
}

const isAiTurn = () => state.mode === 'ai' && state.turn !== state.human && !state.over;

function updateStatus() {
  const s = $('status');
  s.classList.remove('thinking');
  if (state.over) return;
  const dot = `<span class="dot ${state.turn === BLACK ? 'b' : 'w'}"></span>`;
  if (state.mode === 'ai') {
    if (isAiTurn()) { s.innerHTML = `${dot}컴퓨터 생각 중`; s.classList.add('thinking'); }
    else s.innerHTML = `${dot}내 차례`;
  } else {
    s.innerHTML = `${dot}${STONE_NAME[state.turn]} 차례`;
  }
  $('undoBtn').disabled = state.history.length === 0;
}

// ---------- 그리기 ----------
const canvas = $('omokBoard');
const ctx = canvas.getContext('2d');

function geom() {
  const dpr = window.devicePixelRatio || 1;
  const size = canvas.clientWidth;
  if (canvas.width !== Math.round(size * dpr)) { canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cell = size / (N + 1);
  return { size, cell, px: (i) => cell * (i + 1) };
}

function draw() {
  const G = geom();
  const { size, cell, px } = G;

  // 나무 판
  const wood = ctx.createLinearGradient(0, 0, size, size);
  wood.addColorStop(0, '#ecd09a');
  wood.addColorStop(0.5, '#e2c086');
  wood.addColorStop(1, '#d9b375');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, size, size);
  // 나뭇결
  ctx.strokeStyle = 'rgba(140, 90, 40, .07)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 14; k++) {
    ctx.beginPath();
    const y0 = (k / 14) * size;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(size * 0.3, y0 + 12, size * 0.6, y0 - 10, size, y0 + 6);
    ctx.stroke();
  }

  // 격자
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    ctx.moveTo(px(0), px(i)); ctx.lineTo(px(N - 1), px(i));
    ctx.moveTo(px(i), px(0)); ctx.lineTo(px(i), px(N - 1));
  }
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeRect(px(0), px(0), px(N - 1) - px(0), px(N - 1) - px(0));
  // 화점
  ctx.fillStyle = '#5a3a22';
  [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(px(x), px(y), cell * 0.1, 0, Math.PI * 2); ctx.fill();
  });

  // 돌
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (state.board[y][x]) drawStone(G, x, y, state.board[y][x], 1);
  }
  // 미리보기
  if (state.hover && !state.over && !isAiTurn()) {
    const { x, y } = state.hover;
    if (!state.board[y][x]) drawStone(G, x, y, state.turn, 0.4);
  }
  // 마지막 수 표시
  const last = state.history[state.history.length - 1];
  if (last) {
    ctx.fillStyle = '#c0283c';
    ctx.beginPath(); ctx.arc(px(last.x), px(last.y), cell * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  // 승리 줄
  if (state.winLine) {
    const [x1, y1, x2, y2] = state.winLine;
    ctx.strokeStyle = 'rgba(123, 30, 46, .85)';
    ctx.lineWidth = cell * 0.18;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px(x1), px(y1)); ctx.lineTo(px(x2), px(y2)); ctx.stroke();
  }
}

function drawStone({ cell, px }, x, y, c, alpha) {
  const cx = px(x), cy = px(y), r = cell * 0.45;
  ctx.globalAlpha = alpha;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = cell * 0.15;
  ctx.shadowOffsetY = cell * 0.06;
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  if (c === BLACK) { g.addColorStop(0, '#5b5b5b'); g.addColorStop(1, '#0d0d0d'); }
  else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d8d2c4'); }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- 규칙 ----------
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

function findWin(x, y) {
  const c = state.board[y][x];
  for (const [dx, dy] of DIRS) {
    let a = 0, b = 0;
    while (inside(x + (a + 1) * dx, y + (a + 1) * dy) && state.board[y + (a + 1) * dy][x + (a + 1) * dx] === c) a++;
    while (inside(x - (b + 1) * dx, y - (b + 1) * dy) && state.board[y - (b + 1) * dy][x - (b + 1) * dx] === c) b++;
    if (a + b + 1 >= 5) return [x - b * dx, y - b * dy, x + a * dx, y + a * dy];
  }
  return null;
}

function place(x, y) {
  if (state.over || state.board[y][x]) return;
  const c = state.turn;
  state.board[y][x] = c;
  state.history.push({ x, y, c });
  Sound.stone();

  const win = findWin(x, y);
  if (win) { state.winLine = win; endGame(c); draw(); return; }
  if (state.history.length === N * N) { endGame(0); draw(); return; }
  if (noOneCanWin()) { endGame(0, '양쪽 모두 더 이상 5목을 만들 수 없습니다'); draw(); return; }

  state.turn = 3 - c;
  draw();
  updateStatus();
  maybeAi();
}

// 양쪽 모두 5목을 만들 수 있는 자리가 남아있지 않으면 조기 무승부
// (상대 돌이 없는 5칸 창이 있고, 남은 빈칸 수 안에서 채울 수 있어야 가능성이 있음)
function noOneCanWin() {
  const empties = N * N - state.history.length;
  const next = 3 - state.history[state.history.length - 1].c; // 다음에 둘 쪽
  const movesLeft = { [next]: Math.ceil(empties / 2), [3 - next]: Math.floor(empties / 2) };
  for (const color of [BLACK, WHITE]) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      for (const [dx, dy] of DIRS) {
        const ex = x + 4 * dx, ey = y + 4 * dy;
        if (!inside(ex, ey)) continue;
        let need = 0, ok = true;
        for (let k = 0; k < 5; k++) {
          const v = state.board[y + k * dy][x + k * dx];
          if (v === 0) need++;
          else if (v !== color) { ok = false; break; }
        }
        if (ok && need <= movesLeft[color]) return false;
      }
    }
  }
  return true;
}

function endGame(winner, reason = '') {
  state.over = true;
  const s = $('status');
  s.classList.remove('thinking');
  $('undoBtn').disabled = false;
  let title, body, celebrate = true;
  if (winner === 0) {
    title = '무승부'; body = `<p class="winner-name">비겼습니다</p>${reason ? `<p class="hint">${reason}</p>` : ''}`; celebrate = false;
    s.textContent = '무승부';
  } else if (state.mode === 'ai' && winner !== state.human) {
    title = '😢 패배'; body = `<p class="winner-name taunt">${TAUNT.aiWin}</p>`; celebrate = false;
    s.textContent = '컴퓨터 승';
  } else if (state.mode === 'ai') {
    title = '🎉 승리 🎉';
    body = `<p class="winner-name taunt">${TAUNT.humanWin}</p><p class="hint">${STONE_NAME[winner]}돌 5목 완성</p>`;
    s.textContent = '내 승리!';
  } else {
    title = '🎉 승리 🎉';
    body = `<p class="winner-name">${STONE_NAME[winner]} 승리!</p><p class="hint">${STONE_NAME[winner]}돌 5목 완성</p>`;
    s.textContent = `${STONE_NAME[winner]} 승리!`;
  }
  setTimeout(() => showModal(title, body, celebrate), 600);
}

function undo() {
  if (state.thinking || !state.history.length) return;
  // 컴퓨터 대전이면 내 차례가 될 때까지 되돌림
  do {
    const m = state.history.pop();
    state.board[m.y][m.x] = 0;
    state.turn = m.c;
  } while (state.mode === 'ai' && state.history.length && state.turn !== state.human);
  state.over = false;
  state.winLine = null;
  draw();
  updateStatus();
  maybeAi();
}

// ---------- 컴퓨터 AI ----------
// 착수 지점을 지나는 5칸짜리 창(window)마다 내 돌 개수로 점수를 매긴다.
const WEIGHT = [0, 1, 12, 120, 2400, 1e7];

function cellScore(board, x, y, color) {
  let total = 0;
  for (const [dx, dy] of DIRS) {
    for (let s = -4; s <= 0; s++) {
      let mine = 0, blocked = false;
      for (let k = 0; k < 5; k++) {
        const cx = x + (s + k) * dx, cy = y + (s + k) * dy;
        if (!inside(cx, cy)) { blocked = true; break; }
        const v = (cx === x && cy === y) ? color : board[cy][cx];
        if (v === color) mine++;
        else if (v !== 0) { blocked = true; break; }
      }
      if (!blocked) total += WEIGHT[mine];
    }
  }
  return total;
}

function candidates(board) {
  const list = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (board[y][x]) continue;
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2 && !near; dx++) {
      const nx = x + dx, ny = y + dy;
      if (inside(nx, ny) && board[ny][nx]) near = true;
    }
    if (near) list.push({ x, y });
  }
  return list;
}

function evaluateMoves(board, me, defW) {
  const opp = 3 - me;
  return candidates(board).map((p) => {
    const atk = cellScore(board, p.x, p.y, me);
    const def = cellScore(board, p.x, p.y, opp);
    return { ...p, atk, def, score: atk + def * defW };
  }).sort((a, b) => b.score - a.score);
}

function aiChoose() {
  const board = state.board;
  const me = state.turn;
  if (!state.history.length) return { x: 7, y: 7 };

  if (state.level === 'easy') {
    const moves = evaluateMoves(board, me, 0.6);
    // 바로 이기는 수는 놓치지 않고, 막기는 가끔 놓침. 나머지는 상위권에서 무작위
    const win = moves.find((m) => m.atk >= 1e7);
    if (win) return win;
    const block = moves.find((m) => m.def >= 1e7);
    if (block && Math.random() < 0.8) return block;
    const top = moves.slice(0, 6);
    return top[rand(top.length)];
  }

  const moves = evaluateMoves(board, me, state.level === 'hard' ? 0.8 : 0.9);
  // 바로 이기는 수 → 무조건 / 상대가 바로 이기는 수 → 무조건 막기
  const win = moves.find((m) => m.atk >= 1e7);
  if (win) return win;
  const block = moves.find((m) => m.def >= 1e7);
  if (block) return block;

  if (state.level === 'normal') {
    // 비슷한 점수 중에서 약간 무작위
    const best = moves[0].score;
    const close = moves.filter((m) => m.score >= best * 0.92).slice(0, 3);
    return close[rand(close.length)];
  }

  // 어려움: 공격 비중을 높인 최선의 수 (동점일 때만 무작위)
  // (자체 대전 실험에서 '보통'을 상대로 가장 높은 승률)
  const ties = moves.filter((m) => m.score === moves[0].score);
  return ties[rand(ties.length)];
}

function maybeAi() {
  if (!isAiTurn()) return;
  state.thinking = true;
  updateStatus();
  setTimeout(() => {
    if (!isAiTurn()) { state.thinking = false; return; }
    const m = aiChoose();
    state.thinking = false;
    place(m.x, m.y);
  }, 350 + rand(350));
}

// ---------- 입력 ----------
function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const cell = rect.width / (N + 1);
  const x = Math.round((e.clientX - rect.left) / cell) - 1;
  const y = Math.round((e.clientY - rect.top) / cell) - 1;
  return inside(x, y) ? { x, y } : null;
}

canvas.addEventListener('click', (e) => {
  if (state.over || isAiTurn() || state.thinking) return;
  const p = cellFromEvent(e);
  if (p) place(p.x, p.y);
});
canvas.addEventListener('mousemove', (e) => {
  const p = cellFromEvent(e);
  if (p?.x !== state.hover?.x || p?.y !== state.hover?.y) { state.hover = p; draw(); }
});
canvas.addEventListener('mouseleave', () => { state.hover = null; draw(); });

$('startBtn').addEventListener('click', startGame);
$('restartBtn').addEventListener('click', () => { if (!state.thinking) newGame(); });
$('undoBtn').addEventListener('click', undo);
$('backBtn').addEventListener('click', () => {
  $('game').classList.remove('active');
  $('setup').classList.add('active');
});
window.addEventListener('resize', () => { if (state.board.length) draw(); });
