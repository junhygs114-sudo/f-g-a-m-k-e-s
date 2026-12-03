// ===== 끝말잇기 (컴퓨터 대결, 제한시간) =====
const LEVELS = {
  easy: { label: '쉬움', time: 20, giveUp: 0.12 },
  normal: { label: '보통', time: 12, giveUp: 0.03 },
  hard: { label: '어려움', time: 7, giveUp: 0 },
};

const state = { level: 'normal', used: new Set(), last: '', myCount: 0, turn: 'ai', over: true, busy: false, session: 0 };
const timer = new Countdown($('timeBar'), $('timeLabel'));
const input = $('wordInput');

bindSeg('levelSeg');
bindDictStatus($('dictStatus'));

function bindDictStatus(el) {
  Dict.onStatus((s) => {
    el.className = `dict-status ${s}`;
    el.textContent = {
      online: '📖 국립국어원 사전 연결됨',
      offline: '⚠️ 사전 서버 미연결 — 내장 단어·밈 외에는 검사 없이 인정돼요',
      unknown: '사전 연결 확인 중…',
    }[s];
  });
  Dict.ping();
}

// ---------- 진행 ----------
function startGame() {
  state.level = segValue('levelSeg');
  state.used = new Set();
  state.last = '';
  state.myCount = 0;
  state.over = false;
  state.busy = false;
  state.session++;
  $('chainBox').innerHTML = '';
  $('myCount').textContent = '0';
  $('levelInfo').textContent = `난이도: ${LEVELS[state.level].label} · ${LEVELS[state.level].time}초`;
  $('msg').textContent = '';
  $('setup').classList.remove('active');
  $('game').classList.add('active');
  aiTurn(true);
}

const cleanDef = (d) => String(d || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function addBubble(who, word, def, source) {
  const div = document.createElement('div');
  div.className = `bubble ${who}`;
  const d = cleanDef(def);
  div.innerHTML = `<div class="who">${who === 'me' ? '나' : '컴퓨터'}</div>
    <div class="word">${escapeHtml(word)}</div>
    ${d ? `<div class="def">${escapeHtml(d.length > 70 ? d.slice(0, 70) + '…' : d)}</div>` : ''}
    ${source && source !== '표준국어대사전' ? `<div class="src">${escapeHtml(source)}</div>` : ''}`;
  $('chainBox').appendChild(div);
  $('chainBox').scrollTop = $('chainBox').scrollHeight;
}

function setPrompt(html) { $('prompt').innerHTML = html; }

function needText(word) {
  const cs = nextChars(word);
  const last = cs[cs.length - 1];
  return `${cs.map((c) => `<b>‘${c}’</b>`).join(' 또는 ')}${josa(last, '으로', '로')} 시작하는 단어`;
}

function humanTurn() {
  state.turn = 'me';
  setPrompt(`내 차례! ${needText(state.last)}`);
  input.disabled = false;
  input.value = '';
  input.focus();
  timer.start(LEVELS[state.level].time, () => lose('시간 초과!'));
}

async function submit() {
  if (state.turn !== 'me' || state.busy || state.over) return;
  const w = input.value.replace(/\s/g, '');
  if (!w) return;
  const need = nextChars(state.last);
  if (!isHangulWord(w)) return reject('두 글자 이상 한글로 입력하세요');
  if (!need.some((c) => w.startsWith(c))) return reject(`${need.map((c) => `‘${c}’`).join(' 또는 ')}${josa(need[need.length - 1], '으로', '로')} 시작해야 해요`);
  if (state.used.has(w)) return reject('이미 나온 단어예요');

  // 사전 확인하는 동안은 시간 멈춤
  state.busy = true;
  timer.pause();
  input.disabled = true;
  $('msg').textContent = '사전 확인 중…';
  const session = state.session;
  const r = await Dict.check(w, false);
  if (session !== state.session || state.over) return;
  state.busy = false;

  if (!r.exists) {
    input.disabled = false;
    input.focus();
    timer.resume();
    return reject(r.offline ? '사전 서버에 연결할 수 없어요' : `‘${w}’은(는) 사전에 없는 단어예요 (명사만 가능)`);
  }

  Sound.ding();
  $('msg').textContent = r.lenient ? '(사전 미연결 — 검사 없이 인정)' : '';
  state.used.add(w);
  state.last = w;
  state.myCount++;
  $('myCount').textContent = state.myCount;
  addBubble('me', w, r.def, r.source);
  aiTurn();
}

function reject(msg) {
  Sound.buzz();
  $('msg').textContent = msg;
  input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
  input.select();
}

// ---------- 컴퓨터 ----------
async function aiTurn(first = false) {
  state.turn = 'ai';
  input.disabled = true;
  setPrompt('<span class="thinking">컴퓨터 생각 중</span>');
  const session = state.session;
  const t0 = performance.now();

  let cands;
  if (first) {
    cands = BASIC_WORDS.filter((w) => w.length <= 3 && !KILLER_ENDINGS.includes(w.at(-1))).map((word) => ({ word, def: '' }));
  } else {
    cands = (await Dict.startWith(nextChars(state.last))).filter((c) => isHangulWord(c.word) && !state.used.has(c.word));
  }
  const delay = 700 + Math.random() * 800 - (performance.now() - t0);
  if (delay > 0) await new Promise((r) => setTimeout(r, delay));
  if (session !== state.session || state.over) return;

  if (!first && state.myCount >= 4 && Math.random() < LEVELS[state.level].giveUp) cands = [];
  if (!cands.length) return win();

  const pick = choose(cands);
  state.used.add(pick.word);
  state.last = pick.word;
  Sound.move();
  addBubble('ai', pick.word, pick.def);
  humanTurn();
}

function choose(cands) {
  const isKiller = (c) => KILLER_ENDINGS.includes(c.word.at(-1));
  const pickFrom = (list) => list[rand(list.length)];
  const safe = cands.filter((c) => !isKiller(c));
  if (state.level === 'easy') {
    const easy = safe.filter((c) => c.word.length <= 3);
    return pickFrom(easy.length ? easy : safe.length ? safe : cands);
  }
  if (state.level === 'normal') {
    return pickFrom(safe.length && Math.random() < 0.85 ? safe : cands);
  }
  const killers = cands.filter(isKiller);
  if (killers.length && Math.random() < 0.75) return pickFrom(killers);
  return pickFrom(cands);
}

// ---------- 결과 ----------
function lose(reason) {
  if (state.over) return;
  state.over = true;
  timer.stop();
  input.disabled = true;
  setPrompt(`<b>${reason}</b>`);
  setTimeout(() => showModal('😢 패배',
    `<p class="winner-name taunt">${TAUNT.aiWin}</p><p class="hint">${reason} · 내가 이은 단어 ${state.myCount}개</p>`, false), 500);
}

function win() {
  if (state.over) return;
  state.over = true;
  timer.stop();
  input.disabled = true;
  setPrompt(`컴퓨터가 ${needText(state.last)}를 못 찾았어요!`);
  setTimeout(() => showModal('🎉 승리 🎉',
    `<p class="winner-name taunt">${TAUNT.humanWin}</p><p class="hint">내가 이은 단어 ${state.myCount}개</p>`), 500);
}

// ---------- 이벤트 ----------
$('startBtn').addEventListener('click', startGame);
$('wordForm').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
$('giveUpBtn').addEventListener('click', () => { if (!state.over) lose('기권'); });
$('backBtn').addEventListener('click', () => {
  state.over = true;
  state.session++;
  timer.stop();
  $('game').classList.remove('active');
  $('setup').classList.add('active');
});
