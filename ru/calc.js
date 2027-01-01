
const kz = p => p ? (p.ko || p.zh || '') : '';
const sg = d => d ? (d > 0 ? '+' : '−') + Math.abs(+d.toFixed(2)) : '';
const STAT = [['hp','Прочность'],['atk','Огонь'],['def','Броня'],['torpedo','Торпеды'],['air_def','ПВО'],['antisub','ПЛО'],['radar','Разведка'],['hit','Меткость'],['miss','Уклонение'],['luck','Удача']];
const ESTAT = [...STAT, ['aircraft_atk','Бомбы']];
const UPS = [['atk','Огонь'],['torpedo','Торпеды'],['def','Броня'],['air_def','ПВО']], GROW = [['radar','Разведка'],['hit','Меткость'],['miss','Уклонение'],['antisub','ПЛО']];
const bonus = e => ESTAT.filter(([k]) => e.st[k]).map(([k, n]) => `${n} ${sg(e.st[k])}`).join(' ');


const room = (f, k) => f.stat[k][1] - f.stat[k][0];
const val = (f, o, k) => { const s = f.stat[k]; return k in o.up ? s[0] + o.up[k] : s.length > 2 ? Math.floor(s[0] + (s[2] - s[0]) * o.lv / 100 + 1e-9) : s[0]; };


const ATTR = [null,'hp','atk','def','torpedo','miss','air_def',null,null,'antisub','speed','radar','range','luck','hit_repair','miss_repair','crit_repair','hit'];

const skTx = (k, lv) => lv ? kz(k.lv[Math.min(lv, k.lv.length) - 1]) : kz(k.z) || 'Этот навык ещё не пробуждён.';

const skLv = (f, s) => { const k = f.skills.find(k => k.t === s.sk.t) || f.skills[0]; return k ? Math.min(k.lv.length, Math.max(k.lo || 0, s.sk.lv)) : 0; };
const fxOf = (f, s) => f.skills.find(k => k.t === s.sk.t)?.fx[skLv(f, s) - 1] || {};

let PORT = null;     // data/port.json
const loadPort = () => Names.json('data/port.json').then(d => PORT = d);
const DESK = 3, STON = {1:'Малые корабли', 2:'Средние корабли', 3:'Крупные корабли'};
const port0 = () => ({nick:'', av:0, desks:[], dishes:[], desk:[], dish:0, race:[0, 0], ws:{}});
const fits = (x, r) => (!x.co || x.co.includes(r.co)) && (!x.ty || x.ty.includes(r.ty)) && (!x.ton || x.ton === r.ton);
const onDesk = p => p.desk.map(c => PORT.desk.find(x => x.cid === c)).filter(Boolean);
const onDish = p => PORT.dish.find(x => x.cid === p.dish);
const onRace = p => { const x = PORT.race.find(x => x.cid === p.race[0]); return x && {...x, co:p.race[1] ? [p.race[1]] : null}; };

function portStat(f, p){
  const o = {}, r = f.rule, add = (k, n) => o[k] = (o[k] || 0) + n;
  if (!PORT || !p) return o;
  for (const x of [...onDesk(p), onDish(p), onRace(p)]) if (x && fits(x, r)) Object.entries(x.st).forEach(([k, n]) => add(k, n));
  for (const t of PORT.ws) for (const n of t.n) {
    const lv = p.ws[n.id]; if (!lv || !n.k || !n.ty.includes(r.ty) || n.tp && !f.stat.torpedo[0]) continue;
    add(n.k, n.v[Math.min(lv, n.v.length) - 1] * (n.co ? n.co.filter(c => c === r.co).length : 1));
  }
  Object.keys(o).forEach(k => o[k] || delete o[k]);
  return o;
}

function portFix(p){
  const o = port0(), has = (a, c) => a.some(x => x.cid === c), uniq = a => [...new Set((Array.isArray(a) ? a : []).map(Number))];
  if (!p || typeof p !== 'object') return o;
  o.desks = uniq(p.desks).filter(c => has(PORT.desk, c)); o.dishes = uniq(p.dishes).filter(c => has(PORT.dish, c));
  o.desk = uniq(p.desk).filter(c => o.desks.includes(c)).slice(0, DESK); o.dish = o.dishes.includes(+p.dish) ? +p.dish : 0;
  if (has(PORT.race, +p.race?.[0])) o.race = [+p.race[0], PORT.co.some(c => c[0] === +p.race[1]) ? +p.race[1] : 0];
  o.nick = String(p.nick ?? '').replace(/\s+/g, ' ').trim().slice(0, 20); o.av = PORT.av.includes(+p.av) ? +p.av : 0;
  PORT.ws.forEach(t => t.n.forEach(n => { const v = Math.min(n.v.length, Math.max(0, Math.round(+p.ws?.[n.id]) || 0)); if (v) o.ws[n.id] = v; }));
  PORT.ws.forEach(t => { const m = Object.fromEntries(t.n.map(n => [n.id, n])), up = n => n.pre.forEach(q => { up(m[q]); o.ws[q] = o.ws[q] || 1; }); t.n.forEach(n => o.ws[n.id] && up(n)); });
  return o;
}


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

  const seen = new Set();
  if (war) T.forEach((x, i) => x && tacOn(x.f, x.s).forEach(o => {
    if (!o || !o.q.fx || seen.has(o.q.id)) return; seen.add(o.q.id);
    const {k, ty, v} = o.q.fx, d = v[o.lv - 1], hit = new Set(T.map((y, n) => y && y.f.rule.ty === ty ? n : -1).filter(n => n >= 0));
    hit.forEach(n => { row[n].v[k] += d; const t = row[n].t ||= {}; t[k] = (t[k] || 0) + d; });
    if (hit.size) from.find(q => q.i === i).got.push({kind:'tac', name:kz(o.q.name), hit, st:{[k]:d}});
  }));
  const on = row.filter(Boolean), sp = on.map(x => x.v.speed), sum = k => on.reduce((t, x) => Math.floor(t + x.v[k] + 1e-9), 0);

  const cls = t => [13,14,15].includes(t) ? 2 : [7,8,9,10,11,12,16,20,25,28,97].includes(t) ? 1 : 0, G = [[], [], []];
  T.forEach((x, i) => x && G[cls(x.f.rule.ty)].push(row[i].v.speed));
  const avg = a => a.reduce((t, n) => t + n, 0) / a.length, top = G.slice(0, 2).filter(a => a.length).map(avg);
  const tac = top.length > 1 ? Math.floor(Math.min(...top) + 1e-9) : top.length ? top[0] : G[2].length ? Math.floor(avg(G[2]) + 1e-9) : 0;
  return {row, from, sum, n:on.length, min:Math.min(...sp), max:Math.max(...sp), avg:sp.length ? avg(sp) : 0, tac};
}


const sameShip = (a, b) => a.no.replace('L', '') === b.no.replace('L', '');


const cannot = (f, e) => !f.rule.bore.includes(e.bore) || !e.ships.includes(f.rule.ty) ? 'Нельзя установить эту категорию' : e.cids.length && !e.cids.includes(f.cid) ? 'Только для другого корабля' : e.countries.length && !e.countries.includes(f.rule.co) ? 'Ограничение по стране' : '';


const KEY = 'wsgr.myfleet.v1';

const NICK = 20, nickFix = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, NICK) : '', nk = (s, f) => nickFix(s.nick) || kz(f.name);

const VOW = {luck:5, fix:30}, loveMax = s => s.vow ? 200 : 100;
const loveFix = x => { const vow = x?.vow === true, n = Math.round(+x?.love); return {vow, love:x?.love == null || !Number.isFinite(n) ? 50 : Math.min(vow ? 200 : 100, Math.max(0, n))}; };
const lovePct = s => (s.love - 50) / 10;
const loveIcon = s => s.vow ? 'ring' : s.love < 50 ? 'heart_0' : s.love < 100 ? 'heart_1' : 'heart_2';

const flName = n => String(n ?? '').replace(/^(?:\uC81C(\d+)\uD568\uB300|Fleet (\d+)|Флот (\d+)|\u7B2C(\d+)\u8266\u968A)$/, (_, a, b, c, d) => (c ||= d, `Флот ${a || b || c}`));
const My = {
  read(){ try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && Array.isArray(j.ships) && Array.isArray(j.fleets) && j.fleets.length) { j.port = {...port0(), ...j.port}; j.ships.forEach(s => { s.tac ||= tacOf(); Object.assign(s, loveFix(s)); }); j.fleets.forEach(x => x.name = flName(x.name)); return j; } } catch {} return {next:1, port:port0(), cur:0, ships:[], fleets:[{name:'Флот 1', slots:[0,0,0,0,0,0]}]}; },
  write(j){ try { localStorage.setItem(KEY, JSON.stringify(j)); return true; } catch { toast('Не удалось сохранить. Проверьте, разрешено ли сайту хранить данные в браузере.'); return false; } },
};

const tacOf = x => {
  const lv = {}; Object.entries(x && typeof x.lv === 'object' && x.lv || {}).slice(0, 200).forEach(([k, v]) => { if (/^\d{1,10}$/.test(k)) lv[k] = Math.min(3, Math.max(0, Math.round(+v) || 0)); });
  return {lv, on:[0, 1, 2].map(i => { const t = Array.isArray(x?.on) ? +x.on[i] || 0 : 0; return t in lv ? t : 0; })};
};
let SCHOOL = null;     // data/school.json
const loadSchool = () => Names.json('data/school.json').then(d => SCHOOL = d);
const TT = [null, 'Атакующая', 'Защитная', 'Особая'];

const tacNo = (q, f) => q.ton && q.ton !== f.rule.ton ? `Только ${STON[q.ton]}` : '';

const tacOn = (f, s) => [1, 2, 3].map((t, i) => { const q = SCHOOL && s.lv >= SCHOOL.open && SCHOOL.tac.find(q => q.id === s.tac.on[i]), lv = q ? s.tac.lv[q.id] || 0 : 0; return q && q.t === t && lv && !tacNo(q, f) ? {q, lv} : null; });

const tacTx = (q, lv) => {
  const a = q.lv.map(x => kz(x).replace(/\s*[(（][^()（）]*не суммируется[^()（）]*[)）]/g, '').split(/(\d+)/));
  return lv ? a[lv - 1].join('') : a[0].map((p, i) => i % 2 && a.some(x => x[i] !== p) ? a.map(x => x[i]).join('/') : p).join('');
};

const sayQ = t => `“${t.replace(/\s*\n\s*/g, ' ').replace(/“/g, '‘').replace(/”/g, '’').replace(/"([^"]*)"/g, '‘$1’')}”`;
const slotN = f => Math.max(f.slots, f.equip.length);

const fresh = f => ({lv:f.min_lv, up:Object.fromEntries(UPS.map(([k]) => [k, 0])), sk:{t:f.skills[0]?.t || 0, lv:f.skills[0]?.lo || 0}, eq:Array.from({length:slotN(f)}, (_, i) => f.equip[i]?.cid || 0), tac:tacOf(), vow:false, love:50});

let toastT;
function toast(msg, label, fn){
  let t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.hidden = false; t.innerHTML = `<span>${esc(msg)}</span>` + (label ? (typeof fn === 'string' ? `<a href="${fn}">${esc(label)}</a>` : `<button type="button">${esc(label)}</button>`) : '');
  if (typeof fn === 'function') t.querySelector('button').onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 7000);
}
