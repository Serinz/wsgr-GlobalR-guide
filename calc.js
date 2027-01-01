/* 능력치·모항 버프·스킬·함대 합계 계산과 저장. 도감 화면(dogam.js)과 해역 화면(sea.html)이 함께 쓴다 */
const kz = p => p ? (p.ko || p.zh || '') : '';
const sg = d => d ? (d > 0 ? '+' : '−') + Math.abs(+d.toFixed(2)) : '';
const STAT = [['hp','내구'],['atk','화력'],['def','장갑'],['torpedo','어뢰'],['air_def','대공'],['antisub','대잠'],['radar','색적'],['hit','명중'],['miss','회피'],['luck','행운']];
const ESTAT = [...STAT, ['aircraft_atk','폭격']];
const UPS = [['atk','화력'],['torpedo','어뢰'],['def','장갑'],['air_def','대공']], GROW = [['radar','색적'],['hit','명중'],['miss','회피'],['antisub','대잠']];
const bonus = e => ESTAT.filter(([k]) => e.st[k]).map(([k, n]) => `${n} ${sg(e.st[k])}`).join(' ');

/* 능력치. f = 함선 형태 자료, o = 내 함선 한 척 {lv, up}. 강화는 그대로 더하고, 색적·명중·회피·대잠은 레벨에 비례해 오르며 끝수는 버린다(stat[2] = 100레벨 값) */
const room = (f, k) => f.stat[k][1] - f.stat[k][0];
const val = (f, o, k) => { const s = f.stat[k]; return k in o.up ? s[0] + o.up[k] : s.length > 2 ? Math.floor(s[0] + (s[2] - s[0]) * o.lv / 100 + 1e-9) : s[0]; };

/* ── 스킬 수치 (650.2 클라이언트 코드에서 읽은 규칙, 근거는 build_ship.py 머리글) ──
   own: 함선 자신의 스탯에 늘 들어감 / pre: 출격 전 함대에 드는 속력·색적 / bat: 전투가 시작돼야 드는 고정 수치 */
const ATTR = [null,'hp','atk','def','torpedo','miss','air_def',null,null,'antisub','speed','radar','range','luck','hit_repair','miss_repair','crit_repair','hit'];
/* 스킬 설명. 0레벨은 게임의 각성 전 글 */
const skTx = (k, lv) => lv ? kz(k.lv[Math.min(lv, k.lv.length) - 1]) : kz(k.z) || '아직 각성하지 않은 스킬입니다.';
/* 스킬 레벨. k.lo = 얻을 때 이미 오른 레벨(없으면 0), k.lv 의 길이 = 가장 높은 레벨. 예전에 저장한 값도 이 범위로 읽는다 */
const skLv = (f, s) => { const k = f.skills.find(k => k.t === s.sk.t) || f.skills[0]; return k ? Math.min(k.lv.length, Math.max(k.lo || 0, s.sk.lv)) : 0; };
const fxOf = (f, s) => f.skills.find(k => k.t === s.sk.t)?.fx[skLv(f, s) - 1] || {};
/* ── 모항 버프: 진열 3점, 요리 하나, 레이싱 하나, 공정국. 근거는 build_port.py 머리글 ── */
let PORT = null;     // data/port.json
const loadPort = () => Names.json('data/port.json').then(d => PORT = d);
const DESK = 3, STON = {1:'소형함', 2:'중형함', 3:'대형함'};
const port0 = () => ({nick:'', av:0, desks:[], dishes:[], desk:[], dish:0, race:[0, 0], ws:{}});
const fits = (x, r) => (!x.co || x.co.includes(r.co)) && (!x.ty || x.ty.includes(r.ty)) && (!x.ton || x.ton === r.ton);
const onDesk = p => p.desk.map(c => PORT.desk.find(x => x.cid === c)).filter(Boolean);
const onDish = p => PORT.dish.find(x => x.cid === p.dish);
const onRace = p => { const x = PORT.race.find(x => x.cid === p.race[0]); return x && {...x, co:p.race[1] ? [p.race[1]] : null}; };
/* 함선 한 척에 드는 모항 버프의 합 */
function portStat(f, p){
  const o = {}, r = f.rule, add = (k, n) => o[k] = (o[k] || 0) + n;
  if (!PORT || !p) return o;
  for (const x of [...onDesk(p), onDish(p), onRace(p)]) if (x && fits(x, r)) Object.entries(x.st).forEach(([k, n]) => add(k, n));
  for (const t of PORT.ws) for (const n of t.n) {
    const lv = p.ws[n.id]; if (!lv || !n.k || !n.ty.includes(r.ty) || n.tp && !f.stat.torpedo[0]) continue;
    add(n.k, n.v[Math.min(lv, n.v.length) - 1] * (n.co ? n.co.filter(c => c === r.co).length : 1));     // 국적이 두 번 적힌 칸은 게임도 두 번 더한다
  }
  Object.keys(o).forEach(k => o[k] || delete o[k]);
  return o;
}
/* 저장·불러온 값을 자료에 맞게 고친다 */
function portFix(p){
  const o = port0(), has = (a, c) => a.some(x => x.cid === c), uniq = a => [...new Set((Array.isArray(a) ? a : []).map(Number))];
  if (!p || typeof p !== 'object') return o;
  o.desks = uniq(p.desks).filter(c => has(PORT.desk, c)); o.dishes = uniq(p.dishes).filter(c => has(PORT.dish, c));
  o.desk = uniq(p.desk).filter(c => o.desks.includes(c)).slice(0, DESK); o.dish = o.dishes.includes(+p.dish) ? +p.dish : 0;
  if (has(PORT.race, +p.race?.[0])) o.race = [+p.race[0], PORT.co.some(c => c[0] === +p.race[1]) ? +p.race[1] : 0];
  o.nick = String(p.nick ?? '').replace(/\s+/g, ' ').trim().slice(0, 20); o.av = PORT.av.includes(+p.av) ? +p.av : 0;
  PORT.ws.forEach(t => t.n.forEach(n => { const v = Math.min(n.v.length, Math.max(0, Math.round(+p.ws?.[n.id]) || 0)); if (v) o.ws[n.id] = v; }));
  PORT.ws.forEach(t => { const m = Object.fromEntries(t.n.map(n => [n.id, n])), up = n => n.pre.forEach(q => { up(m[q]); o.ws[q] = o.ws[q] || 1; }); t.n.forEach(n => o.ws[n.id] && up(n)); });     // 앞 칸이 비어 있으면 1단계로 연다
  return o;
}

/* 함선 한 척의 스탯. pt = 모항 버프 → {b:레벨·강화·장비, p:모항 버프까지, v:자기 스킬까지} */
function shipStat(f, s, eq, pt = {}){
  const b = {speed:f.speed}; STAT.forEach(([k]) => b[k] = val(f, s, k) + eq.reduce((t, e) => t + (e.st[k] || 0), 0));
  if (s.vow) b.luck += VOW.luck;
  b.aircraft_atk = eq.reduce((t, e) => t + (e.st.aircraft_atk || 0), 0);
  const p = {...b}; Object.entries(pt).forEach(([k, n]) => { if (k in p) p[k] += n; });
  const v = {...p}, add = (k, n) => { if (k in v && n) v[k] += n; };
  for (const x of fxOf(f, s).own || []) {
    const m = x.per ? Math.floor(s.lv / x.per) : 1, a = ATTR[x.attribute], z = ATTR[x.attribute2], st = Object.keys(x).filter(k => k in v);
    if (x.type === 3) st.forEach(k => add(k, x[k] * m));
    else if (x.type === 4) st.forEach(k => add(k, v[k] * x[k]));
    else if (x.type === 5) add(z, (v[a] || 0) * x.rate);
    else if (x.type === 49) { const t = {}; eq.forEach(e => Object.entries(e.st).forEach(([k, n]) => { if (k in v) t[k] = (t[k] || 0) + n * x.rate; })); Object.entries(t).forEach(([k, n]) => v[k] = Math.ceil(v[k] + n)); }
    else if (x.type === 50) eq.forEach(e => add(z, (e.st[a] || 0) * x.rate));
    else if (x.type === 51) { const n = eq.filter(e => x.equipment_type.includes(e.bore)).length; st.forEach(k => add(k, x[k] * n)); }
    else if (x.type === 52) eq.filter(e => x.equipment_type.includes(e.type)).forEach(e => st.forEach(k => add(k, (e.st[k] || 0) * x[k])));
    else if (x.type === 54) eq.filter(e => x.equipment_type.includes(e.type)).forEach(e => add(z, (e.st[a] || 0) * x.rate));
    else if (x.type === 131 && a in v) { const r = x.num1 + Math.max(0, 12.2 - f.speed) * (x.num2 - x.num1) / 12.2; v[a] = Math.floor(v[a] * (1 + r) + 1e-9); }
  }
  return {b, p, v};
}
/* 스킬이 드는 자리. T = 자리별 {s, f} (빈 자리는 null), i = 스킬을 가진 자리 */
const inn = (a, x) => [].concat(a ?? []).includes(x);
function fxHit(T, i, p){
  const on = T.map((x, n) => x ? n : -1).filter(n => n >= 0), r = n => T[n].f.rule, cnt = fn => on.filter(fn).length;
  let mul = 1;
  for (const c of p.c) {
    const ty = n => inn(c.shipTypes, r(n).ty);
    if (c.type === 47) { mul *= cnt(ty); continue; }
    if (c.type === 48) { mul *= cnt(n => inn(c.country, r(n).co) && (!c.shipTons || inn(c.shipTons, r(n).ton))); continue; }
    if (c.type === 49) { mul *= cnt(n => !inn(c.country, r(n).co)); continue; }
    const ok = {26:() => i === 0, 27:() => i !== 0, 28:() => T[0] && ty(0), 29:() => !(T[0] && ty(0)), 38:() => cnt(ty) >= c.num, 39:() => cnt(ty) < c.num, 40:() => cnt(n => inn(c.shipCids, T[n].f.cid)) >= c.num,
      43:() => !on.some(n => n !== i && ty(n)), 87:() => T[0] && inn(c.shipCids, T[0].f.cid), 99:() => cnt(n => inn(c.country, r(n).co)) >= c.num, 103:() => cnt(n => inn(c.country, r(n).co) && ty(n)) >= c.num}[c.type];
    if (!ok()) return {hit:new Set(), mul:0};
  }
  const hit = new Set();
  for (const t of p.t) {
    const co = n => !t.country || inn(t.country, r(n).co), kind = n => t.shipTypes && inn(t.shipTypes, r(n).ty) || t.shipTons && inn(t.shipTons, r(n).ton) || t.guardTypes && inn(t.guardTypes, r(n).gu);
    const pick = {1:n => Math.abs(n - i) === 1, 2:n => Math.abs(n - i) === 1 && co(n) && (!t.shipTypes || inn(t.shipTypes, r(n).ty)), 5:n => n > i, 6:n => n < i, 7:n => n === i, 8:() => true, 9:n => inn(t.shipCids, T[n].f.cid),
      10:co, 11:n => kind(n), 12:n => co(n) && kind(n), 16:n => n !== i && co(n) && (!t.shipTypes || inn(t.shipTypes, r(n).ty)), 17:n => n === 0, 19:n => n !== i}[t.type];
    if (t.type === 4) on.filter(n => n < i).slice(-t.num).forEach(n => hit.add(n));
    else if (t.type === 14) on.filter(n => n > i).slice(0, t.num).forEach(n => hit.add(n));
    else on.filter(pick).forEach(n => hit.add(n));
  }
  return {hit, mul};
}
/* 함대 합계. war=false 는 출격 전(게임의 예설 편성 화면·분기 조건과 같은 값), true 는 전투 시작 때 */
function fleetStat(T, eqOf, war, port){
  const S = T.map(x => x && shipStat(x.f, x.s, eqOf(x.s), portStat(x.f, port))), row = S.map(x => x && {b:{...x.b}, p:{...x.p}, v:{...x.v}}), from = [];
  T.forEach((x, i) => {
    if (!x) return;
    const g = fxOf(x.f, x.s), got = [];
    for (const [kind, list] of [['pre', g.pre || []], ['bat', war ? g.bat || [] : []]]) for (const p of list) {
      const {hit, mul} = fxHit(T, i, p); if (!mul) continue;
      hit.forEach(n => Object.entries(p.st).forEach(([k, d]) => { row[n].v[k] = k === 'speed' ? Math.max(0, row[n].v[k] + d * mul) : row[n].v[k] + d * mul; }));
      if (hit.size) got.push({kind, hit, st:Object.fromEntries(Object.entries(p.st).map(([k, d]) => [k, d * mul]))});
    }
    from.push({i, got, own:Object.fromEntries(Object.keys(S[i].v).map(k => [k, S[i].v[k] - S[i].p[k]]).filter(([, d]) => d)), more:!!g.more, det:g.det || 0, on:!!skLv(x.f, x.s)});
  });
  /* 함대에 드는 학원 전술: 전투가 시작되면 그 함종에 더한다. 같은 전술은 앞 자리 것 하나만 든다 */
  const seen = new Set();
  if (war) T.forEach((x, i) => x && tacOn(x.f, x.s).forEach(o => {
    if (!o || !o.q.fx || seen.has(o.q.id)) return; seen.add(o.q.id);
    const {k, ty, v} = o.q.fx, d = v[o.lv - 1], hit = new Set(T.map((y, n) => y && y.f.rule.ty === ty ? n : -1).filter(n => n >= 0));
    hit.forEach(n => { row[n].v[k] += d; const t = row[n].t ||= {}; t[k] = (t[k] || 0) + d; });
    if (hit.size) from.find(q => q.i === i).got.push({kind:'tac', name:kz(o.q.name), hit, st:{[k]:d}});
  }));
  const on = row.filter(Boolean), sp = on.map(x => x.v.speed), sum = k => on.reduce((t, x) => Math.floor(t + x.v[k] + 1e-9), 0);
  /* 우회·항행 방향에 쓰는 속력: 주력과 호위의 평균 가운데 낮은 쪽을 버림. 수중함은 수상함이 없을 때만 (fight_info.lua proto 113, ship_type_rule) */
  const cls = t => [13,14,15].includes(t) ? 2 : [7,8,9,10,11,12,16,20,25,28,97].includes(t) ? 1 : 0, G = [[], [], []];
  T.forEach((x, i) => x && G[cls(x.f.rule.ty)].push(row[i].v.speed));
  const avg = a => a.reduce((t, n) => t + n, 0) / a.length, top = G.slice(0, 2).filter(a => a.length).map(avg);
  const tac = top.length > 1 ? Math.floor(Math.min(...top) + 1e-9) : top.length ? top[0] : G[2].length ? Math.floor(avg(G[2]) + 1e-9) : 0;
  return {row, from, sum, n:on.length, min:Math.min(...sp), max:Math.max(...sp), avg:sp.length ? avg(sp) : 0, tac};
}

/* 같은 함선은 한 함대에 함께 넣을 수 없다. 개조 전후도 같은 함선이고(도감번호가 같음), 이름만 같은 함선은 다른 함선이다.
   게임도 ship.evo_cid 가 같으면 막는다(650.2 util_func.lua check_team_if_has_same_ship, 문구 nosameshipinteam). 914개 형태에서 evo_cid 묶음 = 도감번호 묶음(한정 L… 포함) */
const sameShip = (a, b) => a.no.replace('L', '') === b.no.replace('L', '');

/* 장착 검사: 낄 수 있으면 '', 아니면 까닭. 규칙과 근거는 build_ship.py 설명 */
const cannot = (f, e) => !f.rule.bore.includes(e.bore) || !e.ships.includes(f.rule.ty) ? '장착 불가 종류' : e.cids.length && !e.cids.includes(f.cid) ? '다른 함선 전용' : e.countries.length && !e.countries.includes(f.rule.co) ? '국적 제한' : '';

/* 내 모항: 이 기기(브라우저)에만 저장. port = {nick:닉네임, av:아바타 번호, desks·dishes:등록한 것, desk:진열 중(3점까지), dish:적용 중, race:[가구, 국적 0=모두], ws:{공정국 칸:단계}}, ships = [{id,no,cid,lv,up,sk:{t,lv},eq:[장비 cid 또는 0],tac:학원 전술(자리값),nick:별명(없으면 함명),love:호감도,vow:맹약}], fleets = [{name, slots:[id 또는 0 ×6]}] */
const KEY = 'wsgr.myfleet.v1';
/* 내 모항에서 붙인 별명. 없으면 함명 */
const NICK = 20, nickFix = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NICK) : '', nk = (s, f) => nickFix(s.nick) || kz(f.name);
/* 호감도와 맹약(12-26). 근거: 652.1 클라이언트. 호감도는 0~100, 맹약하면 0~200(common_type.ship_love: 안쪽 값은 100배).
   전투(battle/damage/base.lua)에서 명중률·상대의 명중률(회피)·치명타율에 (호감도-50)/10 %p 씩 든다. 명중·회피 수치 자체를 고치는 함수(__attr_by_love)도 있으나 부르는 곳이 없어 수치에는 더하지 않는다.
   맹약(marry)은 행운 +5(ship_detail.lua, base_attribute.lua), 수리 시간 0.7배(repair_marry_reduce). 맹약은 호감도 100 에서 할 수 있다(marry.lua).
   50 은 효과가 0 인 값이라 처음 값으로 둔다 */
const VOW = {luck:5, fix:30}, loveMax = s => s.vow ? 200 : 100;
const loveFix = x => { const vow = x?.vow === true, n = Math.round(+x?.love); return {vow, love:x?.love == null || !Number.isFinite(n) ? 50 : Math.min(vow ? 200 : 100, Math.max(0, n))}; };
const lovePct = s => (s.love - 50) / 10;
const loveIcon = s => s.vow ? 'ring' : s.love < 50 ? 'heart_0' : s.love < 100 ? 'heart_1' : 'heart_2';     // 게임의 get_love_path 와 같은 갈림
/* 처음 함대 이름은 언어마다 달라, 다른 언어 화면에서 만든 것도 지금 언어로 읽는다 */
const flName = n => String(n ?? '').replace(/^(?:\uC81C(\d+)\uD568\uB300|Fleet (\d+)|Флот (\d+)|\u7B2C(\d+)\u8266\u968A)$/, (_, a, b, c, d) => (c ||= d, `제${a || b || c}함대`));
const My = {
  read(){ try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && Array.isArray(j.ships) && Array.isArray(j.fleets) && j.fleets.length) { j.port = {...port0(), ...j.port}; j.ships.forEach(s => { s.tac ||= tacOf(); Object.assign(s, loveFix(s)); }); j.fleets.forEach(x => x.name = flName(x.name)); return j; } } catch {} return {next:1, port:port0(), cur:0, ships:[], fleets:[{name:'제1함대', slots:[0,0,0,0,0,0]}]}; },
  write(j){ try { localStorage.setItem(KEY, JSON.stringify(j)); return true; } catch { toast('저장하지 못했습니다. 브라우저의 사이트 저장 공간을 확인해 주세요.'); return false; } },
};
/* 학원 전술(12-24). 자료는 data/school.json, 근거는 build_school.py 머리글. 저장·개조·내보내기·불러오기에서 그대로 따라다닌다.
   lv = {전술 번호(tactics.json 의 tactics_id): 배운 단계 0~3}, on = [공격, 방어, 특수] 자리에 단 전술 번호(0 = 없음). 게임 규칙: 종류마다 하나, 모두 3개, 레벨 90부터 */
const tacOf = x => {
  const lv = {}; Object.entries(x && typeof x.lv === 'object' && x.lv || {}).slice(0, 200).forEach(([k, v]) => { if (/^\d{1,10}$/.test(k)) lv[k] = Math.min(3, Math.max(0, Math.round(+v) || 0)); });
  return {lv, on:[0, 1, 2].map(i => { const t = Array.isArray(x?.on) ? +x.on[i] || 0 : 0; return t in lv ? t : 0; })};
};
let SCHOOL = null;     // data/school.json
const loadSchool = () => Names.json('data/school.json').then(d => SCHOOL = d);
const TT = [null, '공격', '방어', '특수'];
/* 배울 수 있으면 '', 아니면 까닭 */
const tacNo = (q, f) => q.ton && q.ton !== f.rule.ton ? `${STON[q.ton]} 전용` : '';
/* 지금 효과가 드는 전술 [공격, 방어, 특수] → {q, lv} 또는 null. 레벨 90 미만이거나 배울 수 없는 것은 뺀다 */
const tacOn = (f, s) => [1, 2, 3].map((t, i) => { const q = SCHOOL && s.lv >= SCHOOL.open && SCHOOL.tac.find(q => q.id === s.tac.on[i]), lv = q ? s.tac.lv[q.id] || 0 : 0; return q && q.t === t && lv && !tacNo(q, f) ? {q, lv} : null; });
/* 단계 글을 하나로: 달라지는 수만 4/6/8 로 잇는다. 되풀이되는 '겹치지 않음' 안내는 ⓘ 창에 있어 뺀다 */
const tacTx = (q, lv) => {
  const a = q.lv.map(x => kz(x).replace(/\s*[(（][^()（）]*중첩[^()（）]*[)）]/g, '').split(/(\d+)/));
  return lv ? a[lv - 1].join('') : a[0].map((p, i) => i % 2 && a.some(x => x[i] !== p) ? a.map(x => x[i]).join('/') : p).join('');
};
/* 대사(12-28): 바깥에 쌍따옴표를 두르므로 글 안의 쌍따옴표는 작은따옴표로 바꾼다 */
const sayQ = t => `“${t.replace(/\s*\n\s*/g, ' ').replace(/“/g, '‘').replace(/”/g, '’').replace(/"([^"]*)"/g, '‘$1’')}”`;
const slotN = f => Math.max(f.slots, f.equip.length);
/* 처음 상태: 레벨 1(개조한 함선은 개조 레벨), 강화 0, 스킬 0, 기본 장비 */
const fresh = f => ({lv:f.min_lv, up:Object.fromEntries(UPS.map(([k]) => [k, 0])), sk:{t:f.skills[0]?.t || 0, lv:f.skills[0]?.lo || 0}, eq:Array.from({length:slotN(f)}, (_, i) => f.equip[i]?.cid || 0), tac:tacOf(), vow:false, love:50});

let toastT;
function toast(msg, label, fn){
  let t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.hidden = false; t.innerHTML = `<span>${esc(msg)}</span>` + (label ? (typeof fn === 'string' ? `<a href="${fn}">${esc(label)}</a>` : `<button type="button">${esc(label)}</button>`) : '');
  if (typeof fn === 'function') t.querySelector('button').onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 7000);
}
