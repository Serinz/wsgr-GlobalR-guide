/* 지점별 추천 편성 (사용자 결정 12-24, 도감확장_구상 7-4-3). calc.js 뒤에 읽는다. DOM 을 쓰지 않는다
   분기 규칙은 boss_route.py 와 같다: 선택지를 지점 번호 차례로 보아 조건을 need 개 이상 채운 첫 길로 확정, 없으면 가중치 무작위.
   고르는 차례: 도달 확률 → 그 지점까지의 전투 수(공습 0.5) → 기준 점수.
   기준 점수는 함선끼리 견주기 위한 자일 뿐 피해량이 아니다 */
const Rec = (() => {
  /* 수치 조건: 종류 → [수치 이름, 방향] */
  const NUM = {1:['level',1], 2:['level',-1], 9:['flag_level',1], 14:['radar',1], 27:['luck',1], 28:['luck',-1], 15:['flag_speed',1], 16:['flag_speed',-1],
    17:['min_speed',1], 18:['min_speed',-1], 19:['max_speed',1], 20:['max_speed',-1], 21:['avg_speed',1], 22:['avg_speed',-1]};
  const UNIT = {level:100, radar:100, luck:50, flag_level:50, flag_speed:5, min_speed:5, max_speed:5, avg_speed:3}, EPS = 1e-6;
  const COST = {1:1, 2:1, 7:1, 11:1, 10:.5};                       // 전투 수로 셈하는 지점 종류
  const KIND = {3:'자원', 4:'빈칸', 5:'손실'};
  const START = '출발';

  /* d = data/<해역>.json, closed(from, to) = 지금 격파·주둔 상태에서 닫힌 길인지 */
  function graph(d, closed = () => false){
    const id = Object.fromEntries(d.nodes.map(n => [n.letter, n.id])), G = {};
    d.nodes.forEach(n => {
      const b = [...n.branches].sort((x, y) => id[x.to] - id[y.to]);
      G[n.letter] = {n, unk:n.unk, one:b.length <= 1, out:b.filter(x => !closed(n.letter, x.to)).map(x => ({to:x.to, need:x.need, w:x.weight || 0, conds:x.conds}))};
    });
    return G;
  }
  const ck = c => `${c.type}:${c.num}:${c.shipType || 0}`;
  function step(g, T){
    const o = g.out;
    if (!o.length || g.unk) return [];      // unk = 조건을 아직 모르는 갈림: 거기까지만 계산한다
    if (g.one) return [{to:o[0].to, p:1}];
    const x = o.find(c => c.need > 0 && c.conds.filter(T).length >= c.need);
    if (x) return [{to:x.to, p:1, by:x.conds.filter(T)}];
    const t = o.reduce((s, c) => s + c.w, 0);
    return o.map(c => ({to:c.to, p:t ? c.w / t : 1 / o.length})).filter(c => c.p > 0);
  }
  /* 도달 확률 p 와, 도달했을 때의 평균 전투 수 b */
  function reach(G, target, T){
    let p = 0, b = 0;
    const go = (l, q, k, seen) => {
      if (l === target) { p += q; b += q * k; return; }
      for (const s of step(G[l], T)) if (!seen.includes(s.to)) go(s.to, q * s.p, k + (COST[G[s.to].n.type] || 0), [...seen, s.to]);
    };
    go(START, 1, 0, [START]);
    return {p:Math.round(p * 1e6) / 1e6, b:p ? Math.round(b / p * 1e6) / 1e6 : 99};
  }
  /* 길마다 지나갈 확률 {'A>B': p} */
  function flow(G, T){
    const r = {};
    const go = (l, q, seen) => { for (const s of step(G[l], T)) if (!seen.includes(s.to)) { const k = l + '>' + s.to; r[k] = (r[k] || 0) + q * s.p; go(s.to, q * s.p, [...seen, s.to]); } };
    go(START, 1, [START]);
    return r;
  }
  /* 모든 지점의 도달 확률 */
  function reachAll(G, T){
    const r = {};
    const go = (l, q, seen) => { r[l] = (r[l] || 0) + q; for (const s of step(G[l], T)) if (!seen.includes(s.to)) go(s.to, q * s.p, [...seen, s.to]); };
    go(START, 1, [START]);
    return r;
  }
  /* 목표까지 가는 길들. 화면의 routeHTML 과 같은 꼴 + by = 그 지점에서 채운 조건 */
  function paths(G, target, T){
    const out = [];
    const go = (l, q, st) => {
      if (l === target) { out.push({prob:q, steps:st}); return; }
      for (const s of step(G[l], T)) if (!st.some(x => x.node === s.to)) go(s.to, q * s.p, [...st.slice(0, -1), {...st[st.length - 1], p:s.p, by:s.by}, {node:s.to, kind:KIND[G[s.to].n.type] || '전투'}]);
    };
    go(START, 1, [{node:START, kind:START}]);
    return out.sort((a, b) => b.prob - a.prob);
  }
  /* 목표로 이어지는 지점에서 따지는 조건들 */
  function condsTo(G, target){
    const from = {};
    Object.entries(G).forEach(([l, g]) => g.out.forEach(o => (from[o.to] ||= []).push(l)));
    const anc = new Set(), q = [target];
    while (q.length) for (const l of from[q.pop()] || []) if (!anc.has(l)) { anc.add(l); q.push(l); }
    const C = {};
    anc.forEach(l => { const g = G[l]; if (!g.one) g.out.forEach(o => o.need > 0 && o.conds.forEach(c => C[ck(c)] = c)); });
    return Object.values(C);
  }
  /* 조건 하나를 함대 F 로 판정. F = {n, cnt:{함종:척수}, flag:기함 함종, v:{수치}} */
  function test(c, F){
    if (c.type === 3) return F.n >= c.num;
    if (c.type === 4) return F.n <= c.num;
    if (c.type === 5) return (F.cnt[c.shipType] || 0) >= c.num;
    if (c.type === 6) return (F.cnt[c.shipType] || 0) <= c.num;
    if (c.type === 11) return F.flag === c.shipType;
    const [q, s] = NUM[c.type] || [];
    if (!q) throw new Error('모르는 조건 ' + c.type);
    return s > 0 ? F.v[q] >= c.num - EPS : F.v[q] <= c.num + EPS;
  }
  /* 실제 함대의 판정값. T = 자리별 {s, f} (빈 자리 null). 첫 자리가 기함이고, 비었으면 처음 있는 함선 */
  function measure(T, eqOf, port){
    const R = fleetStat(T, eqOf, false, port), on = T.map((x, i) => x && i).filter(i => i !== null), k = on[0], cnt = {};
    if (!on.length) return null;
    on.forEach(i => cnt[T[i].f.rule.ty] = (cnt[T[i].f.rule.ty] || 0) + 1);
    return {n:on.length, cnt, flag:T[k].f.rule.ty, mem:on.map(i => ({ty:T[i].f.rule.ty, tn:T[i].f.type, sp:R.row[i].v.speed})), v:{level:on.reduce((t, i) => t + T[i].s.lv, 0), flag_level:T[k].s.lv, radar:R.sum('radar'), luck:R.sum('luck'),
      flag_speed:R.row[k].v.speed, min_speed:R.min, max_speed:R.max, avg_speed:R.avg}};
  }

  /* 조건에 걸리는 함선(12-25). hit = 조건이 맞은 상태인지(피할 조건에 걸렸으면 true, 필요 조건을 못 채웠으면 false)
     → [[자리, 까닭]] 까닭: ty 함종, fl 기함 함종, sp 속력, lv 레벨. 모자라서 안 맞거나 합계·평균이라 한 척을 짚을 수 없으면 빈 배열 */
  function blame(c, F, hit){
    const all = (k, fn) => F.mem.map((m, i) => fn(m) ? [i, k] : null).filter(Boolean), t = c.type;
    if (t === (hit ? 5 : 6)) return all('ty', m => m.ty === c.shipType);
    if (t === 11) return [[0, 'fl']];
    if (t === 9 || t === 10) return [[0, 'lv']];
    if (t === 15 || t === 16) return [[0, 'sp']];
    if (!hit && t === 17) return all('sp', m => m.sp < c.num - EPS);
    if (!hit && t === 20) return all('sp', m => m.sp > c.num + EPS);
    if (hit && t === 18) return all('sp', m => m.sp <= c.num + EPS);
    if (hit && t === 19) return all('sp', m => m.sp >= c.num - EPS);
    return [];
  }
  /* 조건이 보는 값의 지금 상태 */
  const now = (c, F) => c.type === 3 || c.type === 4 ? F.n : c.type === 5 || c.type === 6 ? F.cnt[c.shipType] || 0 : c.type === 11 ? F.mem[0].tn : +F.v[NUM[c.type][0]].toFixed(2);

  /* ── 함선 점수 ── */
  const CRIT = [['bal','균형'],['pow','최고 전투력'],['eco','최소 자원소모']];
  /* 잠수함을 공격할 수 있는 함종: 650.2 enum/battle_type.lua 의 normal_antisub_attack. 경항모(2)는 공격기·폭격기·정찰기가 있어야 함(object/character/base_attack.lua proto 11) */
  const ASW = [2, 8, 9, 10, 12, 24, 25, 28], canSub = (x, eqOf) => ASW.includes(x.f.rule.ty) && (x.f.rule.ty !== 2 || eqOf(x.s).some(e => e.st.aircraft_atk || e.st.antisub));
  const SUB = ['SSG', 'SS', 'SC'], ASM = ['e10025221', 'e10032921'];      // 적 잠수함, 적이 쓰는 대함유도탄(상유-1·슈카, 장비 종류 反舰导弹)
  /* 지점에 나오는 적: 평소 편성 가운데 잠수함·대함유도탄이 있는 편성의 비중. skip(f) = 지금 안 나오는 편성 */
  function foes(n, skip = () => false){
    const L = n.formations.filter(f => f.ships && f.group !== '전리품 이벤트' && !skip(f)), t = L.reduce((a, f) => a + (f.weight || 0), 0);
    const part = fn => { const h = L.filter(f => f.ships.some(fn)); return !h.length ? 0 : t ? h.reduce((a, f) => a + (f.weight || 0), 0) / t : h.length / L.length; };
    return {sub:part(s => SUB.includes(s.type)), asm:part(s => s.equip.some(e => ASM.includes(e.r)))};
  }
  const plane = t => t === 1 || t === 2 || t === 3, torp = t => [12,13,14,15,23,24,25].includes(t);
  /* 전투력: 항공모함 계열 = 탑재량 + 장비 폭격, 구축·잠수·뇌순 계열 = 화력 + 어뢰, 그 밖 = 화력 */
  const power = (f, v) => plane(f.rule.ty) ? f.cap.reduce((a, b) => a + b, 0) + v.aircraft_atk : v.atk + (torp(f.rule.ty) ? v.torpedo : 0);
  const num0 = no => no.replace('L', '');
  /* list = [{s, f}] → 점수를 매긴 후보 */
  function rate(list, eqOf, port, crit){
    const A = list.map(x => { const v = shipStat(x.f, x.s, eqOf(x.s), portStat(x.f, port)).v; return {...x, ty:x.f.rule.ty, no:num0(x.s.no), sp:Math.max(0, v.speed), ra:v.radar, lu:v.luck, lv:x.s.lv, pw:power(x.f, v), su:x.f.oil + x.f.ammo}; });
    const P = {}, S = {};
    A.forEach(x => { P[x.ty] = Math.max(P[x.ty] || 1, x.pw); S[x.ty] = Math.max(S[x.ty] || 1, x.su); });
    A.forEach(x => {
      const r = x.pw / P[x.ty], e = x.su / S[x.ty], least = (n, y) => r >= n ? y : y - 4000 * (n - r);
      /* 최소 자원소모 = 보급량(연료+탄약)이 적은 순. 나머지 둘은 조건이 정하지 않은 자리에 주력함을 앞세운다 */
      x.val = 3000 + (crit === 'eco' ? -5 * x.su + .3 * x.lv + r : (x.f.guard === '주력' ? 900 : 0) + (crit === 'pow' ? 1000 * r + 1.5 * x.lv : least(.85, 1000 - 600 * e) + 3 * x.lv));
    });
    return A.sort((a, b) => b.val - a.val);
  }

  /* ── 편성 찾기 ── */
  /* 수치마다 결과가 갈리는 구간 */
  function cells(conds){
    const cut = {};
    conds.forEach(c => { const [q, s] = NUM[c.type] || []; if (q) (cut[q] ||= new Set()).add(s > 0 ? c.num - EPS : c.num + 2 * EPS); });
    return Object.entries(cut).map(([q, s]) => { const a = [...s].sort((x, y) => x - y); return {q, at:[[-Infinity, a[0] - EPS], ...a.map((x, i) => [x, i + 1 < a.length ? a[i + 1] - EPS : Infinity])]}; });
  }
  const less = (a, b) => b.p - a.p || a.b - b.b;      // 좋은 것이 앞
  const alike = (a, b) => a.p === b.p && a.b === b.b, same = alike;
  /* 함종 구성 하나에서, 수치 칸마다 결과를 내고 결과가 같은 이웃 칸을 묶는다 → [{p, b, box:{수치:[lo, hi]}}] */
  function boxes(G, target, F, C, same = alike){
    const dim = C.map(c => c.at.length), N = dim.reduce((a, b) => a * b, 1), at = i => dim.map(d => { const r = i % d; i = (i - r) / d; return r; });
    const idx = a => a.reduceRight((t, x, k) => t * dim[k] + x, 0), out = [], res = [];
    for (let i = 0; i < N; i++) {
      const v = {}; at(i).forEach((k, j) => { const [lo, hi] = C[j].at[k]; v[C[j].q] = lo === -Infinity ? hi - EPS / 2 : lo + EPS / 2;      /* 경계에 딱 맞추면 소수 반올림에 걸린다 */ });
      out.push(reach(G, target, c => test(c, {...F, v})));
    }
    const done = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (done[i] || !out[i].p) continue;
      const a = at(i), lo = [...a], hi = [...a];
      const all = () => { const w = [...lo]; for (;;) { if (!same(out[idx(w)], out[i])) return false; let k = 0; while (k < dim.length && ++w[k] > hi[k]) { w[k] = lo[k]; k++; } if (k === dim.length) return true; } };
      for (let k = 0; k < dim.length; k++) {
        while (lo[k] > 0) { lo[k]--; if (!all()) { lo[k]++; break; } }
        while (hi[k] < dim[k] - 1) { hi[k]++; if (!all()) { hi[k]--; break; } }
      }
      const w = [...lo]; for (;;) { done[idx(w)] = 1; let k = 0; while (k < dim.length && ++w[k] > hi[k]) { w[k] = lo[k]; k++; } if (k === dim.length) break; }
      const box = {}; C.forEach((c, k) => { const l = c.at[lo[k]][0], h = c.at[hi[k]][1]; if (l !== -Infinity || h !== Infinity) box[c.q] = [l, h]; });
      res.push({...out[i], box});
    }
    return res;
  }
  /* 함종 구성을 모두 늘어놓는다. cats = 조건에 나오는 함종들 + 0(그 밖), cap = 갈래마다 넣을 수 있는 최대 척수 */
  function* comps(cats, cap){
    const c = cats.map(() => 0);
    function* go(i, left){
      if (i === cats.length) { yield [...c]; return; }
      for (let k = Math.min(left, cap[i]); k >= 0; k--) { c[i] = k; yield* go(i + 1, left - k); }
      c[i] = 0;
    }
    yield* go(0, 6);
  }
  const FL = c => c.type === 11;
  /* 뽑은 함선들이 수치 칸에서 얼마나 벗어났는지(0 = 만족) */
  function off(sel, box, fty, isF){
    let t = 0; const n = sel.length, sum = k => sel.reduce((a, x) => a + x[k], 0);
    const add = (q, v) => { const b = box[q]; if (b) t += Math.max(0, b[0] - v, v - b[1]) / UNIT[q]; };
    if (box.level) add('level', sum('lv')); if (box.radar) add('radar', sum('ra')); if (box.luck) add('luck', sum('lu')); if (box.avg_speed) add('avg_speed', sum('sp') / n);
    if (box.min_speed) add('min_speed', Math.min(...sel.map(x => x.sp))); if (box.max_speed) add('max_speed', Math.max(...sel.map(x => x.sp)));
    if (box.flag_speed || box.flag_level) t += Math.min(...sel.filter(isF).map(x => ['flag_speed', 'flag_level'].reduce((a, q) => { const b = box[q], v = q === 'flag_speed' ? x.sp : x.lv; return b ? a + Math.max(0, b[0] - v, v - b[1]) / UNIT[q] : a; }, 0)));
    return t;
  }
  const flagOf = (sel, box, isF) => [...sel].filter(isF).sort((a, b) => off([a], {flag_speed:box.flag_speed, flag_level:box.flag_level}, 0, () => true) - off([b], {flag_speed:box.flag_speed, flag_level:box.flag_level}, 0, () => true) || b.lv - a.lv || b.val - a.val)[0];
  /* 구성과 수치 칸에 맞는 함선 뽑기: 점수 순으로 담고, 벗어난 만큼 바꿔 가며 맞춘 뒤, 맞춘 채로 점수를 올린다 */
  function pick(pool, cnt, box, isF){
    const lo = box.min_speed?.[0] ?? -Infinity, hi = box.max_speed?.[1] ?? Infinity;
    const P = pool.map((a, i) => cnt[i] ? a.filter(x => x.sp >= lo && x.sp <= hi) : []);
    if (P.some((a, i) => a.length < cnt[i])) return null;
    const need = Object.keys(box).length, by = {radar:'ra', luck:'lu', level:'lv', avg_speed:'sp', max_speed:'sp', min_speed:'sp', flag_speed:'sp', flag_level:'lv'};
    const orders = [null, ...(need ? Object.keys(box).filter(q => by[q]).map(q => [by[q], box[q][0] !== -Infinity ? -1 : 1]) : [])];
    let best = null;
    for (const o of orders) {
      const sel = [], used = new Set(); let ok = true;
      P.forEach((a, i) => { let k = 0; const L = o ? [...a].sort((x, y) => o[1] * (x[o[0]] - y[o[0]]) || y.val - x.val) : a; for (const x of L) { if (k === cnt[i]) break; if (!used.has(x.no)) { used.add(x.no); sel.push({...x, c:i}); k++; } } if (k < cnt[i]) ok = false; });
      if (!ok) continue;
      let cur = need ? off(sel, box, 0, isF) : 0;
      for (let turn = 0; turn < 14; turn++) {
        let mv = null;
        sel.forEach((x, k) => P[x.c].forEach(y => {
          if (y.no !== x.no && used.has(y.no) || y.s === x.s) return;
          const old = sel[k]; sel[k] = {...y, c:x.c};
          const okF = sel.some(isF), t = !okF ? Infinity : need ? off(sel, box, 0, isF) : 0; sel[k] = old;
          const d = y.val - x.val, g = cur > 0 ? (t < cur - 1e-12 ? (cur - t) * 1e6 / (cur - t >= cur - 1e-12 ? Math.max(1, 5000 - d) : 9000 - d) : 0) : t === 0 && d > 1e-9 ? d : 0;
          if (g > 0 && (!mv || g > mv.g)) mv = {g, k, y, t};
        }));
        if (!mv) break;
        used.delete(sel[mv.k].no); used.add(mv.y.no); sel[mv.k] = {...mv.y, c:sel[mv.k].c}; cur = mv.t;
      }
      if (cur > 0) continue;
      const val = sel.reduce((a, x) => a + x.val, 0);
      if (!best || val > best.val) best = {val, sel};
    }
    return best;
  }
  /* 갈래마다 후보를 줄인다: 점수 상위 + 수치별 상·하위 */
  function trim(a, C, crit){
    const keep = new Set(a.slice(0, 14)), q = new Set(C.map(c => ({radar:'ra', luck:'lu', level:'lv', flag_level:'lv'})[c.q] || 'sp'));
    q.forEach(k => { const s = [...a].sort((x, y) => y[k] - x[k] || y.val - x.val); s.slice(0, 9).forEach(x => keep.add(x)); s.slice(-7).forEach(x => keep.add(x)); });
    if (q.has('sp')) for (const v of new Set(a.map(x => Math.floor(x.sp)))) a.filter(x => Math.floor(x.sp) === v).slice(0, 2).forEach(x => keep.add(x));
    return a.filter(x => keep.has(x));
  }

  /* 추천. list = [{s, f}] 내 함선 전부. 돌려줌 {p, b, T:[{s, f}…], F, ideal, lack} / 함선이 없으면 null
     lack = 확정으로 가는 데 모자란 것 [{ty, n}] 또는 [{q, lo, hi, v}] */
  function solve(G, target, list, eqOf, port, crit = 'bal', subs = []){
    const cond = condsTo(G, target), tys = [...new Set(cond.filter(c => [5, 6, 11].includes(c.type)).map(c => c.shipType))], cats = [...tys, 0], C = cells(cond);
    const cat = ty => { const i = tys.indexOf(ty); return i < 0 ? tys.length : i; };
    const all = rate(list, eqOf, port, crit), full = cats.map(() => []);
    all.forEach(x => full[cat(x.ty)].push(x));
    const have = full.map(a => new Set(a.map(x => x.no)).size), pool = full.map(a => trim(a, C, crit));
    const memo = {}, plan = [];
    /* 함종 조건의 참·거짓이 같은 구성끼리는 도달 결과가 같다 */
    const typed = cond.filter(c => !NUM[c.type]);
    const look = (cnt, n, fi) => {
      const F = {n, cnt:Object.fromEntries(tys.map((t, i) => [t, cnt[i]])), flag:cats[fi]}, key = typed.map(c => +test(c, F)).join('');
      return memo[key] ||= boxes(G, target, F, C);
    };
    let ideal = {p:0, b:99};
    const every = [];
    for (const cnt of comps(cats, cats.map(() => 6))) {
      const n = cnt.reduce((a, b) => a + b, 0); if (!n) continue;
      const lack = cnt.reduce((t, k, i) => t + Math.max(0, k - have[i]), 0);
      cats.forEach((_, fi) => {
        if (!cnt[fi]) return;
        for (const r of look(cnt, n, fi)) { if (less(r, ideal) < 0) ideal = r; if (lack) every.push({r, cnt, lack}); else plan.push({r, cnt, fi, n}); }
      });
    }
    if (!ideal.p) return {p:0, never:1};
    const top = pool.map(a => a.slice(0, 6).map(x => x.val)), ub = cnt => cnt.reduce((t, k, i) => t + top[i].slice(0, k).reduce((a, b) => a + b, 0), 0);
    plan.forEach(x => x.u = ub(x.cnt));
    plan.sort((a, b) => less(a.r, b.r) || b.u - a.u);
    const line = T => ({T, F:measure(T, eqOf, port)});
    const exact = T => { const m = line(T); return {...m, ...reach(G, target, c => test(c, m.F))}; };
    let best = null;
    for (let i = 0; i < plan.length && !best;) {
      const g = plan[i].r; let j = i; while (j < plan.length && same(plan[j].r, g)) j++;
      const found = [];
      for (let k = i; k < j; k++) {
        const x = plan[k]; if (found.length > 5 && x.u <= found[5].val) break;
        const isF = s => s.c === undefined ? cat(s.ty) === x.fi : s.c === x.fi, r = pick(pool, x.cnt, x.r.box, isF);
        if (r) { found.push({...r, x, isF}); found.sort((a, b) => b.val - a.val); found.length = Math.min(found.length, 12); }
      }
      for (const f of found) {
        /* 다른 함선의 스킬까지 넣은 실제 값으로 다시 판정하고, 어긋나면 그만큼 조건을 조여 다시 뽑는다 */
        let sel = f.sel, box = f.x.r.box;
        for (let t = 0; t < 4 && sel; t++) {
          const fl = flagOf(sel, box, f.isF), T = [fl, ...sel.filter(s => s !== fl).sort((a, b) => (b.f.guard === '주력') - (a.f.guard === '주력') || b.val - a.val)].map(({s, f}) => ({s, f}));
          const e = exact(T);
          if (less(e, g) <= 0) { if (!best || less(e, best) < 0) best = {...e, val:f.val}; break; }
          const nb = {}; let ch = false;
          Object.entries(box).forEach(([q, [lo, hi]]) => { const v = e.F.v[q], [L, H] = f.x.r.box[q]; nb[q] = [v < L ? (ch = true, lo + (L - v)) : lo, v > H ? (ch = true, hi - (v - H)) : hi]; });
          if (!ch) break;
          box = nb; sel = pick(pool, f.x.cnt, box, f.isF)?.sel;
        }
        if (best) break;
      }
      i = j;
    }
    /* 다른 함선에 드는 스킬 때문에 놓친 더 좋은 길: 한 척씩 실제 값으로 바꿔 본다 */
    for (let t = 0; best && t < 3 && less(ideal, best) < 0; t++) {
      let up = null;
      best.T.forEach((_, i) => pool.flat().forEach(y => {
        if (best.T.some((o, k) => k !== i && num0(o.s.no) === y.no) || best.T[i].s === y.s) return;
        const T = [...best.T]; T[i] = {s:y.s, f:y.f}; const e = exact(T);
        if (less(e, up || best) < 0) up = e;
      }));
      if (!up) break; best = up;
    }
    /* 지나는 길에 적 잠수함이 있는데 대잠 가능한 함선이 없으면, 길이 그대로인 자리 하나를 바꾼다 */
    if (best) {
      const on = T => { const F = measure(T, eqOf, port), S = new Set(paths(G, target, c => test(c, F)).flatMap(p => p.steps.map(x => x.node))); return subs.filter(l => S.has(l)); };
      best.sub = on(best.T);
      if (best.sub.length && !best.T.some(x => canSub(x, eqOf))) {
        let up = null; const val = x => all.find(y => y.s === x.s).val;
        const Y = all.filter(x => canSub(x, eqOf)); const near = new Set([...Y.slice(0, 25), ...trim(Y, C)]);
        best.T.forEach((o, i) => near.forEach(y => {
          if (best.T.some((q, k) => k !== i && num0(q.s.no) === y.no)) return;
          const T = [...best.T]; T[i] = {s:y.s, f:y.f}; const e = exact(T);
          if (same(e, best) && (!up || y.val - val(o) > up.g)) up = {...e, g:y.val - val(o)};
        }));
        if (up) best = {...up, sub:on(up.T)};
      }
      best.asw = best.T.filter(x => canSub(x, eqOf)).length;
    }
    const res = best || {p:0, b:99, T:[]};
    res.ideal = ideal;
    /* 확정으로 못 가면: 확정(또는 가장 높은 확률)으로 가는 구성 가운데 가장 적게 모자란 것 */
    if (res.p < ideal.p) {
      const near = every.filter(x => x.r.p === ideal.p).sort((a, b) => a.lack - b.lack || a.r.b - b.r.b)[0], okTy = plan.filter(x => x.r.p === ideal.p).sort((a, b) => Object.keys(a.r.box).length - Object.keys(b.r.box).length)[0];
      res.lack = okTy ? Object.entries(okTy.r.box).map(([q, [lo, hi]]) => ({q, lo, hi})) : near ? near.cnt.map((k, i) => ({ty:cats[i], n:k - have[i]})).filter(x => x.n > 0) : [];
    }
    return res;
  }
  /* 함선 없이 보여 줄 함종 구성: 가장 잘 가는 구성 가운데 조건이 가장 적은 것(그다음 정해진 자리, 전투 수).
     돌려줌 {p, b, need:[[함종, 척수]], free:자유 자리 수, flag:기함이어야 하는 함종(없으면 0), box:수치 조건, ban:[[함종, 자유 자리에 넣어도 되는 척수]], noFlag:[기함으로 두면 안 되는 함종]} */
  function shape(G, target){
    const same = (a, b) => a.p === b.p;      // 여기서는 확률만 같으면 같은 구성으로 본다
    const cond = condsTo(G, target), tys = [...new Set(cond.filter(c => [5, 6, 11].includes(c.type)).map(c => c.shipType))], cats = [...tys, 0], C = cells(cond), memo = {}, typed = cond.filter(c => !NUM[c.type]);
    const look = (cnt, fi) => { const F = {n:cnt.reduce((a, b) => a + b, 0), cnt:Object.fromEntries(tys.map((t, i) => [t, cnt[i]])), flag:cats[fi]}, key = typed.map(c => +test(c, F)).join(''); return memo[key] ||= boxes(G, target, F, C, same); };
    const nb = r => Object.keys(r.box).length, inn = (r, box) => Object.entries(r.box).every(([q, [lo, hi]]) => { const b = box[q] || [-Infinity, Infinity]; return b[0] >= lo && b[1] <= hi; });
    let best = null; const last = cats.length - 1;
    for (const cnt of comps(cats, cats.map(() => 6))) {
      const n = cnt.reduce((a, b) => a + b, 0); if (!n) continue;
      cats.forEach((_, fi) => cnt[fi] && look(cnt, fi).forEach(r => {
        const free = cnt.every((k, i) => !k || i === fi || !tys.some(t => cond.some(c => c.type === 11 && c.shipType === t)) || look(cnt, i).some(x => same(x, r) && inn(x, r.box)));
        const x = {r, cnt:[...cnt], fi, k:[-r.p, -n, nb(r), n - cnt[last], free ? 0 : 1, fi === last ? 0 : 1, r.b], anyF:free};
        const d = best && (x.k.map((v, i) => v - best.k[i]).find(v => v) || 0);
        if (!best || d < 0) best = x;
      }));
    }
    if (!best || !best.r.p) return null;
    const {r, cnt, fi, anyF} = best, ban = [];
    tys.forEach((t, i) => { let k = 0; for (; k < cnt[last]; k++) { const c = [...cnt]; c[i] += k + 1; c[last] -= k + 1; const f = c[fi] ? fi : i; if (!look(c, f).some(x => same(x, r) && inn(x, r.box))) break; } if (k < cnt[last]) ban.push([t, k]); });
    /* 기함으로 두면 길이 달라지는 함종 */
    const flag = anyF || fi === last ? 0 : cats[fi];
    const noFlag = flag ? [] : tys.filter((t, i) => { const c = [...cnt]; if (!c[i]) { if (!c[last] || ban.some(([b, k]) => b === t && !k)) return false; c[i]++; c[last]--; } return !look(c, i).some(x => same(x, r) && inn(x, r.box)); });
    return {noFlag, p:r.p, b:r.b, need:tys.map((t, i) => [t, cnt[i]]).filter(x => x[1]), free:cnt[last], flag, box:r.box, ban};
  }
  const TYN = {1:'CV', 2:'CVL', 3:'AV', 4:'BB', 5:'BBV', 6:'BC', 7:'CA', 8:'CAV', 9:'CLT', 10:'CL', 11:'BM', 12:'DD', 13:'SSG', 14:'SS', 15:'SC', 23:'ASDG', 24:'AADG', 25:'CLT', 26:'CBG', 27:'BBG', 29:'CG', 30:'KP', 31:'BG'};      // boss_route.py SHIPTYPE
  const QN = {level:'레벨 합', flag_level:'기함 레벨', radar:'색적 합', luck:'행운 합', flag_speed:'기함 속도', min_speed:'최저 속도', max_speed:'최고 속도', avg_speed:'평균 속도'};
  const r1 = x => Math.round(x * 10) / 10;
  /* 수치 칸을 글로: 색적 합 250 이상 */
  const boxText = box => Object.entries(box).map(([q, [lo, hi]]) => `${QN[q]} ${[lo > -Infinity ? `${r1(lo)} ${Math.abs(lo - r1(lo)) < 1e-4 ? '이상' : '초과'}` : '', hi < Infinity ? `${r1(hi)} ${hi >= r1(hi) - 1e-9 ? '이하' : '미만'}` : ''].filter(Boolean).join(' ')}`);
  return {flow, foes, canSub, shape, TYN, boxText, graph, reach, reachAll, paths, condsTo, test, measure, blame, now, solve, CRIT, NUM, step};
})();
if (typeof module !== 'undefined') module.exports = Rec;
