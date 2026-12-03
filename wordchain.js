// ===== 끝말잇기 (컴퓨터 대결 · 90초 점수제) =====
// 규칙
//  - 전체 90초, 한 차례 10초 (시간은 계속 흐름)
//  - 단어 점수 = 글자 수, 3초 안 +2 / 5초 안 +1
//  - 10초 안에 못 이으면 상대가 내 점수 10점을 가져감 (최저 -10점) → 새 제시어로 상대 차례
//  - 90초 종료 시 점수 높은 쪽 승리
const GAME_SEC = 90;
const TURN_SEC = 10;
const PENALTY = 10;
const MIN_SCORE = -10;

// 컴퓨터가 답하는 데 걸리는 시간(초)과 시간 초과 확률
const LEVELS = {
  easy: { label: '쉬움', think: [3.5, 9.5], miss: 0.15 },
  normal: { label: '보통', think: [2.2, 7], miss: 0.05 },
  hard: { label: '어려움', think: [1.2, 4.5], miss: 0 },
};

const state = {
  level: 'normal', used: new Set(), last: '',
  score: { me: 0, ai: 0 }, words: { me: 0, ai: 0 },
  turn: null, turnId: 0, over: true, busy: false,
};
const totalTimer = new Countdown($('totalBar'), $('totalLabel'), { tick: false, danger: 10000 });
const turnTimer = new Countdown($('timeBar'), $('timeLabel'));
const input = $('wordInput');
const NAME = { me: '나', ai: '컴퓨터' };
const other = (who) => (who === 'me' ? 'ai' : 'me');

bindSeg('levelSeg');
Dict.onStatus((s) => {
  const el = $('dictStatus');
  el.className = `dict-status ${s}`;
  el.textContent = {
    online: '📖 국립국어원 사전 연결됨',
    offline: '⚠️ 사전 서버 미연결 — 내장 단어·밈 외에는 검사 없이 인정돼요',
    unknown: '사전 연결 확인 중…',
  }[s];
});
Dict.ping();

// ---------- 진행 ----------
function startGame() {
  state.level = segValue('levelSeg');
  state.used = new Set();
  state.score = { me: 0, ai: 0 };
  state.words = { me: 0, ai: 0 };
  state.over = false;
  state.busy = false;
  $('chainBox').innerHTML = '';
  $('msg').textContent = '';
  updateScores();
  $('setup').classList.remove('active');
  $('game').classList.add('active');
  totalTimer.start(GAME_SEC, endGame);
  giveStartWord();
  startTurn('me');
}

// 제시어 (게임 시작, 시간 초과 후)
function giveStartWord() {
  const pool = BASIC_WORDS.filter((w) => w.length <= 3 && !KILLER_ENDINGS.includes(w.at(-1)) && !state.used.has(w));
  const w = pool[rand(pool.length)];
  state.used.add(w);
  state.last = w;
  const div = document.createElement('div');
  div.className = 'bubble sys';
  div.innerHTML = `제시어 <b>${escapeHtml(w)}</b>`;
  appendChain(div);
}

function startTurn(who) {
  if (state.over) return;
  state.turn = who;
  const id = ++state.turnId;
  turnTimer.start(TURN_SEC, () => timeout(who, id));
  if (who === 'me') {
    setPrompt(`내 차례! ${needText(state.last)}`);
    input.disabled = false;
    input.value = '';
    input.focus();
  } else {
    input.disabled = true;
    setPrompt(`<span class="thinking">컴퓨터 차례 · ${needText(state.last)}</span>`);
    aiTurn(id);
  }
}

function timeout(who, id) {
  if (state.over || id !== state.turnId) return;
  // 못 한 쪽 점수 10점을 상대가 가져감 (단, -10점 밑으로는 안 떨어짐)
  const opp = other(who);
  const loss = Math.max(0, Math.min(PENALTY, state.score[who] - MIN_SCORE));
  state.score[who] -= loss;
  state.score[opp] += loss;
  updateScores(who, -loss);
  updateScores(opp, loss);
  Sound.buzz();
  addNote(loss
    ? `⏰ ${NAME[who]} 시간 초과! ${NAME[opp]}${josa(NAME[opp], '이', '가')} ${loss}점 뺏어감`
    : `⏰ ${NAME[who]} 시간 초과! (이미 ${MIN_SCORE}점이라 더 못 뺏음)`);
  giveStartWord();
  startTurn(opp);
}

// 단어 인정 → 점수 계산 → 상대 차례
function accept(who, word, def, source) {
  const t = turnTimer.elapsed;
  const bonus = t <= 3 ? 2 : t <= 5 ? 1 : 0;
  const pts = word.length + bonus;
  state.score[who] += pts;
  state.words[who]++;
  state.used.add(word);
  state.last = word;
  updateScores(who, pts);
  addBubble(who, word, def, source, pts, bonus, t);
  startTurn(other(who));
}

// ---------- 내 차례 ----------
async function submit() {
  if (state.turn !== 'me' || state.busy || state.over) return;
  const w = input.value.replace(/\s/g, '');
  if (!w) return;
  const need = nextChars(state.last);
  if (!isHangulWord(w)) return reject('두 글자 이상 한글로 입력하세요');
  if (!need.some((c) => w.startsWith(c))) return reject(`${need.map((c) => `‘${c}’`).join(' 또는 ')}${josa(need[need.length - 1], '으로', '로')} 시작해야 해요`);
  if (state.used.has(w)) return reject('이미 나온 단어예요');

  // 시간은 계속 흐름 (사전 확인 중에도)
  const id = state.turnId;
  state.busy = true;
  $('msg').textContent = '사전 확인 중…';
  const r = await Dict.check(w, false);
  state.busy = false;
  if (state.over || id !== state.turnId) return; // 그 사이 시간 초과

  if (!r.exists) {
    input.focus();
    return reject(r.offline ? '사전 서버에 연결할 수 없어요' : `‘${w}’은(는) 사전에 없는 단어예요 (명사만 가능)`);
  }
  Sound.ding();
  $('msg').textContent = r.lenient ? '(사전 미연결 — 검사 없이 인정)' : '';
  accept('me', w, r.def, r.source);
}

function reject(msg) {
  Sound.buzz();
  $('msg').textContent = msg;
  input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
  input.select();
}

// ---------- 컴퓨터 차례 ----------
async function aiTurn(id) {
  const lv = LEVELS[state.level];
  const [lo, hi] = lv.think;
  const thinkMs = (lo + Math.random() * (hi - lo)) * 1000;
  const willMiss = Math.random() < lv.miss;

  // 단어 찾기와 "생각하는 척" 대기를 동시에 → 둘 다 끝나면 답
  const [cands] = await Promise.all([
    Dict.startWith(nextChars(state.last)),
    new Promise((r) => setTimeout(r, thinkMs)),
  ]);
  if (state.over || id !== state.turnId) return;

  const usable = cands.filter((c) => isHangulWord(c.word) && !state.used.has(c.word));
  if (willMiss || !usable.length) return; // 답 못 함 → 10초 지나면 시간 초과 처리

  const pick = choose(usable);
  Sound.move();
  accept('ai', pick.word, pick.def);
}

function choose(cands) {
  const isKiller = (c) => KILLER_ENDINGS.includes(c.word.at(-1));
  const pickFrom = (list) => list[rand(list.length)];
  const safe = cands.filter((c) => !isKiller(c));
  if (state.level === 'easy') {
    const short = safe.filter((c) => c.word.length <= 3);
    return pickFrom(short.length ? short : safe.length ? safe : cands);
  }
  if (state.level === 'normal') {
    return pickFrom(safe.length && Math.random() < 0.85 ? safe : cands);
  }
  // 어려움: 한방 단어 우선, 아니면 긴 단어(점수↑)
  const killers = cands.filter(isKiller);
  if (killers.length && Math.random() < 0.7) return pickFrom(killers);
  const pool = safe.length ? safe : cands;
  const maxLen = Math.max(...pool.map((c) => c.word.length));
  const longest = pool.filter((c) => c.word.length >= Math.min(maxLen, 4));
  return pickFrom(longest.length ? longest : pool);
}

// ---------- 화면 ----------
const cleanDef = (d) => String(d || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function appendChain(el) {
  $('chainBox').appendChild(el);
  $('chainBox').scrollTop = $('chainBox').scrollHeight;
}

function addBubble(who, word, def, source, pts, bonus, sec) {
  const div = document.createElement('div');
  div.className = `bubble ${who}`;
  const d = cleanDef(def);
  const bonusText = bonus ? ` · ⚡${bonus === 2 ? '3' : '5'}초 안 +${bonus}` : '';
  div.innerHTML = `<div class="who">${NAME[who]} · ${sec.toFixed(1)}초</div>
    <div class="word">${escapeHtml(word)} <span class="pts">+${pts}</span></div>
    <div class="pts-detail">글자 ${word.length}점${bonusText}</div>
    ${d ? `<div class="def">${escapeHtml(d.length > 70 ? d.slice(0, 70) + '…' : d)}</div>` : ''}
    ${source && source !== '표준국어대사전' ? `<div class="src">${escapeHtml(source)}</div>` : ''}`;
  appendChain(div);
}

function addNote(text) {
  const div = document.createElement('div');
  div.className = 'bubble note';
  div.textContent = text;
  appendChain(div);
}

function updateScores(who, delta) {
  $('scoreMe').textContent = state.score.me;
  $('scoreAi').textContent = state.score.ai;
  if (who && delta) {
    const el = $(who === 'me' ? 'scoreMe' : 'scoreAi');
    const pop = document.createElement('span');
    pop.className = `score-pop ${delta > 0 ? 'plus' : 'minus'}`;
    pop.textContent = delta > 0 ? `+${delta}` : `${delta}`;
    el.parentElement.appendChild(pop);
    setTimeout(() => pop.remove(), 900);
  }
}

function setPrompt(html) { $('prompt').innerHTML = html; }

function needText(word) {
  const cs = nextChars(word);
  return `${cs.map((c) => `<b>‘${c}’</b>`).join(' 또는 ')}${josa(cs[cs.length - 1], '으로', '로')} 시작하는 단어`;
}

// ---------- 결과 ----------
function endGame(forfeit = false) {
  if (state.over) return;
  state.over = true;
  state.turnId++;
  totalTimer.stop();
  turnTimer.stop();
  input.disabled = true;
  const { me, ai } = state.score;
  setPrompt(forfeit ? '<b>기권</b>' : '<b>⏱ 시간 종료!</b>');

  const detail = `<p class="hint">나 <b>${me}점</b> (${state.words.me}단어) · 컴퓨터 <b>${ai}점</b> (${state.words.ai}단어)</p>`;
  let title, body, celebrate;
  if (forfeit || me < ai) {
    title = '😢 패배'; body = `<p class="winner-name taunt">${TAUNT.aiWin}</p>${detail}`; celebrate = false;
  } else if (me > ai) {
    title = '🎉 승리 🎉'; body = `<p class="winner-name taunt">${TAUNT.humanWin}</p>${detail}`; celebrate = true;
  } else {
    title = '무승부'; body = `<p class="winner-name">동점!</p>${detail}`; celebrate = false;
  }
  setTimeout(() => showModal(title, body, celebrate), 500);
}

// ---------- 이벤트 ----------
$('startBtn').addEventListener('click', startGame);
$('wordForm').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
$('giveUpBtn').addEventListener('click', () => endGame(true));
$('backBtn').addEventListener('click', () => {
  state.over = true;
  state.turnId++;
  totalTimer.stop();
  turnTimer.stop();
  $('game').classList.remove('active');
  $('setup').classList.add('active');
});
