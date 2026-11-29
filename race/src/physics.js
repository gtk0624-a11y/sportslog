/* ============================================================
 * 꿈송이 레이스 - 물리 엔진 모듈 (Matter.js 필요)
 * 코스 생성 / 구슬 생성 / 한 스텝 진행 / 완주 판정 / 끼임 방지
 * UI와 분리되어 있어 노드에서도 테스트할 수 있습니다.
 * ============================================================ */
var GGRace = (function () {
  var M = (typeof Matter !== 'undefined') ? Matter : require('matter-js');
  var W = 720;            // 코스 폭(고정)
  var DT = 1000 / 120;    // 물리 1스텝 = 1/120초 (60fps 화면에서 프레임당 2스텝)

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function create(names, opts) {
    opts = opts || {};
    var preset = opts.preset || 'normal';
    var seed = opts.seed || ((Math.random() * 1e9) | 0);
    var rnd = mulberry(seed);
    var n = names.length;
    var R = n <= 24 ? 16 : (n <= 40 ? 14 : 12);   // 인원이 많으면 구슬을 작게
    var mode = opts.mode === 'seat' ? 'seat' : 'race';   // 'seat' = 자리 칸에 떨어뜨리기
    var cols = Math.min(Math.max(2, Math.min(10, opts.cols || 6)), n);
    var seat = null;

    var engine = M.Engine.create({ positionIterations: 8, velocityIterations: 6, enableSleeping: false });
    engine.gravity.y = 1.35;
    var world = engine.world;
    var statics = [];      // 그리기용 정적 물체 목록
    var spinners = [];     // 도는 막대

    function add(b, kind) { b.gg = { kind: kind }; M.Composite.add(world, b); return b; }

    function bar(x1, y1, x2, y2, th, kind) {
      var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
      var len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
      var b = M.Bodies.rectangle(cx, cy, len, th, { isStatic: true, angle: ang, friction: 0.01, frictionStatic: 0, restitution: 0.25 });
      add(b, kind || 'bar'); b.gg.seg = [x1, y1, x2, y2, th]; statics.push(b);
      // 막대 끝을 둥글게 (구슬이 모서리에 걸리지 않게)
      [[x1, y1], [x2, y2]].forEach(function (p) {
        var c = M.Bodies.circle(p[0], p[1], th / 2, { isStatic: true, friction: 0.01, frictionStatic: 0, restitution: 0.25 });
        add(c, 'cap'); statics.push(c);
      });
      return b;
    }
    function peg(x, y, r, kind, rest) {
      var b = M.Bodies.circle(x, y, r, { isStatic: true, friction: 0.01, frictionStatic: 0, restitution: rest == null ? 0.35 : rest });
      add(b, kind || 'peg'); statics.push(b); return b;
    }

    // 출발 대기칸: 이름표가 겹치지 않도록 구슬 사이를 넓게 벌려서 세움
    var slotW = Math.max(2 * R + 2, 62), rowH = 2 * R + 20;
    var perRow = Math.floor((W - 30) / slotW);
    var rowsNeeded = Math.ceil(n / perRow);
    var PEN_H = Math.max(170, rowsNeeded * rowH + 50);

    var y = 0;
    // ---- 0. 출발 대기칸 ----
    var gate = M.Bodies.rectangle(W / 2, PEN_H + 10, W, 20, { isStatic: true, friction: 0.01 });
    add(gate, 'gate');
    y = PEN_H + 20;

    // ---- 구간 빌더 ----
    function secPegs(rows) {
      var sx = 96, gapY = 74;
      y += 30;
      for (var i = 0; i < rows; i++) {
        var odd = i % 2 === 1;
        for (var x = odd ? 0 : 48; x <= W; x += sx) {
          peg(x + (rnd() - 0.5) * 14, y + i * gapY + (rnd() - 0.5) * 10, 9, 'peg');
        }
      }
      y += rows * gapY + 40;
    }
    function secFunnel() {
      var gap = Math.round(R * 4.2), h = 120;
      bar(0, y, W / 2 - gap / 2, y + h, 18, 'bar');
      bar(W, y, W / 2 + gap / 2, y + h, 18, 'bar');
      y += h + 70;
    }
    function secSpin(rows) {
      var stepY = 190, len = 250;
      for (var i = 0; i < rows; i++) {
        var cy = y + 100 + i * stepY;
        [[190, 1], [530, -1]].forEach(function (d) {
          var dir = d[1] * (i % 2 === 0 ? 1 : -1);
          var b = M.Bodies.rectangle(d[0], cy, len, 14, { density: 0.5, friction: 0.01, frictionStatic: 0, frictionAir: 0, restitution: 0.3 });
          b.gg = { kind: 'spin' };
          M.Body.setAngle(b, rnd() * Math.PI);
          M.Composite.add(world, b);
          spinners.push({ body: b, cx: d[0], cy: cy, w: dir * (0.021 + rnd() * 0.006) });
          statics.push(b);
        });
      }
      y += rows * stepY + 120;
    }
    function secRamps(count) {
      var L = W - 170, drop = L * Math.tan(14 * Math.PI / 180);
      y += 30;
      for (var i = 0; i < count; i++) {
        var yy = y + i * (drop + 130);
        if (i % 2 === 0) bar(0, yy, L, yy + drop, 16, 'bar');
        else bar(W, yy, W - L, yy + drop, 16, 'bar');
      }
      y += count * (drop + 130) + 60;
    }
    function secBumpers(rows) {
      y += 40;
      for (var i = 0; i < rows; i++) {
        var xs = i % 2 === 0 ? [130, 360, 590] : [245, 475];
        xs.forEach(function (x) { peg(x + (rnd() - 0.5) * 20, y + i * 140, 26, 'bumper', 1.0); });
      }
      y += rows * 140 + 60;
    }
    var finishY = 0;
    function secFinish() {
      var gap = Math.round(R * 6), h = 120, cx = W / 2;
      bar(0, y, cx - gap / 2, y + h, 18, 'bar');
      bar(W, y, cx + gap / 2, y + h, 18, 'bar');
      var laneTop = y + h, laneBot = laneTop + 260;
      bar(cx - gap / 2, laneTop, cx - gap / 2, laneBot, 14, 'lane');
      bar(cx + gap / 2, laneTop, cx + gap / 2, laneBot, 14, 'lane');
      finishY = laneTop + 170;
      y = laneBot;
    }

    // ---- 자리 칸 구역: 분단(열)마다 칸막이를 세우고, 정원이 차면 뚜껑을 덮음 ----
    function secSeat() {
      var cw = W / cols, caps = [], counts = [];
      for (var c = 0; c < cols; c++) { caps.push(Math.floor(n / cols) + (c < n % cols ? 1 : 0)); counts.push(0); }
      y += 30;
      var entryY = y;
      var perLayer = Math.max(1, Math.floor((cw - 12) / (2 * R + 2)));
      var maxCap = Math.max.apply(null, caps);
      var colH = (Math.ceil(maxCap / perLayer) + 1) * (2 * R + 3) + 60;
      for (var k = 1; k < cols; k++) bar(k * cw, entryY, k * cw, entryY + colH, 10, 'divider');
      bar(0, entryY + colH, W, entryY + colH, 16, 'floor');
      seat = { entryY: entryY, cw: cw, caps: caps, counts: counts, colH: colH, cols: cols };
      finishY = entryY;
      y = entryY + colH + 40;
    }
    function addLid(c) {
      var lid = M.Bodies.rectangle((c + 0.5) * seat.cw, seat.entryY - R - 14, seat.cw - 8, 12, { isStatic: true, friction: 0.01, restitution: 0.3 });
      add(lid, 'lid'); lid.gg.col = c; statics.push(lid);
    }
    function nearestOpen(x) {
      var best = -1, bd = 1e9;
      for (var c = 0; c < cols; c++) {
        if (seat.counts[c] >= seat.caps[c]) continue;
        var d = Math.abs(x - (c + 0.5) * seat.cw); if (d < bd) { bd = d; best = c; }
      }
      return best;
    }
    var tail = mode === 'seat' ? function () { secPegs(5); secSeat(); } : secFinish;

    if (preset === 'short') {
      secPegs(6); secFunnel(); secSpin(2); secRamps(2); tail();
    } else if (preset === 'long') {
      secPegs(9); secFunnel(); secSpin(3); secRamps(4); secFunnel(); secSpin(3); secRamps(4); secBumpers(4); tail();
    } else {
      secPegs(8); secFunnel(); secSpin(3); secRamps(4); secBumpers(3); tail();
    }
    var height = y + 300;

    // ---- 벽 ----
    var wl = M.Bodies.rectangle(-30, height / 2, 60, height + 400, { isStatic: true, friction: 0, restitution: 0.2 });
    var wr = M.Bodies.rectangle(W + 30, height / 2, 60, height + 400, { isStatic: true, friction: 0, restitution: 0.2 });
    var ceil = M.Bodies.rectangle(W / 2, -60, W + 200, 60, { isStatic: true });
    add(wl, 'wall'); add(wr, 'wall'); add(ceil, 'ceil');

    // ---- 구슬 만들기: 대기칸 안에 격자로 놓고 순서를 무작위로 섞음 ----
    var slots = [];
    for (var s = 0; s < n; s++) {
      var row = Math.floor(s / perRow), col = s % perRow;
      var inRow = Math.min(perRow, n - row * perRow);
      var startX = (W - inRow * slotW) / 2 + slotW / 2 + (row % 2 ? slotW / 4 : -slotW / 4);
      slots.push({ x: Math.min(W - R - 2, Math.max(R + 2, startX + col * slotW)), y: PEN_H - R - 2 - row * rowH });
    }
    for (var k = slots.length - 1; k > 0; k--) {         // 피셔-예이츠 셔플
      var j = Math.floor(rnd() * (k + 1)); var tmp = slots[k]; slots[k] = slots[j]; slots[j] = tmp;
    }
    var marbles = names.map(function (nm, i) {
      var b = M.Bodies.circle(slots[i].x + (rnd() - 0.5) * 2, slots[i].y, R, {
        restitution: 0.5, friction: 0.01, frictionStatic: 0, frictionAir: 0.012, density: 0.002
      });
      b.gg = { kind: 'marble' };
      M.Composite.add(world, b);
      return { body: b, name: nm, idx: i, done: false, rank: 0, time: 0, still: 0, lastX: b.position.x, lastY: b.position.y, doneAt: 0, gone: false };
    });

    var race = {
      W: W, R: R, height: height, finishY: finishY, penH: PEN_H, seed: seed, preset: preset,
      engine: engine, statics: statics, spinners: spinners, marbles: marbles, gate: gate,
      started: false, time: 0, steps: 0, doneCount: 0, ranking: [], over: false,
      stopAfter: opts.stopAfter || n,                  // 상위 K명만 뽑는 모드
      mode: mode, cols: cols, seat: seat,
      onFinish: null, onBump: null, shakeCooldown: 0
    };

    M.Events.on(engine, 'collisionStart', function (ev) {
      if (!race.onBump) return;
      var best = 0;
      ev.pairs.forEach(function (p) {
        var a = p.bodyA, b = p.bodyB;
        if ((a.gg && a.gg.kind === 'marble') || (b.gg && b.gg.kind === 'marble')) {
          var v = (a.gg && a.gg.kind === 'marble' ? Math.hypot(a.velocity.x, a.velocity.y) : 0);
          var v2 = (b.gg && b.gg.kind === 'marble' ? Math.hypot(b.velocity.x, b.velocity.y) : 0);
          best = Math.max(best, v, v2);
        }
      });
      if (best > 3) race.onBump(best);
    });

    race.start = function () {
      if (race.started) return;
      race.started = true;
      M.Composite.remove(world, gate);
      // 출발 직전 아주 작은 흔들림 → 매번 다른 결과
      marbles.forEach(function (m) { M.Body.setVelocity(m.body, { x: (rnd() - 0.5) * 2, y: rnd() * 1.5 }); });
    };

    // 판 흔들기: 남은 구슬 전체에 무작위 힘 (모두에게 똑같은 규칙)
    race.shake = function () {
      if (!race.started || race.over || race.shakeCooldown > 0) return false;
      race.shakeCooldown = 3000;
      marbles.forEach(function (m) {
        if (m.done) return;
        M.Body.setVelocity(m.body, { x: (rnd() - 0.5) * 12, y: m.body.velocity.y - 2 - rnd() * 3 });
      });
      return true;
    };

    race.active = function () { return marbles.filter(function (m) { return !m.done; }); };
    race.leader = function () {
      var best = null;
      marbles.forEach(function (m) { if (!m.done && (!best || m.body.position.y > best.body.position.y)) best = m; });
      return best;
    };

    race.step = function () {
      // 도는 막대는 위치를 고정하고 회전만 시킴
      for (var i = 0; i < spinners.length; i++) {
        var sp = spinners[i];
        M.Body.setPosition(sp.body, { x: sp.cx, y: sp.cy });
        M.Body.setVelocity(sp.body, { x: 0, y: 0 });
        M.Body.setAngularVelocity(sp.body, sp.w);
      }
      M.Engine.update(engine, DT);
      race.steps++;
      if (race.started) race.time += DT;
      if (race.shakeCooldown > 0) race.shakeCooldown = Math.max(0, race.shakeCooldown - DT);

      for (var q = 0; q < marbles.length; q++) {
        var m = marbles[q], b = m.body, p = b.position;
        if (m.done) {
          if (!m.seated && !m.gone && race.time - m.doneAt > 2500) { m.gone = true; M.Composite.remove(world, b); }
          continue;
        }
        // 속도 제한(뚫고 지나가기 방지) + 벽 이탈 보정
        var v = Math.hypot(b.velocity.x, b.velocity.y);
        if (v > 10) M.Body.setVelocity(b, { x: b.velocity.x * 10 / v, y: b.velocity.y * 10 / v });
        if (p.x < R * 0.5 || p.x > W - R * 0.5) M.Body.setPosition(b, { x: Math.min(W - R, Math.max(R, p.x)), y: p.y });
        if (mode === 'seat') {
          // 자리 칸 모드: 구슬이 칸 입구를 지나면 그 분단(열)에 앉은 것으로 확정
          if (race.started && !race.over && p.y > seat.entryY) {
            var c = Math.min(cols - 1, Math.max(0, Math.floor(p.x / seat.cw)));
            if (seat.counts[c] >= seat.caps[c]) {      // 같은 순간에 정원 초과(드묾) → 가장 가까운 빈 분단으로 옮김
              c = nearestOpen(p.x);
              M.Body.setPosition(b, { x: (c + 0.5) * seat.cw, y: p.y });
              M.Body.setVelocity(b, { x: 0, y: 2 });
            }
            m.done = true; m.seated = true; m.col = c; m.row = seat.counts[c]++;
            m.rank = ++race.doneCount; m.time = race.time; m.doneAt = race.time;
            race.ranking.push(m);
            if (seat.counts[c] >= seat.caps[c]) addLid(c);
            if (race.doneCount >= n) race.over = true;
            if (race.onFinish) race.onFinish(m, m.rank);
          } else if (race.started && p.y > seat.entryY - 7 * R) {
            // 이미 찬 분단 위에 올라탄 구슬은 빈 분단 쪽으로 살짝 밀어 줌 (모든 구슬 동일 규칙)
            var cc = Math.min(cols - 1, Math.max(0, Math.floor(p.x / seat.cw)));
            if (seat.counts[cc] >= seat.caps[cc]) {
              var tgt = nearestOpen(p.x);
              if (tgt >= 0) M.Body.applyForce(b, p, { x: (tgt + 0.5) * seat.cw > p.x ? b.mass * 0.0016 : -b.mass * 0.0016, y: 0 });
            }
          }
        } else if (race.started && !race.over && p.y > finishY) {
          m.done = true; m.rank = ++race.doneCount; m.time = race.time; m.doneAt = race.time;
          b.collisionFilter.mask = 0;
          race.ranking.push(m);
          if (race.doneCount >= race.stopAfter || race.doneCount >= n) race.over = true;
          if (race.onFinish) race.onFinish(m, m.rank);
        }
      }
      // 끼임 방지: 0.5초마다 위치를 보고, 3.5초 이상 거의 안 움직이면 톡 쳐 줌
      if (race.started && race.steps % 60 === 0) {
        for (var z = 0; z < marbles.length; z++) {
          var mm = marbles[z];
          if (mm.done) continue;
          var d = Math.hypot(mm.body.position.x - mm.lastX, mm.body.position.y - mm.lastY);
          mm.still = d < 8 ? mm.still + 1 : 0;
          mm.lastX = mm.body.position.x; mm.lastY = mm.body.position.y;
          if (mm.still >= 5) {
            mm.still = 0;
            M.Body.setVelocity(mm.body, { x: (rnd() - 0.5) * 8, y: -2 - rnd() * 3 });
          }
        }
      }
    };

    return race;
  }

  return { create: create, W: W, DT: DT };
})();
if (typeof module !== 'undefined') module.exports = GGRace;
