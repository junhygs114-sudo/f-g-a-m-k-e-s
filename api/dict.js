// Vercel 서버리스 함수: 국립국어원 사전 API 프록시
// - API 키는 브라우저에 노출되지 않도록 서버 환경변수로만 사용합니다.
//   STDICT_KEY   : 표준국어대사전 Open API 키 (https://stdict.korean.go.kr)
//   OPENDICT_KEY : 우리말샘 Open API 키 (https://opendict.korean.go.kr) — 신조어가 더 많음
// - 사전 데이터 출처: 국립국어원 「표준국어대사전」·「우리말샘」 (CC BY-SA 2.0 KR)
//   응답에 출처(source)와 원문 링크(link)를 함께 돌려주고, 화면에 반드시 표시합니다.
//
// GET /api/dict?action=check&word=사과   → { exists, source, def, link, parts? }
// GET /api/dict?action=start&ch=가,나     → { words: [{ word, def, source, link }] }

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
    // 표준국어대사전: item.pos + item.sense(객체) / 우리말샘: item.sense[](각각 pos 포함)
    return items.map((it) => {
      const senses = Array.isArray(it.sense) ? it.sense : it.sense ? [it.sense] : [];
      const noun = senses.find((s) => s.pos === '명사') || senses[0] || {};
      const pos = it.pos || senses.map((s) => s.pos).filter(Boolean).join(',');
      return { word: clean(it.word), pos: pos || '', def: noun.definition || '', link: noun.link || '', source: src.name };
    });
  } finally {
    clearTimeout(timer);
  }
}

// '대명사', '의존 명사' 등은 제외하고 일반 명사만
const isNoun = (item) => item.pos.split(',').map((p) => p.trim()).includes('명사');
const pick = (i) => ({ source: i.source, def: i.def, link: i.link });

module.exports = async (req, res) => {
  const { action = '', word = '', ch = '' } = req.query || {};
  const active = SOURCES.map((s) => ({ ...s, key: process.env[s.env] })).filter((s) => s.key);
  if (!active.length) return res.status(503).json({ error: 'no-key' });

  try {
    if (action === 'check') {
      const w = clean(word);
      if (!isWord(w)) return res.json({ exists: false });

      // 두 사전을 동시에 찾고, 표준국어대사전을 우선
      const lookup = async (x) => {
        const found = await Promise.all(active.map(async (src) => {
          try {
            const items = await query(src, src.key, { q: x, method: 'exact', num: '20' });
            return items.find((i) => i.word === x && isNoun(i)) || null;
          } catch { return null; }
        }));
        const hit = found.find(Boolean);
        return hit ? pick(hit) : null;
      };

      const hit = await lookup(w);
      if (hit) {
        res.setHeader('Cache-Control', 's-maxage=604800');
        return res.json({ exists: true, ...hit });
      }

      // 합성 명사: 두 글자 이상 명사 두 개를 붙인 말 (예: 자학 + 개그)
      if (w.length >= 4 && w.length <= 8) {
        const splits = [];
        for (let i = 2; i <= w.length - 2; i++) splits.push([w.slice(0, i), w.slice(i)]);
        const results = await Promise.all(splits.map(async ([a, b]) => {
          const [ha, hb] = await Promise.all([lookup(a), lookup(b)]);
          return ha && hb ? [{ word: a, ...ha }, { word: b, ...hb }] : null;
        }));
        const parts = results.find(Boolean);
        if (parts) {
          res.setHeader('Cache-Control', 's-maxage=604800');
          return res.json({ exists: true, source: '합성어', parts });
        }
      }
      res.setHeader('Cache-Control', 's-maxage=86400');
      return res.json({ exists: false });
    }

    if (action === 'start') {
      const chars = String(ch).split(',').filter((c) => /^[가-힣]$/.test(c)).slice(0, 2);
      // 사전 API가 느릴 때가 있어 40개씩, 사전·글자별로 동시에 요청
      // 결과가 가나다순이라 매번 다른 단어가 나오도록 무작위 페이지 → 비어 있으면 첫 페이지
      const fetchChar = async (src, c) => {
        const base = { q: c, method: 'start', num: '40', pos: '1', letter_s: '2' };
        for (const page of [1 + Math.floor(Math.random() * 8), 1]) {
          try {
            const items = await query(src, src.key, { ...base, start: String(page) });
            const good = items.filter((i) => isWord(i.word) && i.word.startsWith(c) && isNoun(i));
            if (good.length) return good;
          } catch { return []; }
        }
        return [];
      };
      const lists = await Promise.all(active.flatMap((src) => chars.map((c) => fetchChar(src, c))));
      const found = new Map();
      lists.flat().forEach((i) => { if (!found.has(i.word)) found.set(i.word, { word: i.word, ...pick(i) }); });
      res.setHeader('Cache-Control', 's-maxage=600');
      return res.json({ words: [...found.values()] });
    }

    return res.status(400).json({ error: 'bad-action' });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
};
