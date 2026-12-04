// =====================================================================
// 산타의 선물 배송기 (Santa's Gift Delivery) — 게임 규칙 엔진
// - DOM/렌더링/입력과 분리된 순수 로직 (논리 좌표계: 경기장 지름 640, 중심 = 0,0)
// - 모든 밸런스 수치는 SANTA_CONFIG 한 곳에서 관리
// =====================================================================
(function (root) {
  'use strict';

  const SANTA_CONFIG = {
    arena: { diameter: 640, margin: 18 },           // margin: 캔버스 안 외곽 이중 테두리 영역
    santa: { size: 18, hitRadius: 5, speed: 220, edgeInset: 9 },
    snowball: {
      size: 6, hitRadius: 2.5, baseSpeed: 140, speedGrowth: 1.1,
      spawnRadiusOffset: 2,                          // 경기장 외곽(반지름 + 2)에서 생성
      despawnMargin: 24,                             // 경기장을 완전히 벗어나면 제거
    },
    rudolph: {
      width: 32, height: 24, hitRadius: 8,           // 시각적 크기(32×24)보다 작은 충돌 판정
      dashSpeed: 300, appearTime: 0.5, warnTime: 1.2, waitTime: 2, leaveTime: 0.45,
      dashes: 2, rimInset: 14, minChord: 170, firstAt: 10, every: 15,
      avoidSantaArc: Math.PI / 3,                    // 등장 위치가 산타 바로 옆이 되지 않도록
    },
    gift: {
      size: 20, pickupRadius: 10, firstAt: 5,
      holdBase: 5, holdPerDelivery: 1,               // 필요 보유 시간 = 5 + 완료한 배송 수
      respawnDelay: 3,                               // 선물 상실 후 재생성까지
      spawnMaxRadiusRatio: 0.68, minDistFromSanta: 140, maxDistFromSanta: 380, safeDist: 46,
    },
    house: {
      size: 30, touchRadius: 13, radiusRatio: 0.8, centerRatio: 0.15, safeDist: 40,
      maxAngleShift: Math.PI / 5.5,                  // 반대 방향을 유지하는 범위 안에서만 미세 조정
    },
    lives: { base: 1, carrying: 2 },                 // 두 번째 목숨 = 눈덩이 1회 방어용 선물 보호막
    invuln: { hit: 2, delivery: 1 },                 // 눈덩이에 대해서만 적용 (루돌프 돌진은 항상 즉사)
    attacks: {
      basicFirstAt: 1, basicInterval: 1, doubleFrom: 5,
      specialEvery: 5, warnLead: 0.5,
      radialCount: 8, sequentialCount: 12, sequentialInterval: 0.12,
      cycle: ['radial', 'radialRudolph', 'sequential'],
    },
    goal: 5,
    countdown: 3,
    maxFrameDt: 0.1, stepDt: 1 / 120,
    maxCatchUp: 15,                                  // 백그라운드 제한으로 이보다 오래 멈추면 배송 실패
  };

  const TAU = Math.PI * 2;
  const hypot = Math.hypot;

  // 원점에서 선분 (ax,ay)-(bx,by) 까지의 최단 거리 (빠른 투사체의 충돌 누락 방지용 연속 판정)
  function distOriginToSegment(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let s = len2 > 1e-9 ? -(ax * dx + ay * dy) / len2 : 0;
    s = s < 0 ? 0 : s > 1 ? 1 : s;
    return hypot(ax + dx * s, ay + dy * s);
  }
  function distPointToSegment(px, py, ax, ay, bx, by) {
    return distOriginToSegment(ax - px, ay - py, bx - px, by - py);
  }
  const angleDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };

  function createSantaGame(cfg = SANTA_CONFIG, random = Math.random) {
    const R = cfg.arena.diameter / 2;
    const A = cfg.attacks;
    const g = {};
    let events = [];
    let uid = 0;
    const emit = (type, data = {}) => events.push({ type, t: g.t, ...data });

    function reset() {
      events = [];
      uid = 0;
      Object.assign(g, {
        t: 0,
        status: 'playing',                 // playing | failed | cleared
        santa: { x: 0, y: 0, px: 0, py: 0, face: 1, moving: false },
        lives: cfg.lives.base,
        carrying: false, carryStart: 0,
        invulnUntil: 0, invulnKind: null,
        delivered: 0,
        speedMult: 1,
        gift: null, house: null,
        giftRespawnAt: null, giftRespawned: false, giftsLost: 0,
        snowballs: [], rudolphs: [], warnings: [], sequences: [],
        nextBasic: A.basicFirstAt,
        nextSpecial: A.specialEvery,
        specialIndex: 0,
        pendingSpecial: null,
        firstGiftSpawned: false,
        nextGiftColor: 0,
        stats: { hits: 0, giftsLost: 0, snowballsFired: 0, rudolphs: 0, deathBy: null },
      });
      return g;
    }

    // ---------------- 생성 ----------------
    function spawnSnowball(angle, fireT) {
      const rr = R + cfg.snowball.spawnRadiusOffset;
      const x = Math.cos(angle) * rr, y = Math.sin(angle) * rr;
      let dx = g.santa.x - x, dy = g.santa.y - y;
      const d = hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      const sb = { id: ++uid, x, y, px: x, py: y, dx, dy, born: fireT };
      // 프레임 경계와 무관하게 정확한 발사 시각에서 출발한 것처럼 보정
      const lag = Math.max(0, g.t - fireT) * cfg.snowball.baseSpeed * g.speedMult;
      sb.x += dx * lag; sb.y += dy * lag; sb.px = x; sb.py = y;
      g.snowballs.push(sb);
      g.stats.snowballsFired++;
    }

    function pickRudolphAngle() {
      const sa = Math.atan2(g.santa.y, g.santa.x);
      const nearRim = hypot(g.santa.x, g.santa.y) > R * 0.35;
      for (let k = 0; k < 30; k++) {
        const a = random() * TAU;
        if (!nearRim || angleDiff(a, sa) > cfg.rudolph.avoidSantaArc) return a;
      }
      return sa + Math.PI;
    }

    function spawnRudolph(angle) {
      const rr = R - cfg.rudolph.rimInset;
      const x = Math.cos(angle) * rr, y = Math.sin(angle) * rr;
      g.rudolphs.push({
        id: ++uid, x, y, px: x, py: y,
        phase: 'appear', phaseT: g.t,
        heading: Math.atan2(-y, -x),
        dashesDone: 0, sx: x, sy: y, ex: x, ey: y, len: 0, traveled: 0,
        hitThisDash: false,
      });
      g.stats.rudolphs++;
      emit('rudolphAppear');
    }

    // 돌진 경로 확정: 경고선이 표시된 이후에는 절대 바뀌지 않음
    function lockRudolphPath(r) {
      const rr = R - cfg.rudolph.rimInset;
      const sx = r.x, sy = r.y;
      let ux = g.santa.x - sx, uy = g.santa.y - sy;
      let d = hypot(ux, uy);
      if (d < 30) { ux = -sx; uy = -sy; d = hypot(ux, uy) || 1; }
      ux /= d; uy /= d;
      // 현의 길이 = -2(S·u). 너무 짧으면 중심 쪽으로 회전해 최소 길이를 보장
      const sLen = hypot(sx, sy) || 1;
      const inx = -sx / sLen, iny = -sy / sLen;
      let c = ux * inx + uy * iny;
      const minC = Math.min(0.999, cfg.rudolph.minChord / (2 * rr));
      if (c < minC) {
        const side = (inx * uy - iny * ux) >= 0 ? 1 : -1;
        const ang = Math.acos(minC) * side;
        ux = inx * Math.cos(ang) - iny * Math.sin(ang);
        uy = inx * Math.sin(ang) + iny * Math.cos(ang);
        c = minC;
      }
      const len = 2 * rr * c;
      r.sx = sx; r.sy = sy;
      r.ex = sx + ux * len; r.ey = sy + uy * len;
      r.len = len; r.traveled = 0;
      r.heading = Math.atan2(uy, ux);
      r.hitThisDash = false;
      r.phase = 'warn'; r.phaseT = g.t;
      emit('rudolphWarn', { id: r.id });
    }

    // 위협도: 점 p 주변의 장애물까지 최소 거리
    function threatDist(x, y) {
      let m = Infinity;
      for (const sb of g.snowballs) m = Math.min(m, hypot(sb.x - x, sb.y - y));
      for (const r of g.rudolphs) {
        m = Math.min(m, hypot(r.x - x, r.y - y));
        if (r.phase === 'warn' || r.phase === 'dash') m = Math.min(m, distPointToSegment(x, y, r.sx, r.sy, r.ex, r.ey));
      }
      return m;
    }

    function spawnGift(respawn = false) {
      if (g.gift || g.carrying) return;           // 선물 중복 생성 방지
      g.giftRespawnAt = null;
      g.giftRespawned = respawn;
      const G = cfg.gift, s = g.santa;
      let best = null, bestScore = -Infinity;
      for (let k = 0; k < 60; k++) {
        const a = random() * TAU, rr = Math.sqrt(random()) * R * G.spawnMaxRadiusRatio;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        const ds = hypot(x - s.x, y - s.y);
        if (ds < G.minDistFromSanta || ds > G.maxDistFromSanta) continue;
        const th = Math.min(threatDist(x, y), 120);
        if (th >= G.safeDist && k > 8) { best = { x, y }; break; }
        if (th > bestScore) { bestScore = th; best = { x, y }; }
      }
      if (!best) { // 예외 상황: 산타 반대편 중간 지점
        const a = Math.atan2(s.y, s.x) + Math.PI;
        best = { x: Math.cos(a) * R * 0.45, y: Math.sin(a) * R * 0.45 };
      }
      g.gift = { ...best, born: g.t, color: g.nextGiftColor++ % 2 };
      emit('giftSpawn');
    }

    function spawnHouse() {
      const H = cfg.house, s = g.santa;
      const sr = hypot(s.x, s.y);
      const baseA = sr < R * H.centerRatio ? random() * TAU : Math.atan2(s.y, s.x) + Math.PI;
      const place = (a, ratio) => ({ x: Math.cos(a) * R * ratio, y: Math.sin(a) * R * ratio });
      let best = place(baseA, H.radiusRatio);
      let bestTh = threatDist(best.x, best.y);
      if (bestTh < H.safeDist) {
        const steps = [0.08, -0.08, 0.16, -0.16, 0.26, -0.26, H.maxAngleShift, -H.maxAngleShift];
        for (const ratio of [H.radiusRatio, H.radiusRatio - 0.07, H.radiusRatio + 0.05]) {
          for (const da of [0, ...steps]) {
            const p = place(baseA + da, ratio);
            const th = threatDist(p.x, p.y);
            if (th > bestTh + 1) { best = p; bestTh = th; }
            if (bestTh >= H.safeDist) break;
          }
          if (bestTh >= H.safeDist) break;
        }
      }
      g.house = { ...best, born: g.t };
      emit('houseSpawn');
    }

    // ---------------- 특수 공격 ----------------
    function prepareSpecial(at) {
      const kind = A.cycle[g.specialIndex % A.cycle.length];
      const count = kind === 'sequential' ? A.sequentialCount : A.radialCount;
      const offset = random() * TAU;
      const dir = random() < 0.5 ? 1 : -1;
      const angles = [];
      for (let i = 0; i < count; i++) angles.push(offset + dir * i * (TAU / count));
      const sp = { kind, at, angles, dir, rudolphAngle: kind === 'radialRudolph' ? pickRudolphAngle() : null };
      g.pendingSpecial = sp;
      g.warnings.push({ id: ++uid, kind, start: g.t, end: at, angles, dir, rudolphAngle: sp.rudolphAngle });
      emit('specialWarn', { kind });
    }

    function executeSpecial(sp) {
      if (sp.kind === 'sequential') {
        g.sequences.push({ angles: sp.angles, i: 0, nextT: sp.at });
      } else {
        for (const a of sp.angles) spawnSnowball(a, sp.at);
      }
      if (sp.kind === 'radialRudolph') spawnRudolph(sp.rudolphAngle);
      emit('special', { kind: sp.kind });
    }

    function runTimers() {
      // 기본 공격 (1초 간격, 5초 이후 2개씩 반대편에서)
      while (g.nextBasic <= g.t) {
        const ft = g.nextBasic;
        const a = random() * TAU;
        spawnSnowball(a, ft);
        if (ft >= A.doubleFrom) spawnSnowball(a + Math.PI, ft);
        g.nextBasic += A.basicInterval;
      }
      // 특수 공격 예고 (0.5초 전) 및 실행 (정확히 5초마다)
      if (!g.pendingSpecial && g.t >= g.nextSpecial - A.warnLead) prepareSpecial(g.nextSpecial);
      if (g.pendingSpecial && g.t >= g.pendingSpecial.at) {
        executeSpecial(g.pendingSpecial);
        g.pendingSpecial = null;
        g.specialIndex++;
        g.nextSpecial += A.specialEvery;
      }
      // 12방향 순차 발사
      for (const sq of g.sequences) {
        while (sq.i < sq.angles.length && sq.nextT <= g.t) {
          spawnSnowball(sq.angles[sq.i], sq.nextT);
          sq.i++;
          sq.nextT += A.sequentialInterval;
        }
      }
      g.sequences = g.sequences.filter((sq) => sq.i < sq.angles.length);
      g.warnings = g.warnings.filter((w) => g.t < w.end);
      // 첫 번째 선물 (정확히 5초)
      if (!g.firstGiftSpawned && g.t >= cfg.gift.firstAt) { g.firstGiftSpawned = true; spawnGift(); }
      // 선물 보호 → 배송지 등장 (공격 타이머와 독립된 미션 타이머, 필요 시간 = 5 + 배송 수)
      if (g.carrying && !g.house && g.t - g.carryStart >= requiredHold()) spawnHouse();
      // 선물 상실 3초 후 재생성
      if (g.giftRespawnAt !== null && g.t >= g.giftRespawnAt) spawnGift(true);
    }

    // ---------------- 이동 ----------------
    function moveSanta(dt, input) {
      const s = g.santa;
      s.px = s.x; s.py = s.y;
      let ix = input ? input.x || 0 : 0, iy = input ? input.y || 0 : 0;
      const m = hypot(ix, iy);
      if (m > 1) { ix /= m; iy /= m; }               // 대각선 이동 속도 정규화
      s.moving = m > 0.01;
      if (Math.abs(ix) > 0.05) s.face = ix > 0 ? 1 : -1;
      s.x += ix * cfg.santa.speed * dt;               // 관성·가속 없음
      s.y += iy * cfg.santa.speed * dt;
      const lim = R - cfg.santa.edgeInset;
      const d = hypot(s.x, s.y);
      if (d > lim) { s.x *= lim / d; s.y *= lim / d; } // 원형 경계 (벽을 따라 미끄러짐)
    }

    function moveSnowballs(dt) {
      const v = cfg.snowball.baseSpeed * g.speedMult * dt; // 기존 눈덩이에도 현재 배율 적용
      const lim = R + cfg.snowball.despawnMargin;
      for (const sb of g.snowballs) {
        sb.px = sb.x; sb.py = sb.y;
        sb.x += sb.dx * v; sb.y += sb.dy * v;
      }
      g.snowballs = g.snowballs.filter((sb) => !(hypot(sb.x, sb.y) > lim && sb.x * sb.dx + sb.y * sb.dy > 0));
    }

    function updateRudolphs(dt) {
      const C = cfg.rudolph;
      for (const r of g.rudolphs) {
        r.px = r.x; r.py = r.y;
        const el = g.t - r.phaseT;
        switch (r.phase) {
          case 'appear': if (el >= C.appearTime) lockRudolphPath(r); break;
          case 'warn': if (el >= C.warnTime) { r.phase = 'dash'; r.phaseT = g.t; emit('rudolphDash', { id: r.id }); } break;
          case 'dash': {
            r.traveled = Math.min(r.len, r.traveled + C.dashSpeed * dt);
            const k = r.len ? r.traveled / r.len : 1;
            r.x = r.sx + (r.ex - r.sx) * k; r.y = r.sy + (r.ey - r.sy) * k;
            if (r.traveled >= r.len) {
              r.dashesDone++;
              r.phase = r.dashesDone >= C.dashes ? 'leave' : 'wait';
              r.phaseT = g.t;
            }
            break;
          }
          case 'wait': if (el >= C.waitTime) lockRudolphPath(r); break;
          case 'leave': if (el >= C.leaveTime) r.dead = true; break;
        }
      }
      g.rudolphs = g.rudolphs.filter((r) => !r.dead);   // 두 번째 돌진 후 완전히 제거
    }

    function requiredHold() { return cfg.gift.holdBase + cfg.gift.holdPerDelivery * g.delivered; }

    // ---------------- 판정 ----------------
    function fail(cause) {
      if (g.status !== 'playing') return;
      g.lives = 0;
      g.status = 'failed';
      g.stats.deathBy = cause;
      emit('fail', { cause });
    }

    // 눈덩이 피격: 선물이 있으면 선물 보호막이 대신 맞고 선물을 잃음, 없으면 즉시 실패
    function hitBySnowball() {
      g.stats.hits++;
      if (!g.carrying) { fail('snowball'); return; }
      g.carrying = false;
      g.house = null;                             // 배송지 즉시 제거
      g.carryStart = 0;                           // 보유 시간 완전 초기화
      g.lives = cfg.lives.base;
      g.invulnUntil = g.t + cfg.invuln.hit;
      g.invulnKind = 'hit';
      g.giftRespawnAt = g.t + cfg.gift.respawnDelay;
      g.giftsLost++; g.stats.giftsLost++;
      emit('giftLost', { respawnAt: g.giftRespawnAt });
    }

    function checkMission() {
      const s = g.santa;
      if (g.gift && hypot(g.gift.x - s.x, g.gift.y - s.y) <= cfg.santa.hitRadius + cfg.gift.pickupRadius) {
        g.gift = null;
        g.carrying = true;
        g.carryStart = g.t;
        g.giftRespawned = false;
        g.lives = cfg.lives.carrying;
        emit('pickup', { hold: requiredHold() });
      }
      if (g.house && g.carrying && hypot(g.house.x - s.x, g.house.y - s.y) <= cfg.santa.hitRadius + cfg.house.touchRadius) {
        g.house = null;
        g.carrying = false;
        g.delivered++;
        g.lives = cfg.lives.base;
        g.speedMult = Math.pow(cfg.snowball.speedGrowth, g.delivered);
        if (g.delivered >= cfg.goal) {
          g.status = 'cleared';
          emit('deliver', { count: g.delivered, final: true });
          emit('clear');
          return;
        }
        g.invulnUntil = Math.max(g.invulnUntil, g.t + cfg.invuln.delivery);
        if (g.invulnUntil === g.t + cfg.invuln.delivery) g.invulnKind = 'delivery';
        emit('deliver', { count: g.delivered });
        spawnGift();
      }
    }

    function checkHazards() {
      const s = g.santa;
      const sbR = cfg.santa.hitRadius + cfg.snowball.hitRadius;
      for (let i = 0; i < g.snowballs.length && g.status === 'playing'; i++) {
        const sb = g.snowballs[i];
        // 산타 기준 상대 운동으로 이번 스텝 동안의 최근접 거리 계산
        const d = distOriginToSegment(sb.px - s.px, sb.py - s.py, sb.x - s.x, sb.y - s.y);
        if (d <= sbR && g.t >= g.invulnUntil) {
          g.snowballs.splice(i, 1); i--;          // 맞은 눈덩이는 즉시 소멸 → 중복 피격 없음
          hitBySnowball();
        }
      }
      const rdR = cfg.santa.hitRadius + cfg.rudolph.hitRadius;
      for (const r of g.rudolphs) {
        if (g.status !== 'playing') break;
        if (r.phase !== 'dash') continue;         // 경고·대기 중에는 판정 없음
        const d = distOriginToSegment(r.px - s.px, r.py - s.py, r.x - s.x, r.y - s.y);
        if (d <= rdR) fail('rudolph');            // 루돌프 돌진은 보호막·무적과 무관하게 즉사
      }
    }

    // ---------------- 한 스텝 ----------------
    function step(dt, input) {
      if (g.status !== 'playing') return g;
      g.t += dt;
      moveSanta(dt, input);
      runTimers();
      moveSnowballs(dt);
      updateRudolphs(dt);
      checkMission();
      if (g.status === 'playing') checkHazards();
      return g;
    }

    // 프레임 시간을 작은 고정 스텝으로 나눠 처리 (프레임 속도와 무관한 결과)
    // 일시정지가 없으므로 늦게 도착한 프레임(백그라운드 탭 등)도 실제 경과 시간만큼 따라잡음
    function advance(frameDt, input) {
      let left = Math.max(0, frameDt);
      if (left > cfg.maxCatchUp) { fail('background'); return g; }
      while (left > 1e-6 && g.status === 'playing') {
        const h = Math.min(cfg.stepDt, left);
        step(h, input);
        left -= h;
      }
      return g;
    }

    function drainEvents() { const e = events; events = []; return e; }

    reset();
    return { state: g, cfg, R, reset, step, advance, drainEvents, threatDist, requiredHold, fail };
  }

  const api = { SANTA_CONFIG, createSantaGame, distOriginToSegment };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
