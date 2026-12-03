// Vercel 서버리스 함수: 국립국어원 사전 API 프록시
// - API 키는 브라우저에 노출되지 않도록 서버 환경변수로만 사용합니다.
//   STDICT_KEY   : 표준국어대사전 Open API 키 (https://stdict.korean.go.kr/openapi/openApiInfo.do)
//   OPENDICT_KEY : (선택) 우리말샘 Open API 키 (https://opendict.korean.go.kr/service/openApiInfo) — 신조어가 더 많음
//
// GET /api/dict?action=check&word=사과        → { exists, source, def }
// GET /api/dict?action=start&ch=가,나          → { words: [...] }  (해당 글자로 시작하는 명사)

const SOURCES = [
  { name: '표준국어대사전', base: 'https://kdict.korean.go.kr/standard/api/search.do', env: 'STDICT_KEY' },
  { name: '우리말샘', base: 'https://opendict.korean.go.kr/api/search', env: 'OPENDICT_KEY' },
];

const clean = (w) => String(w || '').replace(/[\^\-\s]/g, '');
const isWord = (w) => /^[가-힣]{2,}$/.test(w);

async function query(src, key, params) {
  const url = `${src.base}?${new URLSearchParams({ key, req_type: 'json', advanced: 'y', ...params })}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (fate-games)' } });
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('응답 형식 오류'); }
    if (data.error) throw new Error(data.error.message || 'API 오류');
    const items = data.channel?.item || [];
    return items.map((it) => {
      const senses = Array.isArray(it.sense) ? it.sense : it.sense ? [it.sense] : [];
      const pos = it.pos || senses.map((s) => s.pos).filter(Boolean).join(',');
      return { word: clean(it.word), pos: pos || '', def: senses[0]?.definition || '' };
    });
  } finally {
    clearTimeout(timer);
  }
}

// '대명사', '의존 명사' 등은 제외하고 일반 명사만
const isNoun = (item) => item.pos.split(',').map((p) => p.trim()).includes('명사');

module.exports = async (req, res) => {
  const { action = '', word = '', ch = '' } = req.query || {};
  const active = SOURCES.map((s) => ({ ...s, key: process.env[s.env] })).filter((s) => s.key);
  if (!active.length) return res.status(503).json({ error: 'no-key' });

  try {
    if (action === 'check') {
      const w = clean(word);
      if (!isWord(w)) return res.json({ exists: false });
      const lookup = async (x) => {
        for (const src of active) {
          try {
            const items = await query(src, src.key, { q: x, method: 'exact', num: '20' });
            const hit = items.find((i) => i.word === x && isNoun(i));
            if (hit) return { source: src.name, def: hit.def };
          } catch (e) { /* 다음 사전으로 */ }
        }
        return null;
      };

      const hit = await lookup(w);
      if (hit) {
        res.setHeader('Cache-Control', 's-maxage=604800');
        return res.json({ exists: true, ...hit });
      }

      // 합성 명사 인정: 두 글자 이상 명사 두 개를 붙인 말 (예: 자학 + 개그 = 자학개그)
      if (w.length >= 4 && w.length <= 8) {
        const splits = [];
        for (let i = 2; i <= w.length - 2; i++) splits.push([w.slice(0, i), w.slice(i)]);
        const results = await Promise.all(splits.map(async ([a, b]) => {
          const [ha, hb] = await Promise.all([lookup(a), lookup(b)]);
          return ha && hb ? { a, b, ha, hb } : null;
        }));
        const ok = results.find(Boolean);
        if (ok) {
          res.setHeader('Cache-Control', 's-maxage=604800');
          return res.json({ exists: true, source: '합성어', def: `${ok.a}(${ok.ha.def}) + ${ok.b}(${ok.hb.def})` });
        }
      }
      res.setHeader('Cache-Control', 's-maxage=86400');
      return res.json({ exists: false });
    }

    if (action === 'start') {
      const chars = String(ch).split(',').filter((c) => /^[가-힣]$/.test(c)).slice(0, 2);
      const found = new Map();
      // 사전 API가 느려서(100개에 약 9초) 40개씩, 글자별로 동시에 요청
      // 결과가 가나다순이라 매번 다른 단어가 나오도록 무작위 페이지 → 비어 있으면 첫 페이지
      const fetchChar = async (src, c) => {
        const base = { q: c, method: 'start', num: '40', pos: '1', letter_s: '2' };
        for (const page of [1 + Math.floor(Math.random() * 8), 1]) {
          try {
            const items = await query(src, src.key, { ...base, start: String(page) });
            const good = items.filter((i) => isWord(i.word) && i.word.startsWith(c) && isNoun(i));
            if (good.length) return good;
          } catch (e) { return []; }
        }
        return [];
      };
      const lists = await Promise.all(active.flatMap((src) => chars.map((c) => fetchChar(src, c))));
      lists.flat().forEach((i) => { if (!found.has(i.word)) found.set(i.word, i.def); });
      res.setHeader('Cache-Control', 's-maxage=600');
      return res.json({ words: [...found].map(([w, def]) => ({ word: w, def })) });
    }

    return res.status(400).json({ error: 'bad-action' });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
