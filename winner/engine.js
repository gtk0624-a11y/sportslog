/* 위너클럽 게스트데이 — 매칭 엔진 (화면과 상관없는 순수 계산만)
   © 김정환 · M.A.D.T (Moral And Digital Teacher)
   - 급수 값: 1=S(자강) 2=A 3=B 4=C 5=D 6=초심 (숫자가 작을수록 잘함)
   - 사람 객체: { id, lv, games, since, base }  since = 대기 시작 시각(작을수록 오래 기다림)
     base = 늦게 왔거나 쉬다 온 사람에게 붙는 출발 게임 수(공정 순서용, 실제 게임 수는 games)
*/
(function (root) {
  'use strict';
  var LV = ['', 'S', 'A', 'B', 'C', 'D', '초심'];
  function lvName(v) { return LV[v] || '?'; }

  function pairKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }

  /* 오늘 끝난 게임 기록으로 "같이 친 횟수 / 맞붙은 횟수" 표 만들기 */
  function buildHist(games) {
    var partner = {}, opp = {};
    (games || []).forEach(function (g) {
      if (!g || !g.a || !g.b) return;
      partner[pairKey(g.a[0], g.a[1])] = (partner[pairKey(g.a[0], g.a[1])] || 0) + 1;
      partner[pairKey(g.b[0], g.b[1])] = (partner[pairKey(g.b[0], g.b[1])] || 0) + 1;
      g.a.forEach(function (x) { g.b.forEach(function (y) { opp[pairKey(x, y)] = (opp[pairKey(x, y)] || 0) + 1; }); });
    });
    return { partner: partner, opp: opp };
  }

  /* 4명을 두 팀으로 나누는 3가지 방법 중 가장 고른 것 (급수 합 차이 + 같은 파트너 반복 피하기) */
  var SPLITS = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
  function splitCost(four, s, hist) {
    var A = [four[s[0][0]], four[s[0][1]]], B = [four[s[1][0]], four[s[1][1]]];
    var d = (A[0].lv + A[1].lv) - (B[0].lv + B[1].lv);
    var c = d * d * 4;
    if (hist) {
      c += (hist.partner[pairKey(A[0].id, A[1].id)] || 0) * 6;
      c += (hist.partner[pairKey(B[0].id, B[1].id)] || 0) * 6;
      A.forEach(function (x) { B.forEach(function (y) { c += (hist.opp[pairKey(x.id, y.id)] || 0) * 1.5; }); });
    }
    return { cost: c, a: A, b: B };
  }
  function bestSplit(four, hist, skip) {
    var all = SPLITS.map(function (s) { return splitCost(four, s, hist); });
    all.sort(function (x, y) { return x.cost - y.cost; });
    var r = all[(skip || 0) % 3];
    return { a: [r.a[0].id, r.a[1].id], b: [r.b[0].id, r.b[1].id], cost: r.cost };
  }

  /* 순서용 게임 수 = 실제 게임 수 + 출발 게임 수 */
  function eff(p) { return (p.games || 0) + (p.base || 0); }

  /* 공정 순서: 순서용 게임 수 적은 사람 → 오래 기다린 사람 */
  function fairSort(list) {
    return list.slice().sort(function (x, y) {
      return (eff(x) - eff(y)) || ((x.since || 0) - (y.since || 0));
    });
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* 랜덤: 게임 수가 가장 적은 층부터 채우고, 넘치는 층 안에서만 무작위 */
  function pickRandom(avail, rng) {
    var byG = {};
    avail.forEach(function (p) { var e = eff(p); (byG[e] = byG[e] || []).push(p); });
    var tiers = Object.keys(byG).map(Number).sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 0; i < tiers.length && out.length < 4; i++) {
      var t = shuffle(byG[tiers[i]], rng);
      while (t.length && out.length < 4) out.push(t.shift());
    }
    return out;
  }

  /* 수준별: 가장 먼저 쳐야 할 사람(기준)을 정하고, 게임 수가 비슷한 사람들 중 급수가 가까운 3명을 고름 */
  function pickLevel(avail, hist, rng) {
    var order = fairSort(avail);
    var anchor = order[0];
    var minG = eff(anchor);
    var pool = order.filter(function (p) { return p.id !== anchor.id && eff(p) <= minG + 1; });
    if (pool.length < 3) pool = order.slice(1);
    if (pool.length > 24) pool = pool.slice(0, 24); // 계산량 제한 (공정 순서 앞쪽 24명)
    var rank = {};
    order.forEach(function (p, i) { rank[p.id] = i; });
    var best = null;
    for (var i = 0; i < pool.length; i++)
      for (var j = i + 1; j < pool.length; j++)
        for (var k = j + 1; k < pool.length; k++) {
          var four = [anchor, pool[i], pool[j], pool[k]];
          var lvs = four.map(function (p) { return p.lv; });
          var range = Math.max.apply(null, lvs) - Math.min.apply(null, lvs);
          var c = range * range * 5;
          c += ((eff(pool[i]) - minG) + (eff(pool[j]) - minG) + (eff(pool[k]) - minG)) * 6;
          c += (rank[pool[i].id] + rank[pool[j].id] + rank[pool[k].id]) * 0.15; // 오래 기다린 사람 살짝 우선
          var sp = bestSplit(four, hist);
          c += sp.cost * 0.5 + rng() * 0.8;
          if (!best || c < best.c) best = { c: c, four: four };
        }
    return best ? best.four : null;
  }

  /* 다음 게임 1개 만들기. mode: 'level' | 'random'
     반환: { a:[id,id], b:[id,id] } 또는 null(4명 부족) */
  function makeGame(avail, mode, games, rng) {
    rng = rng || Math.random;
    if (!avail || avail.length < 4) return null;
    var hist = buildHist(games);
    var four = mode === 'random' ? pickRandom(avail, rng) : pickLevel(avail, hist, rng);
    if (!four || four.length < 4) return null;
    if (mode === 'random') {
      var sh = shuffle(four, rng);
      return { a: [sh[0].id, sh[1].id], b: [sh[2].id, sh[3].id] };
    }
    var sp = bestSplit(four, hist);
    return { a: sp.a, b: sp.b };
  }

  var api = { LV: LV, lvName: lvName, eff: eff, buildHist: buildHist, bestSplit: bestSplit, fairSort: fairSort, makeGame: makeGame };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WCEngine = api;
})(this);
