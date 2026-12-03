// ===== 체스 (정식 규칙, 2인 대전 / 컴퓨터 대전) =====
// 보드: 길이 64 배열, 0 = a8, 7 = h8, 56 = a1, 63 = h1
// 말: 대문자 = 백 (PNBRQK), 소문자 = 흑 (pnbrqk), '' = 빈 칸

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const colorOf = (p) => (!p ? null : p === p.toUpperCase() ? 'w' : 'b');
const other = (c) => (c === 'w' ? 'b' : 'w');
const sqName = (sq) => 'abcdefgh'[sq & 7] + (8 - (sq >> 3));
const COLOR_NAME = { w: '백', b: '흑' };
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const glyph = (p) => GLYPH[p.toLowerCase()] + '\uFE0E';

const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const onBoard = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function parseBoard(fen) {
  const b = [];
  for (const ch of fen) {
    if (ch === '/') continue;
    if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push('');
    else b.push(ch);
  }
  return b;
}

// ---------- 규칙 엔진 ----------
function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7, w = by === 'w';
  const P = w ? 'P' : 'p', N = w ? 'N' : 'n', K = w ? 'K' : 'k', B = w ? 'B' : 'b', R = w ? 'R' : 'r', Q = w ? 'Q' : 'q';
  const pr = w ? r + 1 : r - 1;
  if (pr >= 0 && pr < 8) {
    if (c > 0 && b[pr * 8 + c - 1] === P) return true;
    if (c < 7 && b[pr * 8 + c + 1] === P) return true;
  }
  for (const [dr, dc] of KNIGHT) if (onBoard(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === N) return true;
  for (const [dr, dc] of KING) if (onBoard(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === K) return true;
  for (const [dr, dc] of DIAG) {
    let rr = r + dr, cc = c + dc;
    while (onBoard(rr, cc)) {
      const p = b[rr * 8 + cc];
      if (p) { if (p === B || p === Q) return true; break; }
      rr += dr; cc += dc;
    }
  }
  for (const [dr, dc] of ORTH) {
    let rr = r + dr, cc = c + dc;
    while (onBoard(rr, cc)) {
      const p = b[rr * 8 + cc];
      if (p) { if (p === R || p === Q) return true; break; }
      rr += dr; cc += dc;
    }
  }
  return false;
}

const kingSq = (b, side) => b.indexOf(side === 'w' ? 'K' : 'k');
const inCheck = (G, side) => attacked(G.b, kingSq(G.b, side), other(side));

// 의사 합법 수 (자기 킹이 체크에 걸리는지는 나중에 거름)
function genMoves(G, capturesOnly = false) {
  const b = G.b, side = G.turn, enemy = other(side), moves = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || colorOf(p) !== side) continue;
    const r = sq >> 3, c = sq & 7, t = p.toLowerCase();

    if (t === 'p') {
      const dir = side === 'w' ? -1 : 1, startRow = side === 'w' ? 6 : 1, lastRow = side === 'w' ? 0 : 7;
      const r1 = r + dir;
      const promos = (to, cap) => { for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from: sq, to, promo: pr, cap, piece: p }); };
      if (!b[r1 * 8 + c]) {
        if (r1 === lastRow) promos(r1 * 8 + c, '');
        else if (!capturesOnly) {
          moves.push({ from: sq, to: r1 * 8 + c, cap: '', piece: p });
          if (r === startRow && !b[(r + 2 * dir) * 8 + c]) {
            moves.push({ from: sq, to: (r + 2 * dir) * 8 + c, flag: 'double', cap: '', piece: p });
          }
        }
      }
      for (const dc of [-1, 1]) {
        const cc = c + dc;
        if (cc < 0 || cc > 7) continue;
        const to = r1 * 8 + cc, tp = b[to];
        if (tp && colorOf(tp) === enemy) {
          if (r1 === lastRow) promos(to, tp);
          else moves.push({ from: sq, to, cap: tp, piece: p });
        } else if (to === G.ep) {
          moves.push({ from: sq, to, flag: 'ep', cap: side === 'w' ? 'p' : 'P', piece: p });
        }
      }
      continue;
    }

    if (t === 'n' || t === 'k') {
      for (const [dr, dc] of t === 'n' ? KNIGHT : KING) {
        const rr = r + dr, cc = c + dc;
        if (!onBoard(rr, cc)) continue;
        const to = rr * 8 + cc, tp = b[to];
        if (tp && colorOf(tp) === side) continue;
        if (capturesOnly && !tp) continue;
        moves.push({ from: sq, to, cap: tp, piece: p });
      }
      if (t === 'k' && !capturesOnly) {
        if (side === 'w' && sq === 60) {
          if (G.castle.K && !b[61] && !b[62] && b[63] === 'R' &&
              !attacked(b, 60, 'b') && !attacked(b, 61, 'b') && !attacked(b, 62, 'b')) {
            moves.push({ from: 60, to: 62, flag: 'castle', cap: '', piece: p });
          }
          if (G.castle.Q && !b[59] && !b[58] && !b[57] && b[56] === 'R' &&
              !attacked(b, 60, 'b') && !attacked(b, 59, 'b') && !attacked(b, 58, 'b')) {
            moves.push({ from: 60, to: 58, flag: 'castle', cap: '', piece: p });
          }
        } else if (side === 'b' && sq === 4) {
          if (G.castle.k && !b[5] && !b[6] && b[7] === 'r' &&
              !attacked(b, 4, 'w') && !attacked(b, 5, 'w') && !attacked(b, 6, 'w')) {
            moves.push({ from: 4, to: 6, flag: 'castle', cap: '', piece: p });
          }
          if (G.castle.q && !b[3] && !b[2] && !b[1] && b[0] === 'r' &&
              !attacked(b, 4, 'w') && !attacked(b, 3, 'w') && !attacked(b, 2, 'w')) {
            moves.push({ from: 4, to: 2, flag: 'castle', cap: '', piece: p });
          }
        }
      }
      continue;
    }

    const dirs = t === 'b' ? DIAG : t === 'r' ? ORTH : DIAG.concat(ORTH);
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (onBoard(rr, cc)) {
        const to = rr * 8 + cc, tp = b[to];
        if (tp) {
          if (colorOf(tp) === enemy) moves.push({ from: sq, to, cap: tp, piece: p });
          break;
        }
        if (!capturesOnly) moves.push({ from: sq, to, cap: '', piece: p });
        rr += dr; cc += dc;
      }
    }
  }
  return moves;
}

const ROOK_CASTLE = { 62: [63, 61], 58: [56, 59], 6: [7, 5], 2: [0, 3] };

function make(G, m) {
  const b = G.b;
  const u = { m, castle: { ...G.castle }, ep: G.ep, half: G.half, captured: b[m.to] };
  const p = b[m.from], white = p === p.toUpperCase();
  b[m.from] = '';
  b[m.to] = m.promo ? (white ? m.promo.toUpperCase() : m.promo) : p;
  if (m.flag === 'ep') {
    const cs = m.to + (white ? 8 : -8);
    u.captured = b[cs]; b[cs] = '';
  } else if (m.flag === 'castle') {
    const [rf, rt] = ROOK_CASTLE[m.to];
    b[rt] = b[rf]; b[rf] = '';
  }
  G.ep = m.flag === 'double' ? (m.from + m.to) / 2 : -1;
  if (p === 'K') { G.castle.K = G.castle.Q = false; }
  else if (p === 'k') { G.castle.k = G.castle.q = false; }
  for (const s of [m.from, m.to]) {
    if (s === 63) G.castle.K = false;
    if (s === 56) G.castle.Q = false;
    if (s === 7) G.castle.k = false;
    if (s === 0) G.castle.q = false;
  }
  G.half = (p === 'P' || p === 'p' || u.captured) ? 0 : G.half + 1;
  if (!white) G.full++;
  G.turn = white ? 'b' : 'w';
  return u;
}

function unmake(G, u) {
  const m = u.m, b = G.b;
  const p = b[m.to], white = p === p.toUpperCase();
  b[m.from] = m.promo ? (white ? 'P' : 'p') : p;
  if (m.flag === 'ep') { b[m.to] = ''; b[m.to + (white ? 8 : -8)] = u.captured; }
  else b[m.to] = u.captured;
  if (m.flag === 'castle') {
    const [rf, rt] = ROOK_CASTLE[m.to];
    b[rf] = b[rt]; b[rt] = '';
  }
  G.castle = u.castle; G.ep = u.ep; G.half = u.half;
  if (!white) G.full--;
  G.turn = white ? 'w' : 'b';
}

function legalMoves(G) {
  const side = G.turn, out = [];
  for (const m of genMoves(G)) {
    const u = make(G, m);
    if (!inCheck(G, side)) out.push(m);
    unmake(G, u);
  }
  return out;
}

// ---------- 평가 함수 (기물 가치 + 위치 점수) ----------
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PST = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  kEnd: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
};

function evaluate(b) {
  let score = 0, heavy = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p && p.toLowerCase() !== 'p' && p.toLowerCase() !== 'k') heavy += VAL[p.toLowerCase()];
  }
  const endgame = heavy <= 1600;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p) continue;
    const t = p.toLowerCase(), w = p === p.toUpperCase();
    const table = t === 'k' && endgame ? PST.kEnd : PST[t];
    const v = VAL[t] + table[w ? sq : sq ^ 56];
    score += w ? v : -v;
  }
  return score;
}

// ---------- 탐색 (알파-베타 + 정지 탐색) ----------
const MATE = 100000;
const orderScore = (m) => (m.cap ? 10 * VAL[m.cap.toLowerCase()] - VAL[m.piece.toLowerCase()] + 1000 : 0) + (m.promo === 'q' ? 900 : 0);
const ordered = (moves) => moves.sort((a, b) => orderScore(b) - orderScore(a));

function quiesce(G, alpha, beta, qd) {
  const stand = G.turn === 'w' ? evaluate(G.b) : -evaluate(G.b);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (qd <= 0) return alpha;
  const side = G.turn;
  for (const m of ordered(genMoves(G, true))) {
    const u = make(G, m);
    if (inCheck(G, side)) { unmake(G, u); continue; }
    const s = -quiesce(G, -beta, -alpha, qd - 1);
    unmake(G, u);
    if (s >= beta) return beta;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

function negamax(G, depth, alpha, beta, ply, qd) {
  if (depth === 0) return quiesce(G, alpha, beta, qd);
  const side = G.turn;
  let legal = 0;
  for (const m of ordered(genMoves(G))) {
    const u = make(G, m);
    if (inCheck(G, side)) { unmake(G, u); continue; }
    legal++;
    const s = -negamax(G, depth - 1, -beta, -alpha, ply + 1, qd);
    unmake(G, u);
    if (s >= beta) return beta;
    if (s > alpha) alpha = s;
  }
  if (!legal) return inCheck(G, side) ? -MATE + ply : 0;
  return alpha;
}

const LEVELS = {
  easy: { depth: 1, qd: 1, noise: 140 },
  normal: { depth: 2, qd: 4, noise: 18 },
  hard: { depth: 3, qd: 6, noise: 0 },
};

function searchBest(G, level) {
  const { depth, qd, noise } = LEVELS[level];
  const moves = ordered(legalMoves(G));
  let best = moves[0], bestScore = -Infinity;
  for (const m of moves) {
    const u = make(G, m);
    let s = -negamax(G, depth - 1, -MATE - 1, MATE + 1, 1, qd);
    unmake(G, u);
    if (noise) s += Math.random() * noise;
    if (s > bestScore) { bestScore = s; best = m; }
  }
  return best;
}

// ===================================================================
// 게임 진행 / 화면
// ===================================================================
const game = {
  G: null,
  mode: 'ai', human: 'w', level: 'normal',
  flipped: false,
  history: [],   // 수를 두기 전 상태 스냅샷
  sans: [],      // 기보
  keys: [],      // 반복 판정용 포지션 키
  legal: [],
  selected: -1,
  lastMove: null,
  over: false,
  thinking: false,
};

bindSeg('modeSeg', (v) => $('aiOpts').classList.toggle('hidden', v !== 'ai'));
bindSeg('colorSeg');
bindSeg('levelSeg');

function startGame() {
  game.mode = segValue('modeSeg');
  const c = segValue('colorSeg');
  game.human = c === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : c;
  game.level = segValue('levelSeg');
  $('setup').classList.remove('active');
  $('game').classList.add('active');
  newGame();
}

const posKey = () => {
  const G = game.G;
  return G.b.join(',') + G.turn + (G.castle.K ? 'K' : '') + (G.castle.Q ? 'Q' : '') + (G.castle.k ? 'k' : '') + (G.castle.q ? 'q' : '') + G.ep;
};

function newGame() {
  game.G = { b: parseBoard(START), turn: 'w', castle: { K: true, Q: true, k: true, q: true }, ep: -1, half: 0, full: 1 };
  game.history = []; game.sans = []; game.keys = [posKey()];
  game.selected = -1; game.lastMove = null; game.over = false; game.thinking = false;
  game.flipped = game.mode === 'ai' && game.human === 'b';
  game.legal = legalMoves(game.G);
  const lv = { easy: '쉬움', normal: '보통', hard: '어려움' }[game.level];
  $('matchInfo').textContent = game.mode === 'ai'
    ? `나: ${COLOR_NAME[game.human]} · 컴퓨터: ${COLOR_NAME[other(game.human)]} (${lv})`
    : '백과 흑이 번갈아 둡니다.';
  render();
  maybeAi();
}

const isAiTurn = () => game.mode === 'ai' && game.G.turn !== game.human && !game.over;

function toSan(m) {
  if (m.flag === 'castle') return (m.to & 7) === 6 ? 'O-O' : 'O-O-O';
  const t = m.piece.toLowerCase(), to = sqName(m.to), cap = !!m.cap;
  if (t === 'p') {
    return (cap ? 'abcdefgh'[m.from & 7] + 'x' : '') + to + (m.promo ? '=' + m.promo.toUpperCase() : '');
  }
  const others = game.legal.filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
  let dis = '';
  if (others.length) {
    const sameFile = others.some((o) => (o.from & 7) === (m.from & 7));
    const sameRank = others.some((o) => (o.from >> 3) === (m.from >> 3));
    const f = 'abcdefgh'[m.from & 7], r = String(8 - (m.from >> 3));
    dis = !sameFile ? f : !sameRank ? r : f + r;
  }
  return t.toUpperCase() + dis + (cap ? 'x' : '') + to;
}

function doMove(m) {
  const G = game.G;
  game.history.push({
    b: G.b.slice(), turn: G.turn, castle: { ...G.castle }, ep: G.ep, half: G.half, full: G.full, lastMove: game.lastMove,
  });
  let san = toSan(m);
  make(G, m);
  game.legal = legalMoves(G);
  const chk = inCheck(G, G.turn);
  san += chk ? (game.legal.length ? '+' : '#') : '';
  game.sans.push(san);
  game.keys.push(posKey());
  game.lastMove = { from: m.from, to: m.to };
  game.selected = -1;

  if (m.cap) Sound.capture(); else Sound.move();
  if (chk && game.legal.length) setTimeout(() => Sound.check(), 120);

  render(m.to);
  checkEnd(chk);
  if (!game.over) maybeAi();
}

function checkEnd(chk) {
  const G = game.G;
  let reason = null, winner = null;
  if (!game.legal.length) {
    if (chk) { winner = other(G.turn); reason = '체크메이트'; }
    else reason = '스테일메이트';
  } else if (G.half >= 100) reason = '50수 규칙';
  else if (game.keys.filter((k) => k === game.keys[game.keys.length - 1]).length >= 3) reason = '3회 동형 반복';
  else {
    const rest = G.b.filter((p) => p && p.toLowerCase() !== 'k');
    if (!rest.length || (rest.length === 1 && 'nNbB'.includes(rest[0]))) reason = '기물 부족';
  }
  if (!reason) return;

  game.over = true;
  render();
  let title, body, celebrate = true;
  if (!winner) {
    title = '무승부';
    body = `<p class="winner-name">비겼습니다</p><p class="hint">${reason}</p>`;
    celebrate = false;
  } else if (game.mode === 'ai' && winner !== game.human) {
    title = '😢 패배';
    body = `<p class="winner-name taunt">${TAUNT.aiWin}</p><p class="hint">${reason}</p>`;
    celebrate = false;
  } else if (game.mode === 'ai') {
    title = '🎉 체크메이트 🎉';
    body = `<p class="winner-name taunt">${TAUNT.humanWin}</p><p class="hint">${COLOR_NAME[winner]} · ${game.sans.length}수</p>`;
  } else {
    title = '🎉 체크메이트 🎉';
    body = `<p class="winner-name">${COLOR_NAME[winner]} 승리!</p><p class="hint">${COLOR_NAME[winner]} · ${game.sans.length}수</p>`;
  }
  setTimeout(() => showModal(title, body, celebrate), 700);
}

function undo() {
  if (game.thinking || !game.history.length) return;
  do {
    const s = game.history.pop();
    Object.assign(game.G, { b: s.b, turn: s.turn, castle: s.castle, ep: s.ep, half: s.half, full: s.full });
    game.lastMove = s.lastMove;
    game.sans.pop();
    game.keys.pop();
  } while (game.mode === 'ai' && game.history.length && game.G.turn !== game.human);
  game.over = false;
  game.selected = -1;
  game.legal = legalMoves(game.G);
  render();
  maybeAi();
}

function maybeAi() {
  if (!isAiTurn()) { updateStatus(); return; }
  game.thinking = true;
  updateStatus();
  // 화면이 먼저 갱신되도록 살짝 늦게 계산
  setTimeout(() => {
    if (!isAiTurn()) { game.thinking = false; return; }
    const m = searchBest(game.G, game.level);
    game.thinking = false;
    doMove(m);
  }, 350);
}

// ---------- 렌더링 ----------
const boardEl = $('chessBoard');

function render(landed = -1) {
  const G = game.G;
  const checkSq = inCheck(G, G.turn) ? kingSq(G.b, G.turn) : -1;
  const targets = new Map();
  if (game.selected >= 0) {
    for (const m of game.legal) if (m.from === game.selected) targets.set(m.to, m);
  }
  let html = '';
  for (let i = 0; i < 64; i++) {
    const sq = game.flipped ? 63 - i : i;
    const r = sq >> 3, c = sq & 7;
    const cls = ['sq', (r + c) % 2 ? 'dark' : 'light'];
    if (game.lastMove && (sq === game.lastMove.from || sq === game.lastMove.to)) cls.push('last');
    if (sq === game.selected) cls.push('sel');
    if (sq === checkSq) cls.push('check');
    if (targets.has(sq)) cls.push(G.b[sq] || targets.get(sq).flag === 'ep' ? 'cap' : 'dot');
    let inner = '';
    if (i % 8 === 0) inner += `<span class="coord rank">${8 - r}</span>`;
    if (i >= 56) inner += `<span class="coord file">${'abcdefgh'[c]}</span>`;
    const p = G.b[sq];
    if (p) inner += `<span class="pc ${colorOf(p)}${sq === landed ? ' land' : ''}">${glyph(p)}</span>`;
    html += `<div class="${cls.join(' ')}" data-sq="${sq}">${inner}</div>`;
  }
  boardEl.innerHTML = html;
  renderCaptured();
  renderMoves();
  updateStatus();
}

function renderCaptured() {
  const count = (b) => {
    const m = {};
    for (const p of b) if (p) m[p] = (m[p] || 0) + 1;
    return m;
  };
  const start = count(parseBoard(START)), now = count(game.G.b);
  const lost = (side) => ['q', 'r', 'b', 'n', 'p'].map((t) => {
    const p = side === 'w' ? t.toUpperCase() : t;
    return glyph(p).repeat(Math.max(0, (start[p] || 0) - (now[p] || 0)));
  }).join('');
  const material = (side) => game.G.b.reduce((s, p) => s + (p && colorOf(p) === side ? VAL[p.toLowerCase()] : 0), 0);
  const diff = Math.round((material('w') - material('b')) / 100);
  // 아래쪽 = 화면 아래 진영이 잡은 상대 기물
  const bottom = game.flipped ? 'b' : 'w', top = other(bottom);
  const adv = (side) => {
    const d = side === 'w' ? diff : -diff;
    return d > 0 ? ` <small>+${d}</small>` : '';
  };
  $('capBottom').innerHTML = `<span class="pc ${top}" style="font-size:inherit">${lost(top)}</span>${adv(bottom)}`;
  $('capTop').innerHTML = `<span class="pc ${bottom}" style="font-size:inherit">${lost(bottom)}</span>${adv(top)}`;
}

function renderMoves() {
  const list = $('moveList');
  let html = '';
  for (let i = 0; i < game.sans.length; i += 2) {
    html += `<li><span>${game.sans[i]}</span><span>${game.sans[i + 1] || ''}</span></li>`;
  }
  list.innerHTML = html;
  list.scrollTop = list.scrollHeight;
}

function updateStatus() {
  const s = $('status');
  s.classList.remove('thinking');
  $('undoBtn').disabled = !game.history.length;
  if (game.over) { s.textContent = '게임 종료'; return; }
  const G = game.G;
  const dot = `<span class="dot ${G.turn}"></span>`;
  const chk = inCheck(G, G.turn) ? ' · 체크!' : '';
  if (game.mode === 'ai') {
    if (isAiTurn()) { s.innerHTML = `${dot}컴퓨터 생각 중`; s.classList.add('thinking'); }
    else s.innerHTML = `${dot}내 차례${chk}`;
  } else {
    s.innerHTML = `${dot}${COLOR_NAME[G.turn]} 차례${chk}`;
  }
}

// ---------- 입력 ----------
boardEl.addEventListener('click', (e) => {
  const cell = e.target.closest('.sq');
  if (!cell || game.over || game.thinking || isAiTurn()) return;
  const sq = +cell.dataset.sq;
  const G = game.G;

  if (game.selected >= 0) {
    const moves = game.legal.filter((m) => m.from === game.selected && m.to === sq);
    if (moves.length) {
      if (moves[0].promo) pickPromotion(moves);
      else doMove(moves[0]);
      return;
    }
  }
  if (G.b[sq] && colorOf(G.b[sq]) === G.turn && sq !== game.selected) game.selected = sq;
  else game.selected = -1;
  render();
});

function pickPromotion(moves) {
  const picker = $('promoPicker');
  const box = picker.querySelector('.choices');
  const side = game.G.turn;
  box.innerHTML = '';
  for (const t of ['q', 'r', 'b', 'n']) {
    const btn = document.createElement('button');
    btn.innerHTML = `<span class="pc ${side}" style="font-size:inherit">${glyph(side === 'w' ? t.toUpperCase() : t)}</span>`;
    btn.addEventListener('click', () => {
      picker.classList.add('hidden');
      doMove(moves.find((m) => m.promo === t));
    });
    box.appendChild(btn);
  }
  picker.classList.remove('hidden');
}

$('startBtn').addEventListener('click', startGame);
$('restartBtn').addEventListener('click', () => { if (!game.thinking) newGame(); });
$('undoBtn').addEventListener('click', undo);
$('flipBtn').addEventListener('click', () => { game.flipped = !game.flipped; render(); });
$('backBtn').addEventListener('click', () => {
  if (game.thinking) return;
  $('game').classList.remove('active');
  $('setup').classList.add('active');
});
