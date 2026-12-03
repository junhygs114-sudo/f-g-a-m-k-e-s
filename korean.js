// ===== 한글 유틸 / 사전 연결 / 제한시간 타이머 =====
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const isHangulWord = (w) => /^[가-힣]{2,}$/.test(w);

function choseong(word) {
  return [...word].map((ch) => {
    const c = ch.charCodeAt(0) - 0xac00;
    return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
  }).join('');
}

// 두음법칙: 녀→여, 뇨→요, 뉴→유, 니→이 / 라→나, 래→내, 로→노, 루→누, 르→느 / 랴→야, 려→여, 례→예, 료→요, 류→유, 리→이
function dueum(ch) {
  const c = ch.charCodeAt(0) - 0xac00;
  if (c < 0 || c >= 11172) return null;
  const cho = Math.floor(c / 588), jung = Math.floor((c % 588) / 28), jong = c % 28;
  let nc = null;
  if (cho === 5) nc = [2, 6, 7, 12, 17, 20].includes(jung) ? 11 : 2;        // ㄹ → ㅇ / ㄴ
  else if (cho === 2 && [6, 7, 12, 17, 20].includes(jung)) nc = 11;          // ㄴ → ㅇ
  return nc === null ? null : String.fromCharCode(0xac00 + nc * 588 + jung * 28 + jong);
}

// 이 단어 다음에 올 수 있는 첫 글자들
function nextChars(word) {
  const last = word[word.length - 1];
  const d = dueum(last);
  return d ? [last, d] : [last];
}

// 받침 유무에 따라 (으)로 / 을를 등
function josa(word, withJong, withoutJong) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 ? withJong : withoutJong;
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

// ---------- 사전 ----------
const MEME_SET = new Set(MEMES);
const LOCAL_SET = new Set([...BASIC_WORDS, ...MEMES, ...Object.values(QUIZ).flat().map(([w]) => w)]);

const Dict = {
  status: location.protocol.startsWith('http') ? 'unknown' : 'offline', // 'online' | 'offline' | 'unknown'
  listeners: [],
  onStatus(fn) { this.listeners.push(fn); fn(this.status); },
  setStatus(s) { if (this.status !== s) { this.status = s; this.listeners.forEach((f) => f(s)); } },

  async api(params) {
    const r = await withTimeout(fetch(`/api/dict?${new URLSearchParams(params)}`), params.action === 'start' ? 22000 : 12000);
    if (!r.ok) throw new Error(`http ${r.status}`);
    return r.json();
  },

  // 서버 연결 확인 (페이지 열 때 한 번)
  async ping() {
    if (this.status === 'offline') return;
    try { await this.api({ action: 'check', word: '사과' }); this.setStatus('online'); }
    catch { this.setStatus('offline'); }
  },

  // strict=false 이면 사전 서버가 없을 때 한글 단어를 관대하게 인정
  // 반환: { exists, source, def, link, parts? }  — source/link 는 화면에 출처로 표시
  async check(word, strict = true) {
    const local = () => (MEME_SET.has(word) ? { exists: true, source: '인터넷 밈 (자체 목록)' }
      : LOCAL_SET.has(word) ? { exists: true, source: '내장 단어장' } : null);
    if (this.status !== 'offline') {
      try {
        const d = await this.api({ action: 'check', word });
        this.setStatus('online');
        if (d.exists) return { exists: true, source: d.source, def: d.def, link: d.link, parts: d.parts };
        return local() || { exists: false };
      } catch (e) {
        // 키 없음(503)·서버 없음일 때만 미연결로 전환, 느린 응답은 이번만 건너뜀
        if (/http 50[34]|http 404|Failed to fetch/.test(String(e.message))) this.setStatus('offline');
      }
    }
    return local() || (strict ? { exists: false, offline: true } : { exists: true, lenient: true });
  },

  // 주어진 글자들로 시작하는 단어 목록 [{word, def, source, link}]
  async startWith(chars) {
    const map = new Map();
    for (const w of LOCAL_SET) {
      if (chars.some((c) => w.startsWith(c))) map.set(w, { word: w, source: MEME_SET.has(w) ? '인터넷 밈 (자체 목록)' : '내장 단어장' });
    }
    if (this.status !== 'offline') {
      try {
        const d = await this.api({ action: 'start', ch: chars.join(',') });
        this.setStatus('online');
        d.words.forEach((w) => map.set(w.word, w));
      } catch { /* 느린 응답 등 일시적 실패 → 내장 단어로 진행 */ }
    }
    return [...map.values()];
  },
};

// ---------- 제한시간 타이머 ----------
class Countdown {
  constructor(bar, label, { tick = true, danger = 3000 } = {}) {
    this.bar = bar; this.label = label; this.raf = null; this.left = 0; this.tick = tick; this.danger = danger;
  }

  start(sec, onEnd) {
    this.total = sec * 1000;
    this.resume(this.total, onEnd);
  }

  // 시작 후 지난 시간(초)
  get elapsed() { return (this.total - this.left) / 1000; }

  resume(ms = this.left, onEnd = this.onEnd) {
    this.stop();
    this.onEnd = onEnd;
    this.end = performance.now() + ms;
    let lastSec = null;
    const loop = () => {
      this.left = Math.max(0, this.end - performance.now());
      this.bar.style.width = `${(this.left / this.total) * 100}%`;
      this.bar.classList.toggle('danger', this.left < this.danger);
      const s = Math.ceil(this.left / 1000);
      this.label.textContent = `${s}초`;
      if (this.tick && s !== lastSec && s <= 3 && s > 0) Sound.tick();
      lastSec = s;
      if (this.left <= 0) { this.stop(); this.onEnd?.(); }
    };
    // rAF 대신 setInterval: 다른 탭에 가 있어도 시간이 계속 흐름
    this.raf = setInterval(loop, 50);
    loop();
  }

  pause() { if (this.raf) { clearInterval(this.raf); this.raf = null; } }
  stop() { this.pause(); }
  get running() { return !!this.raf; }
}

// ---------- 사전 출처 표시 (국립국어원 CC BY-SA 2.0 KR) ----------
const DICT_HOME = { '표준국어대사전': 'https://stdict.korean.go.kr', '우리말샘': 'https://opendict.korean.go.kr' };
const cleanDef = (d) => String(d || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const safeUrl = (u) => (/^https:\/\/[a-z.]*korean\.go\.kr\//.test(u || '') ? u : '');

function creditLink(source, link) {
  if (!DICT_HOME[source]) return `<span class="credit">${escapeHtml(source || '')}</span>`;
  const url = safeUrl(link) || DICT_HOME[source];
  return `<a class="credit" href="${escapeHtml(url)}" target="_blank" rel="noopener">출처: 국립국어원 「${source}」</a>`;
}

// 뜻풀이(원문 그대로) + 출처 HTML
function dictInfoHtml(info) {
  if (!info) return '';
  if (info.parts) {
    return `<div class="src">합성어</div>` + info.parts.map((p) =>
      `<div class="def"><b>${escapeHtml(p.word)}</b>: ${escapeHtml(cleanDef(p.def))} ${creditLink(p.source, p.link)}</div>`).join('');
  }
  const d = cleanDef(info.def);
  return `${d ? `<div class="def">${escapeHtml(d)}</div>` : ''}${info.source ? `<div class="src">${creditLink(info.source, info.link)}</div>` : ''}`;
}
