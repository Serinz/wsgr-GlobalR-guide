
const Names = (() => {
  const SEC = {s:'ship', c:'class', n:'class_no', e:'equip', k:'skin', a:'skill', i:'item', d:'dish', f:'furniture', m:'map', x:'enemy', g:'formation'};
  const EN = document.documentElement.lang === 'en';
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
    if (n && n !== o.ko) { if (o.q) o.q = [...new Set([...o.q, n])]; o.ko = n; }
    if (o.tag) o.tag = get('n' + (o.cid || o.cids[0])) || o.tag;
    for (const k in o) if (o[k] && typeof o[k] === 'object') put(o[k]);
    return o;
  }

  const again = u => fetch(u).catch(() => new Promise(r => setTimeout(r, 700)).then(() => fetch(u)));
  const json = u => Promise.all([again(u + '?v=f538edcc').then(r => r.ok ? r.json() : null), ready]).then(([d]) => put(d));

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
  if (v === 'f538edcc' || sessionStorage.getItem(k) === v) return;
  sessionStorage.setItem(k, v); location.reload();
}).catch(() => {});
