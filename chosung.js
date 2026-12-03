// ===== 초성퀴즈 (10문제, 제한시간) =====
const LEVELS = {
  easy: { label: '쉬움', time: 25 },
  normal: { label: '보통', time: 18 },
  hard: { label: '어려움', time: 12 },
};
const TOTAL = 10;

const state = { level: 'normal', questions: [], idx: 0, score: 0, results: [], hint: false, locked: true, session: 0 };
const timer = new Countdown($('timeBar'), $('timeLabel'));
const input = $('answerInput');

bindSeg('levelSeg');
Dict.onStatus((s) => {
  const el = $('dictStatus');
  el.className = `dict-status ${s}`;
  el.textContent = {
    online: '📖 국립국어원 사전 연결됨 (다른 정답 단어도 인정)',
    offline: '⚠️ 사전 서버 미연결 — 준비된 정답만 인정돼요',
    unknown: '사전 연결 확인 중…',
  }[s];
});
Dict.ping();

function startGame() {
  state.level = segValue('levelSeg');
  state.questions = shuffle([...QUIZ[state.level]]).slice(0, TOTAL);
  state.idx = 0;
  state.score = 0;
  state.results = [];
  state.session++;
  $('qTotal').textContent = state.questions.length;
  $('score').textContent = '0';
  $('setup').classList.remove('active');
  $('game').classList.add('active');
  showQuestion();
}

function showQuestion() {
  const [answer, category] = state.questions[state.idx];
  state.hint = false;
  state.locked = false;
  $('qNum').textContent = state.idx + 1;
  $('category').textContent = category;
  $('reveal').textContent = '';
  $('reveal').className = 'reveal';
  $('msg').textContent = '';
  $('hintBtn').disabled = false;
  $('passBtn').disabled = false;
  renderTiles(answer, false);
  input.disabled = false;
  input.value = '';
  input.focus();
  timer.start(LEVELS[state.level].time, () => finishQuestion(false, '시간 초과!'));
}

function renderTiles(answer, hint) {
  const cs = choseong(answer);
  $('tiles').innerHTML = [...cs].map((c, i) =>
    `<span class="tile${hint && i === 0 ? ' hinted' : ''}" style="animation-delay:${i * 0.06}s">${hint && i === 0 ? answer[0] : c}</span>`).join('');
}

async function submit() {
  if (state.locked) return;
  const w = input.value.replace(/\s/g, '');
  if (!w) return;
  const [answer] = state.questions[state.idx];

  if (w === answer) return finishQuestion(true);

  if (choseong(w) === choseong(answer) && isHangulWord(w)) {
    // 초성이 같은 다른 단어 → 사전에 있으면 정답 인정
    state.locked = true;
    timer.pause();
    $('msg').textContent = '사전 확인 중…';
    const session = state.session;
    const r = await Dict.check(w, true);
    if (session !== state.session) return;
    if (r.exists) return finishQuestion(true, `다른 정답 인정! (‘${w}’${r.source ? ` · ${r.source.includes('사전') || r.source === '우리말샘' ? `출처: 국립국어원 「${r.source}」` : r.source}` : ''})`);
    state.locked = false;
    timer.resume();
    return wrong(r.offline ? '준비된 정답이 아니에요' : `‘${w}’은(는) 사전에 없어요`);
  }
  wrong(choseong(w) !== choseong(answer) ? '초성이 달라요' : '땡!');
}

function wrong(msg) {
  Sound.buzz();
  $('msg').textContent = msg;
  input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
  input.select();
}

function finishQuestion(correct, note = '') {
  if (state.locked && !correct && note !== '시간 초과!' && note !== '패스') return;
  state.locked = true;
  timer.stop();
  input.disabled = true;
  $('hintBtn').disabled = true;
  $('passBtn').disabled = true;
  const [answer] = state.questions[state.idx];

  let gained = 0;
  if (correct) {
    const ratio = timer.left / timer.total;
    gained = Math.round((100 + 100 * ratio) * (state.hint ? 0.5 : 1));
    state.score += gained;
    $('score').textContent = state.score;
    Sound.ding();
  } else {
    Sound.buzz();
  }
  state.results.push({ answer, correct, gained });

  renderTiles(answer, false);
  $('tiles').querySelectorAll('.tile').forEach((t, i) => { t.textContent = answer[i]; t.classList.add(correct ? 'right' : 'wrong'); });
  $('reveal').className = `reveal ${correct ? 'right' : 'wrong'}`;
  $('reveal').textContent = correct ? `정답! +${gained}점` : `${note} 정답은 ‘${answer}’`;
  $('msg').textContent = correct && note ? note : '';

  const session = state.session;
  setTimeout(() => {
    if (session !== state.session) return;
    state.idx++;
    if (state.idx < state.questions.length) showQuestion();
    else endQuiz();
  }, correct ? 1300 : 2000);
}

function endQuiz() {
  const right = state.results.filter((r) => r.correct).length;
  const n = state.results.length;
  const comment = right === n ? '초성 천재 인정 👑' : right >= n * 0.7 ? '좀 치네?' : right >= n * 0.4 ? '나쁘지 않은데?' : '국어 공부 ㄱㄱ';
  const rows = state.results.map((r, i) =>
    `<tr style="animation-delay:${0.1 + i * 0.06}s"><td>${i + 1}</td><td>${escapeHtml(r.answer)}</td><td style="color:${r.correct ? '#2f5d50' : '#7b1e2e'}">${r.correct ? `+${r.gained}` : '✗'}</td></tr>`).join('');
  showModal(right >= n * 0.6 ? '🎉 퀴즈 끝 🎉' : '퀴즈 끝',
    `<p class="winner-name taunt">${state.score}점 · ${right}/${n} 정답</p><p class="hint">${comment}</p>
     <table id="resultTable"><thead><tr><th>#</th><th>정답</th><th>점수</th></tr></thead><tbody>${rows}</tbody></table>`,
    right >= n * 0.6);
}

// ---------- 이벤트 ----------
$('startBtn').addEventListener('click', startGame);
$('answerForm').addEventListener('submit', (e) => { e.preventDefault(); submit(); });
$('hintBtn').addEventListener('click', () => {
  if (state.locked || state.hint) return;
  state.hint = true;
  $('hintBtn').disabled = true;
  renderTiles(state.questions[state.idx][0], true);
  $('msg').textContent = '첫 글자 공개! (점수 절반)';
  input.focus();
});
$('passBtn').addEventListener('click', () => { if (!state.locked) finishQuestion(false, '패스'); });
$('backBtn').addEventListener('click', () => {
  state.session++;
  state.locked = true;
  timer.stop();
  $('game').classList.remove('active');
  $('setup').classList.add('active');
});
