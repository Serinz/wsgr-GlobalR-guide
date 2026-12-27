/* 이름표: 게임 번호 → 한국어 이름. 패치 저장소의 ko/names.json 을 읽어, 자료에 박아 둔 이름을 덮는다.
   자료의 이름에는 번호 r 이 붙어 있다(글자 = 구역). 이름표를 못 읽으면 박아 둔 이름을 그대로 쓴다.
   한 번 읽은 이름표는 기기에 두고 바로 쓰며, 새것은 뒤에서 받아 다음에 열 때부터 쓴다. 만드는 곳: make_names.py */
const Names = (() => {
  const SEC = {s:'ship', c:'class', n:'class_no', e:'equip', k:'skin', a:'skill', i:'item', d:'dish', f:'furniture', m:'map', x:'enemy', g:'formation'};
  const EN = document.documentElement.lang !== 'ko';      // 영어판과 러시아어판(make_en.py, make_ru.py)은 자료에 박아 둔 이름만 쓴다
  const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), KEY = 'wsgr.names.ko';
  const URL_ = LOCAL ? 'data/names.json' : 'https://raw.githubusercontent.com/Serinz/wsgr-GlobalR-patch/main/ko/names.json';
  const good = j => j && j.schema === 1 && j.lang === 'ko' && j.names ? j : null;
  let T = null;
  if (!LOCAL && !EN) try { T = good(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  const net = EN ? Promise.resolve(null) : fetch(URL_).then(r => r.ok ? r.text() : null).then(t => { const j = t && good(JSON.parse(t)); if (j && !LOCAL) try { localStorage.setItem(KEY, t); } catch (e) {} return j; }).catch(() => null);
  const ready = T ? Promise.resolve() : Promise.race([net.then(j => { T = j; }), new Promise(r => setTimeout(r, 2000))]);
  const get = r => T?.names[SEC[r[0]]]?.[r.slice(1)];
  function put(o){
    if (!T || !o || typeof o !== 'object') return o;
    if (Array.isArray(o)) { o.forEach(put); return o; }
    const n = o.r && get(o.r);
    if (n && n !== o.ko) { if (o.q) o.q = [...new Set([...o.q, n])]; o.ko = n; }     // q = 찾기에 쓰는 이름들
    if (o.tag) o.tag = get('n' + (o.cid || o.cids[0])) || o.tag;                        // 이름이 같은 함선을 가르는 함급 순번
    for (const k in o) if (o[k] && typeof o[k] === 'object') put(o[k]);
    return o;
  }
  /* 자료를 읽고 이름을 덮어 준다. 없는 파일은 null */
  const again = u => fetch(u).catch(() => new Promise(r => setTimeout(r, 700)).then(() => fetch(u)));   // 끊기면 한 번 더
  const json = u => Promise.all([again(u + '?v=61e106b4').then(r => r.ok ? r.json() : null), ready]).then(([d]) => put(d));
  /* 언어 바꾸기: 보던 자리 그대로 다른 언어 화면으로 가고, 고른 언어를 기억한다. 기록에 쌓지 않아 뒤로 가기가 언어만 되돌리지 않는다. 해역 화면은 겹쳐 연 판의 기록부터 걷는다 */
  addEventListener('click', e => { const a = e.target.closest?.('a.lg'); if (!a) return; if (!a.closest('.lgp')) a.hash = location.hash; try { localStorage.setItem('wsgr.lang', a.lang); } catch (x) {}
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); const to = a.href, n = history.state?.wsgr; if (!n) return location.replace(to);
    addEventListener('popstate', () => location.replace(to), {once:true}); history.go(-n);
  }, true);
  return {json, put, ready, table: () => T};
})();

/* 새 판이 올라왔는데 옛 화면이 열렸으면 화면(주소)마다 한 번만 새로 읽는다 */
fetch('ver.json', {cache:'no-store'}).then(r => r.json()).then(({v}) => {
  const k = 'wsgr.ver' + location.pathname;
  if (v === '61e106b4' || sessionStorage.getItem(k) === v) return;
  sessionStorage.setItem(k, v); location.reload();
}).catch(() => {});
